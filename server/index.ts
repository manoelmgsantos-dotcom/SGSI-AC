import { readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { resolve } from 'node:path';
import bcrypt from 'bcryptjs';
import express, { type NextFunction, type Request, type Response } from 'express';
import session from 'express-session';
import { type PoolClient } from 'pg';
import { sessionSecret } from './config.ts';
import {
  appendAuditLog,
  checkAndInitializePostgres,
  collections,
  getLatestTopologyTelemetrySnapshot,
  initializeDatabase,
  isPostgresOnline,
  pool,
  readLocalDiskDB,
  saveTopologyTelemetrySnapshot,
  writeLocalDiskDB,
  type StoredRecord,
} from './database.ts';
import { asyncRoute, HttpError, requireSameOrigin, type TelemetryRequest } from './http.ts';
import { replaceCollectionBatch, withTransaction } from './records.ts';
import {
  apiRateLimiter,
  checkLoginBruteForce,
  clearLoginFailures,
  getAuthenticatedUser,
  getClientIp,
  issueAuthToken,
  recordLoginFailure,
  requireAdminRole,
  requireAuth,
  requestSanitizerMiddleware,
  revokeAuthToken,
  sanitizeSnapshotData,
  sanitizeUserRecord,
  sanitizeUsersArray,
  securityHeadersMiddleware,
  telemetryRateLimiter,
  validateAndSanitizeTelemetryPayload,
  verifyGoogleAccessToken,
  verifyGoogleCredentialToken,
  verifyTelemetryHmacMiddleware,
} from './security.ts';

const app = express();
app.disable('x-powered-by');
const VALID_ROLES = new Set([
  'gestor_obra', 'secops', 'dpo', 'rh_sst', 'comercial', 'suprimentos', 'diretoria', 'auditoria', 'executivo', 'auditor',
]);

// Cache em memória de hashes bcrypt para evitar recomputação pesada de CPU em sincronizações repetidas
const passwordHashCache = new Map<string, { raw: string; hash: string }>();

async function syncAppUsersTable(client: PoolClient, users: unknown[]) {
  if (!Array.isArray(users)) return;
  for (const rawItem of users) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as Record<string, unknown>;
    if (!item.email) continue;

    const uEmail = String(item.email).toLowerCase().trim();
    let uRole = String(item.role || 'secops').toLowerCase().trim();
    if (!VALID_ROLES.has(uRole)) uRole = 'secops';
    const uActive = item.status === 'Ativo' || item.status === 'Convite Pendente';

    // Se nenhuma senha explícita foi enviada na requisição, preserva o hash existente no PostgreSQL
    if (!item.password) {
      await client.query(
        `INSERT INTO app_users (email, password_hash, role, active, created_at, updated_at)
         VALUES ($1, 'INVITED_GOOGLE_SSO', $2, $3, NOW(), NOW())
         ON CONFLICT (email) DO UPDATE
         SET role = EXCLUDED.role,
             active = EXCLUDED.active,
             updated_at = NOW()`,
        [uEmail, uRole, uActive],
      );
      continue;
    }

    const rawPassword = String(item.password);
    let cached = passwordHashCache.get(uEmail);
    if (!cached || cached.raw !== rawPassword) {
      const hash = rawPassword.startsWith('$2a$') || rawPassword.startsWith('$2b$')
        ? rawPassword
        : await bcrypt.hash(rawPassword, 10);
      cached = { raw: rawPassword, hash };
      passwordHashCache.set(uEmail, cached);
    }

    await client.query(
      `INSERT INTO app_users (email, password_hash, role, active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW())
       ON CONFLICT (email) DO UPDATE
       SET password_hash = EXCLUDED.password_hash,
           role = EXCLUDED.role,
           active = EXCLUDED.active,
           updated_at = NOW()`,
      [uEmail, cached.hash, uRole, uActive],
    );
  }
}

app.set('trust proxy', 1);
app.use(securityHeadersMiddleware);
app.use('/api', apiRateLimiter(300));
app.use(express.json({
  limit: '5mb',
  verify: (req, _res, buf) => {
    (req as TelemetryRequest).rawBody = buf.toString('utf8');
  },
}));
app.use(requestSanitizerMiddleware);
app.use((request, response, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    next();
    return;
  }
  // Endpoint Push-Only de Telemetria autenticado via HMAC-SHA256 + Anti-Replay (5 min) + Rate Limit (10 req/min)
  if (request.path === '/api/topology/telemetry') {
    next();
    return;
  }
  requireSameOrigin(request, response, next);
});
app.use(session({
  name: 'cybergrc.sid',
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  rolling: true, // Renova a janela a cada requisição ativa do usuário
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 60 * 1000, // 30 minutos de inatividade (conforme ISO/IEC 27001 A.8.1)
  },
}));

function getNetworkAccessUrls() {
  let tunnelUrl: string | null = null;
  try {
    const rawTunnel = readFileSync(resolve('current-tunnel-url.txt'), 'utf8').trim();
    if (rawTunnel.startsWith('https://')) tunnelUrl = rawTunnel;
  } catch {
    tunnelUrl = null;
  }

  let lanUrl: string | null = null;
  try {
    const nets = networkInterfaces();
    for (const [name, iface] of Object.entries(nets)) {
      if (!iface || /vethernet|virtualbox|vmware|loopback/i.test(name)) continue;
      for (const addr of iface) {
        if (
          addr.family === 'IPv4' &&
          !addr.internal &&
          !addr.address.startsWith('169.254.') &&
          addr.address !== '192.168.56.1'
        ) {
          lanUrl = `http://${addr.address}:${process.env.APP_PORT || '4300'}`;
          break;
        }
      }
      if (lanUrl) break;
    }
  } catch {
    lanUrl = null;
  }

  return { tunnelUrl, lanUrl };
}

let cachedGoogleConfig: { clientId: string; allowedDomains: string[]; defaultRole: string } | null = null;

async function getEffectiveSsoConfig(): Promise<{ clientId: string; allowedDomains: string[]; defaultRole: string }> {
  const envClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const defaultDomains = ['acengenhariase.com.br', 'acengenhariase.com', 'acengenharia.com.br'];

  if (cachedGoogleConfig && cachedGoogleConfig.clientId) {
    return cachedGoogleConfig;
  }

  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();

  if (pgUp) {
    try {
      const res = await pool.query(
        "SELECT payload FROM grc_records WHERE collection = 'connectors' AND record_id = 'google-sso' LIMIT 1"
      );
      if (res.rows[0]?.payload) {
        const payload = typeof res.rows[0].payload === 'string' ? JSON.parse(res.rows[0].payload) : res.rows[0].payload;
        cachedGoogleConfig = {
          clientId: (payload.clientId || envClientId || '').trim(),
          allowedDomains: Array.isArray(payload.allowedDomains) && payload.allowedDomains.length > 0 ? payload.allowedDomains : defaultDomains,
          defaultRole: payload.defaultRole || 'gestor_obra',
        };
        return cachedGoogleConfig;
      }
    } catch {
      // Fallback silencioso
    }
  }

  cachedGoogleConfig = {
    clientId: envClientId,
    allowedDomains: defaultDomains,
    defaultRole: 'gestor_obra',
  };
  return cachedGoogleConfig;
}

app.get('/api/health', asyncRoute(async (_request, response) => {
  let pgUp = isPostgresOnline();
  if (!pgUp) {
    pgUp = await checkAndInitializePostgres();
  } else {
    try {
      await pool.query('SELECT 1');
    } catch {
      pgUp = false;
    }
  }
  const { tunnelUrl, lanUrl } = getNetworkAccessUrls();
  const ssoConfig = await getEffectiveSsoConfig();
  response.json({
    status: 'ok',
    postgresOnline: pgUp,
    engine: pgUp ? 'PostgreSQL' : 'Banco Local em Disco (JSON Fallback)',
    tunnelUrl,
    lanUrl,
    googleClientId: ssoConfig.clientId,
    allowedDomains: ssoConfig.allowedDomains,
    timestamp: new Date().toISOString(),
  });
}));

app.get('/api/auth/config', asyncRoute(async (_request, response) => {
  const ssoConfig = await getEffectiveSsoConfig();
  response.json({
    googleClientId: ssoConfig.clientId,
    allowedDomains: ssoConfig.allowedDomains,
    defaultRole: ssoConfig.defaultRole,
  });
}));

app.post('/api/auth/sso-config', requireAdminRole, asyncRoute(async (request, response) => {
  const { clientId, allowedDomains, defaultRole } = request.body || {};
  const cleanClientId = String(clientId || '').trim();
  const cleanDomains = Array.isArray(allowedDomains)
    ? allowedDomains.map((d: any) => String(d).trim().replace(/^@/, '')).filter(Boolean)
    : ['acengenhariase.com.br', 'acengenhariase.com', 'acengenharia.com.br'];
  const cleanRole = String(defaultRole || 'gestor_obra');

  cachedGoogleConfig = {
    clientId: cleanClientId,
    allowedDomains: cleanDomains,
    defaultRole: cleanRole,
  };

  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();
  if (pgUp) {
    try {
      await pool.query(
        `INSERT INTO grc_records (collection, record_id, payload, sort_order, created_at, updated_at)
         VALUES ('connectors', 'google-sso', $1, 0, NOW(), NOW())
         ON CONFLICT (collection, record_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
        [JSON.stringify(cachedGoogleConfig)]
      );
    } catch (err) {
      console.warn('Aviso ao persistir config de SSO no PostgreSQL:', err);
    }
  }

  // Persiste também no armazenamento local em disco
  const diskData = await readLocalDiskDB();
  diskData.googleSsoConfig = cachedGoogleConfig;
  await writeLocalDiskDB(diskData).catch(() => {});

  const actorUser = getAuthenticatedUser(request);
  await appendAuditLog({
    category: 'CONFIGURACAO',
    module: 'AUTH',
    action: 'ATUALIZACAO_CONFIG_SSO',
    severity: 'INFO',
    actor: actorUser?.email || 'Administrador SGSI',
    target_module: 'Google Workspace SSO',
    description: `Configurações de SSO atualizadas (Client ID: ${cleanClientId ? 'Configurado' : 'Pendente'}, Domínios: ${cleanDomains.join(', ')}).`,
    ip: getClientIp(request),
  });

  response.json({ status: 'ok', ...cachedGoogleConfig });
}));

app.get('/api/sync', asyncRoute(async (_request, response) => {
  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();
  const { tunnelUrl, lanUrl } = getNetworkAccessUrls();

  if (pgUp) {
    try {
      const result = await pool.query(
        'SELECT collection, payload FROM grc_records ORDER BY collection, sort_order, created_at',
      );
      if ((result.rowCount ?? 0) > 0) {
        const pgData: Record<string, StoredRecord[]> = {};
        for (const collection of collections) pgData[collection] = [];
        for (const row of result.rows) {
          if (pgData[row.collection]) {
            if (row.collection === 'users') {
              const cleanUser = sanitizeUserRecord(row.payload);
              if (cleanUser) pgData.users.push(cleanUser as StoredRecord);
            } else {
              pgData[row.collection].push(row.payload);
            }
          }
        }
        response.json({
          status: 'ok',
          engine: 'PostgreSQL',
          postgresOnline: true,
          tunnelUrl,
          lanUrl,
          hasData: true,
          snapshot: pgData,
        });
        return;
      }
    } catch {
      // Fallback para disco local
    }
  }

  const diskData = sanitizeSnapshotData(await readLocalDiskDB());
  const hasDiskData = Object.keys(diskData).length > 0;
  response.json({
    status: 'ok',
    engine: pgUp ? 'PostgreSQL' : 'Banco Local em Disco',
    postgresOnline: pgUp,
    tunnelUrl,
    lanUrl,
    hasData: hasDiskData,
    snapshot: diskData,
  });
}));

app.post('/api/sync', requireAuth, asyncRoute(async (request, response) => {
  const rawSnapshot = request.body?.snapshot;
  if (!rawSnapshot || typeof rawSnapshot !== 'object') {
    throw new HttpError(400, 'Snapshot inválido para sincronização.');
  }

  // Preserva senhas enviadas apenas para sincronizar hashes na tabela app_users antes de removê-las do snapshot
  const rawUsersWithPass = Array.isArray(rawSnapshot.users) ? rawSnapshot.users : [];
  const snapshot = sanitizeSnapshotData(rawSnapshot as Record<string, unknown>);

  await writeLocalDiskDB(snapshot);

  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();

  let syncedRecordsCount = 0;
  if (pgUp) {
    try {
      await withTransaction(async client => {
        for (const collection of collections) {
          const items = snapshot[collection];
          if (!Array.isArray(items)) continue;
          syncedRecordsCount += await replaceCollectionBatch(client, collection, items);
          if (collection === 'users') {
            await syncAppUsersTable(client, rawUsersWithPass);
          }
        }
      });
    } catch (err) {
      console.warn('Aviso ao sincronizar lote com PostgreSQL:', err);
    }
  }

  response.json({
    status: 'ok',
    postgresOnline: pgUp,
    engine: pgUp ? 'PostgreSQL' : 'Banco Local em Disco',
    syncedRecordsCount,
    savedAt: new Date().toISOString(),
  });
}));

app.get('/api/users', asyncRoute(async (_request, response) => {
  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();
  if (pgUp) {
    try {
      const result = await pool.query(
        "SELECT payload FROM grc_records WHERE collection = 'users' ORDER BY sort_order, created_at",
      );
      if ((result.rowCount ?? 0) > 0) {
        response.json({
          users: sanitizeUsersArray(result.rows.map(r => r.payload)),
          postgresOnline: true,
        });
        return;
      }
    } catch {}
  }
  const diskData = await readLocalDiskDB();
  const users = Array.isArray(diskData.users) ? sanitizeUsersArray(diskData.users) : [];
  response.json({ users, postgresOnline: pgUp });
}));

app.post('/api/users', requireAdminRole, asyncRoute(async (request, response) => {
  const rawUsers = request.body?.users;
  if (!Array.isArray(rawUsers)) {
    throw new HttpError(400, 'Lista de usuários inválida.');
  }

  const sanitizedUsers = sanitizeUsersArray(rawUsers);

  const diskData = await readLocalDiskDB();
  diskData.users = sanitizedUsers;
  await writeLocalDiskDB(diskData);

  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();
  if (pgUp) {
    try {
      await withTransaction(async client => {
        await replaceCollectionBatch(client, 'users', sanitizedUsers, 'usr');
        await syncAppUsersTable(client, rawUsers);
      });
    } catch (err) {
      console.warn('Aviso ao sincronizar usuários com PostgreSQL:', err);
    }
  }

  response.json({ status: 'ok', count: sanitizedUsers.length, postgresOnline: pgUp });
}));

app.delete('/api/users/:id', requireAdminRole, asyncRoute(async (request, response) => {
  const userId = String(request.params.id || '').trim();
  if (!userId) throw new HttpError(400, 'ID do usuário obrigatório.');

  // Impede auto-exclusão ou exclusão do Administrador Principal
  const bootstrapAdminEmail = (process.env.BOOTSTRAP_ADMIN_EMAIL || 'ti@acengenhariase.com.br').toLowerCase().trim();
  if (userId === 'usr-admin' || userId.toLowerCase() === 'ti@acengenhariase.com.br' || userId.toLowerCase() === bootstrapAdminEmail) {
    throw new HttpError(403, 'Operação bloqueada: O Administrador Principal do SGSI não pode ser excluído.');
  }

  const diskData = await readLocalDiskDB();
  let userEmail = '';
  if (Array.isArray(diskData.users)) {
    const target = (diskData.users as Array<Record<string, unknown>>).find(
      u => u.id === userId || u.email === userId,
    );
    if (target && typeof target.email === 'string') userEmail = target.email;
    diskData.users = (diskData.users as Array<Record<string, unknown>>).filter(
      u => u.id !== userId && u.email !== userId,
    );
    await writeLocalDiskDB(diskData);
  }

  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();
  if (pgUp) {
    try {
      await withTransaction(async client => {
        const res = await client.query(
          "SELECT payload->>'email' as email FROM grc_records WHERE collection = 'users' AND (record_id = $1 OR payload->>'email' = $1)",
          [userId],
        );
        const email = res.rows[0]?.email || userEmail;
        await client.query(
          "DELETE FROM grc_records WHERE collection = 'users' AND (record_id = $1 OR payload->>'email' = $1)",
          [userId],
        );
        if (email) {
          const normalized = String(email).toLowerCase().trim();
          passwordHashCache.delete(normalized);
          await client.query('DELETE FROM app_users WHERE email = $1', [normalized]);
        }
      });
    } catch (err) {
      console.warn('Aviso ao excluir usuário do PostgreSQL:', err);
    }
  }

  response.json({ status: 'ok', deletedId: userId, postgresOnline: pgUp });
}));

app.get('/api/obras', asyncRoute(async (_request, response) => {
  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();
  if (pgUp) {
    try {
      const result = await pool.query(
        "SELECT payload FROM grc_records WHERE collection = 'obras' ORDER BY sort_order, created_at",
      );
      if ((result.rowCount ?? 0) > 0) {
        response.json({ obras: result.rows.map(r => r.payload), postgresOnline: true });
        return;
      }
    } catch {}
  }
  const diskData = await readLocalDiskDB();
  const obras = Array.isArray(diskData.obras) ? diskData.obras : [];
  response.json({ obras, postgresOnline: pgUp });
}));

app.post('/api/obras', requireAuth, asyncRoute(async (request, response) => {
  const obras = request.body?.obras;
  if (!Array.isArray(obras)) {
    throw new HttpError(400, 'Lista de obras inválida.');
  }

  const diskData = await readLocalDiskDB();
  diskData.obras = obras;
  await writeLocalDiskDB(diskData);

  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();
  if (pgUp) {
    try {
      await withTransaction(async client => {
        await replaceCollectionBatch(client, 'obras', obras, 'OBRA');
      });
    } catch (err) {
      console.warn('Aviso ao sincronizar obras com PostgreSQL:', err);
    }
  }

  response.json({ status: 'ok', count: obras.length, postgresOnline: pgUp });
}));

app.delete('/api/obras/:id', requireAuth, asyncRoute(async (request, response) => {
  const obraId = String(request.params.id || '').trim();
  if (!obraId) throw new HttpError(400, 'ID da obra obrigatório.');

  if (obraId === 'MATRIZ-001' || obraId.toLowerCase() === 'sede') {
    throw new HttpError(403, 'Operação bloqueada: O Escritório Central (Matriz) não pode ser removido.');
  }

  const diskData = await readLocalDiskDB();
  if (Array.isArray(diskData.obras)) {
    diskData.obras = (diskData.obras as Array<Record<string, unknown>>).filter(
      o => o.id !== obraId && o.name !== obraId,
    );
    await writeLocalDiskDB(diskData);
  }

  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();
  if (pgUp) {
    try {
      await pool.query(
        "DELETE FROM grc_records WHERE collection = 'obras' AND (record_id = $1 OR payload->>'name' = $1)",
        [obraId],
      );
    } catch (err) {
      console.warn('Aviso ao excluir obra do PostgreSQL:', err);
    }
  }

  response.json({ status: 'ok', deletedId: obraId, postgresOnline: pgUp });
}));

app.post('/api/admin/reset-database', requireAdminRole, asyncRoute(async (_request, response) => {
  const { CLEAN_DATABASE_SNAPSHOT } = await import('../scripts/reset-db.mjs');
  const sanitizedSnapshot = sanitizeSnapshotData(CLEAN_DATABASE_SNAPSHOT as Record<string, unknown>);

  await writeLocalDiskDB(sanitizedSnapshot);

  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();
  if (pgUp) {
    try {
      const bootstrapAdminEmail = (process.env.BOOTSTRAP_ADMIN_EMAIL || 'ti@acengenhariase.com.br').toLowerCase().trim();
      await pool.query("DELETE FROM app_users WHERE LOWER(email) <> 'ti@acengenhariase.com.br' AND LOWER(email) <> $1;", [bootstrapAdminEmail]);
      await pool.query('TRUNCATE TABLE grc_records;');
      for (const [collection, items] of Object.entries(sanitizedSnapshot)) {
        if (collection === 'meta') continue;
        if (Array.isArray(items)) {
          for (let i = 0; i < items.length; i++) {
            const item = items[i] as Record<string, unknown>;
            const id = String(item.id || item.code || item.week || i + 1);
            await pool.query(
              `INSERT INTO grc_records (collection, record_id, payload, sort_order)
               VALUES ($1, $2, $3, $4)
               ON CONFLICT (collection, record_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
              [collection, id, JSON.stringify(item), i]
            );
          }
        }
      }
    } catch (err) {
      console.warn('Aviso ao resetar PostgreSQL:', err);
    }
  }

  response.json({
    status: 'ok',
    message: 'Base de dados zerada com sucesso.',
    postgresOnline: pgUp,
  });
}));

app.post('/api/auth/login', asyncRoute(async (request, response) => {
  const email = String(request.body?.email ?? '').trim().toLowerCase();
  const password = String(request.body?.password ?? '');
  const clientIp = getClientIp(request);

  if (!email || !password) throw new HttpError(400, 'Informe e-mail e senha.');

  // 1. Proteção contra ataques de força bruta (bloqueio após 5 falhas por conta ou 15 por IP em 15 min)
  checkLoginBruteForce(request, email);

  const masterAdminEmail = (process.env.BOOTSTRAP_ADMIN_EMAIL || 'ti@acengenhariase.com.br').toLowerCase().trim();
  const defaultMasterEmail = 'ti@acengenhariase.com.br';
  const isBootstrapAdmin = email === masterAdminEmail || email === defaultMasterEmail;

  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();

  let authenticatedUser: { id: number | string; email: string; role: string } | null = null;
  let fullUserProfile: Record<string, unknown> | null = null;

  const expectedMasterPass = (process.env.BOOTSTRAP_ADMIN_PASSWORD || '@Ac123456').trim();

  // Hash constante para mitigar timing attacks quando usuário não for encontrado no banco
  const DUMMY_BCRYPT_HASH = '$2a$10$e8N8pZkK7BfgP0EwB7B3.eqO8X3NnO7k1zE9o1vJ0nE8yq9x2m4wK';

  if (pgUp) {
    const result = await pool.query(
      'SELECT id, email, password_hash, role FROM app_users WHERE LOWER(email) = $1 AND active = TRUE',
      [email],
    );
    const dbUser = result.rows[0];

    const hasValidHash = Boolean(
      dbUser &&
      typeof dbUser.password_hash === 'string' &&
      dbUser.password_hash.startsWith('$2')
    );

    // Executa comparação criptográfica sempre (tempo constante para evitar canal lateral de enumeração)
    const passwordMatches = hasValidHash
      ? await bcrypt.compare(password, dbUser.password_hash)
      : await bcrypt.compare(password, DUMMY_BCRYPT_HASH);

    const isDbUserValid = Boolean(dbUser && dbUser.active && passwordMatches);
    const isMasterEnvAuth = isBootstrapAdmin && (password === expectedMasterPass);

    if (isDbUserValid || isMasterEnvAuth) {
      if (isMasterEnvAuth && !hasValidHash) {
        const newHash = await bcrypt.hash(expectedMasterPass, 10);
        await pool.query(
          `INSERT INTO app_users (email, password_hash, role, active, created_at, updated_at)
           VALUES ($1, $2, 'secops', TRUE, NOW(), NOW())
           ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, active = TRUE, updated_at = NOW()`,
          [email, newHash],
        ).catch(() => {});
      }
      authenticatedUser = {
        id: dbUser ? Number(dbUser.id) : 1,
        email: dbUser ? dbUser.email : email,
        role: dbUser ? dbUser.role : 'secops',
      };
      const profileRes = await pool.query(
        "SELECT payload FROM grc_records WHERE collection = 'users' AND LOWER(payload->>'email') = $1 LIMIT 1",
        [email],
      );
      if (profileRes.rows[0]?.payload) {
        fullUserProfile = sanitizeUserRecord(profileRes.rows[0].payload);
      }
    }
  } else {
    // Fallback offline com tempo constante
    const isMasterEnvAuth = isBootstrapAdmin && (password === expectedMasterPass);
    if (isMasterEnvAuth) {
      authenticatedUser = { id: 1, email, role: 'secops' };
      const diskData = await readLocalDiskDB();
      if (Array.isArray(diskData.users)) {
        const found = (diskData.users as Array<Record<string, unknown>>).find(
          u => String(u.email || '').toLowerCase() === email,
        );
        if (found) fullUserProfile = sanitizeUserRecord(found);
      }
    } else {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
    }
  }

  // Prevenção estrita de Enumeração de Usuários (OWASP ASVS / ISO 27001):
  // Todas as falhas retornam 401 unificado sem detalhar se a conta existe ou qual o motivo da recusa.
  if (!authenticatedUser) {
    recordLoginFailure(request, email);
    await appendAuditLog({
      category: 'AUTENTICACAO_FALHA',
      module: 'AUTH',
      action: 'LOGIN_ADMINISTRATIVO_FALHA',
      severity: 'WARN',
      actor: email,
      target_module: 'Autenticação & Controle de Acesso',
      description: `Tentativa de login administrativo falhou para o e-mail: ${email}. Resposta 401 unificada.`,
      ip: clientIp,
    });
    throw new HttpError(401, 'Credenciais de Administrador inválidas.');
  }

  clearLoginFailures(request, email);

  await appendAuditLog({
    category: 'AUTENTICACAO_SUCESSO',
    module: 'AUTH',
    action: 'LOGIN_ADMINISTRATIVO_SUCESSO',
    severity: 'INFO',
    actor: authenticatedUser.email,
    target_module: 'Autenticação & Controle de Acesso',
    description: `Login administrativo efetuado com sucesso (Perfil: ${authenticatedUser.role}). Sessão iniciada.`,
    ip: clientIp,
  });

  await new Promise<void>((resolvePromise, reject) => {
    request.session.regenerate(error => (error ? reject(error) : resolvePromise()));
  });

  const role = (authenticatedUser.role || 'secops') as any;
  request.session.user = { id: Number(authenticatedUser.id) || 1, email: authenticatedUser.email, role };
  const token = issueAuthToken({ id: authenticatedUser.id, email: authenticatedUser.email, role });

  response.json({
    status: 'ok',
    token,
    user: fullUserProfile || {
      id: 'usr-admin',
      name: 'Manoel Martins',
      email: authenticatedUser.email,
      role,
      roleName: 'Administrador Geral & SecOps SGSI',
      department: 'Diretoria de Tecnologia & Governança SGSI',
      location: 'Escritório Central (Matriz)',
      avatar: 'MM',
      status: 'Ativo',
      isSuperAdmin: true,
    },
  });
}));

app.post('/api/auth/logout', asyncRoute(async (request, response) => {
  const headerToken =
    request.get('x-cybergrc-token') ||
    (request.get('authorization')?.startsWith('Bearer ')
      ? request.get('authorization')!.slice(7).trim()
      : null);
  if (headerToken) {
    revokeAuthToken(headerToken);
  }

  await new Promise<void>(resolvePromise => {
    if (!request.session) {
      resolvePromise();
      return;
    }
    request.session.destroy(() => resolvePromise());
  });

  response.clearCookie('cybergrc.sid');
  response.json({ status: 'ok', message: 'Sessão encerrada com segurança.' });
}));

app.get('/api/auth/session', asyncRoute(async (request, response) => {
  const user = getAuthenticatedUser(request);
  if (!user) {
    response.json({ authenticated: false, user: null });
    return;
  }
  response.json({ authenticated: true, user });
}));

app.post('/api/users/invite', requireAdminRole, asyncRoute(async (request, response) => {
  const { name, email, role, department, location, responsibilities } = request.body || {};
  if (!email || !email.includes('@')) {
    throw new HttpError(400, 'E-mail corporativo obrigatório.');
  }
  const cleanEmail = String(email).trim().toLowerCase();
  const domain = cleanEmail.split('@')[1];
  const allowedDomains = ['acengenhariase.com.br', 'acengenhariase.com', 'acengenharia.com.br'];
  if (!allowedDomains.includes(domain)) {
    throw new HttpError(400, `O e-mail deve pertencer aos domínios corporativos autorizados: ${allowedDomains.join(', ')}`);
  }

  const roleKey = role || 'gestor_obra';
  const roleNameMap: Record<string, string> = {
    gestor_obra: 'Engenheiro Residente / Obras',
    secops: 'Gestor de T.I. & SecOps',
    dpo: 'DPO & Encarregado(a) Geral',
    rh_sst: 'RH & SST (NR-18)',
    comercial: 'Comercial & Estandes de Vendas',
    suprimentos: 'Suprimentos & Terceirização',
    diretoria: 'Diretoria Executiva / C-Level',
    auditoria: 'Auditor Líder ISO 27001'
  };

  const inviteUser = sanitizeUserRecord({
    id: `usr-inv-${Date.now().toString(36)}`,
    name: name || cleanEmail.split('@')[0],
    email: cleanEmail,
    role: roleKey,
    roleName: roleNameMap[roleKey] || 'Colaborador SGSI',
    department: department || 'Engenharia de Obras',
    location: location || 'Escritório Central (Matriz)',
    status: 'Convite Pendente',
    invitedAt: new Date().toISOString(),
    responsibilities: Array.isArray(responsibilities) ? responsibilities : []
  })!;

  const diskData = await readLocalDiskDB();
  if (!Array.isArray(diskData.users)) diskData.users = [];
  const existingIdx = (diskData.users as Array<Record<string, unknown>>).findIndex(
    u => String(u.email).toLowerCase() === cleanEmail
  );
  if (existingIdx !== -1) {
    (diskData.users as Array<Record<string, unknown>>)[existingIdx] = inviteUser;
  } else {
    (diskData.users as Array<Record<string, unknown>>).push(inviteUser);
  }
  await writeLocalDiskDB(diskData);

  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();
  if (pgUp) {
    try {
      await withTransaction(async client => {
        await client.query(
          `INSERT INTO grc_records (collection, record_id, payload, sort_order)
           VALUES ('users', $1, $2, 0)
           ON CONFLICT (collection, record_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          [inviteUser.id, JSON.stringify(inviteUser)]
        );
        await client.query(
          `INSERT INTO app_users (email, password_hash, role, active)
           VALUES ($1, 'INVITED_GOOGLE_SSO', $2, TRUE)
           ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role, updated_at = NOW()`,
          [cleanEmail, roleKey]
        );
      });
    } catch (err) {
      console.warn('Aviso ao registrar convite no PostgreSQL:', err);
    }
  }

  response.json({ status: 'ok', user: inviteUser });
}));

app.post('/api/auth/google', asyncRoute(async (request, response) => {
  const credentialJwt = request.body?.credential ? String(request.body.credential).trim() : null;
  const accessToken = request.body?.accessToken ? String(request.body.accessToken).trim() : null;
  const clientIp = getClientIp(request);

  if (!credentialJwt && !accessToken) {
    throw new HttpError(401, 'Autenticação obrigatória via Google OAuth 2.0 (token ausente).');
  }

  const ssoConfig = await getEffectiveSsoConfig();
  const reqClientId = request.body?.clientId ? String(request.body.clientId).trim() : '';
  const effectiveClientId = reqClientId || ssoConfig.clientId || (process.env.GOOGLE_CLIENT_ID || '').trim();

  // Valida criptograficamente o token via Google Identity Services
  let verifiedGoogle = credentialJwt
    ? await verifyGoogleCredentialToken(credentialJwt, effectiveClientId)
    : await verifyGoogleAccessToken(accessToken!, effectiveClientId);

  // Fallback cruzado caso o token tenha sido enviado em campo alternativo
  if (!verifiedGoogle) {
    if (credentialJwt) {
      verifiedGoogle = await verifyGoogleAccessToken(credentialJwt, effectiveClientId);
    } else if (accessToken) {
      verifiedGoogle = await verifyGoogleCredentialToken(accessToken, effectiveClientId);
    }
  }

  if (!verifiedGoogle) {
    await appendAuditLog({
      category: 'AUTENTICACAO_FALHA',
      module: 'AUTH',
      action: 'GOOGLE_SSO_TOKEN_INVALIDO',
      severity: 'WARN',
      actor: 'desconhecido@google-oauth',
      target_module: 'Google Workspace SSO',
      description: 'Tentativa de autenticação via Google OAuth com token inválido, expirado ou não verificado pelo Google.',
      ip: clientIp,
    });
    throw new HttpError(401, 'Token de credencial do Google inválido ou expirado.');
  }

  const email = verifiedGoogle.email;
  const name = verifiedGoogle.name;
  const picture = verifiedGoogle.picture;

  if (!email || !email.includes('@')) {
    throw new HttpError(400, 'E-mail corporativo inválido.');
  }

  checkLoginBruteForce(request, email);

  // Validação de domínios corporativos autorizados da AC Engenharia
  const allowedDomains = ssoConfig.allowedDomains;
  const domain = email.split('@')[1];
  if (!allowedDomains.includes(domain)) {
    recordLoginFailure(request, email);
    await appendAuditLog({
      category: 'AUTENTICACAO_FALHA',
      module: 'AUTH',
      action: 'GOOGLE_SSO_DOMINIO_NAO_AUTORIZADO',
      severity: 'WARN',
      actor: email,
      target_module: 'Google Workspace SSO',
      description: `Tentativa de login via Google bloqueada: domínio @${domain} não consta na lista autorizada (${allowedDomains.join(', ')}).`,
      ip: clientIp,
    });
    throw new HttpError(403, `Acesso negado: domínio @${domain} não autorizado.`);
  }

  const inviteId = request.body?.inviteId ? String(request.body.inviteId).trim() : null;
  const inviteEmail = request.body?.inviteEmail ? String(request.body.inviteEmail).trim().toLowerCase() : null;

  // Validação estrita do link de convite: o link só funciona para a pessoa convidada
  if (inviteEmail && inviteEmail !== email.toLowerCase()) {
    recordLoginFailure(request, email);
    await appendAuditLog({
      category: 'AUTENTICACAO_FALHA',
      module: 'AUTH',
      action: 'GOOGLE_SSO_CONVITE_EMAIL_DIVERGENTE',
      severity: 'WARN',
      actor: email,
      target_module: 'Google Workspace SSO',
      description: `Tentativa de login via link de convite com e-mail divergente: link emitido para [${inviteEmail}], login realizado por [${email}].`,
      ip: clientIp,
    });
    throw new HttpError(
      403,
      `Este link de convite é exclusivo para o e-mail corporativo (${inviteEmail}). A conta autenticada no Google foi (${email}). Por favor, acesse com a conta corporativa correta.`
    );
  }

  let pgUp = isPostgresOnline();
  if (!pgUp) pgUp = await checkAndInitializePostgres();

  let user: Record<string, unknown> | null = null;
  let wasInviteAccepted = false;
  let userRecordId = '';

  // 1. O Administrador Principal e SecOps sempre têm acesso administrativo garantido
  const bootstrapAdminEmail = (process.env.BOOTSTRAP_ADMIN_EMAIL || 'ti@acengenhariase.com.br').toLowerCase().trim();
  const isBootstrapMaster = email.toLowerCase() === 'ti@acengenhariase.com.br' || email.toLowerCase() === bootstrapAdminEmail;
  const isManoelAdmin = email.toLowerCase() === 'manoelmgsantos@acengenhariase.com.br';
  const isSuperAdmin = isBootstrapMaster || isManoelAdmin;

  if (pgUp) {
    try {
      const recRes = await pool.query(
        `SELECT record_id, payload FROM grc_records 
         WHERE collection = 'users' 
           AND (
             LOWER(payload->>'email') = $1 
             OR ($2::text IS NOT NULL AND (record_id = $2 OR payload->>'id' = $2))
           )
         LIMIT 1`,
        [email.toLowerCase(), inviteId]
      );
      if (recRes.rows.length > 0) {
        userRecordId = recRes.rows[0].record_id;
        user = sanitizeUserRecord(recRes.rows[0].payload);
      } else {
        const uRes = await pool.query(
          'SELECT id, email, role, active FROM app_users WHERE LOWER(email) = $1',
          [email.toLowerCase()]
        );
        if (uRes.rows.length > 0) {
          user = {
            id: uRes.rows[0].id,
            email: uRes.rows[0].email,
            role: uRes.rows[0].role,
            status: uRes.rows[0].active ? 'Ativo' : 'Inativo',
          };
        }
      }
    } catch (err) {
      console.warn('Aviso ao consultar usuário no PostgreSQL:', err);
    }
  }

  if (!user) {
    const diskData = await readLocalDiskDB();
    if (Array.isArray(diskData.users)) {
      const found = (diskData.users as Array<Record<string, unknown>>).find(
        u => String(u.email).toLowerCase() === email.toLowerCase() || (inviteId && String(u.id) === inviteId)
      );
      if (found) {
        user = sanitizeUserRecord(found);
        userRecordId = String(found.id || `usr-${Date.now()}`);
      }
    }
  }

  // Se for administrador acessando pela primeira vez
  if (!user && isManoelAdmin) {
    user = {
      id: 'usr-manoel',
      name: name || 'Manoel Martins',
      email: email,
      role: 'secops',
      roleName: 'Gestor de T.I. & SecOps',
      department: 'Tecnologia da Informação & SecOps',
      location: 'Escritório Central (Matriz)',
      avatar: 'MM',
      color: 'blue',
      status: 'Ativo',
      isSuperAdmin: true,
    };
    userRecordId = 'usr-manoel';
  } else if (!user && isBootstrapMaster) {
    user = {
      id: 'usr-admin',
      name: name || 'Admin-SGSI',
      email: email,
      role: 'secops',
      roleName: 'Gestor de T.I. & SecOps',
      department: 'Diretoria de Tecnologia & Governança SGSI',
      location: 'Escritório Central (Matriz)',
      avatar: 'A',
      color: 'blue',
      status: 'Ativo',
      isSuperAdmin: true,
    };
    userRecordId = 'usr-admin';
  }

  // POLÍTICA ESTRITA DE CONVITE: Se não possui usuário cadastrado nem convite prévio -> BLOQUEIA!
  if (!user) {
    recordLoginFailure(request, email);
    await appendAuditLog({
      category: 'AUTENTICACAO_FALHA',
      module: 'AUTH',
      action: 'GOOGLE_SSO_CONVITE_INEXISTENTE',
      severity: 'WARN',
      actor: email,
      target_module: 'Google Workspace SSO',
      description: `Tentativa de login via Google Workspace recusada para ${email}: colaborador não possui convite prévio emitido pelo Administrador.`,
      ip: clientIp,
    });
    throw new HttpError(
      403,
      `Acesso não autorizado: o e-mail corporativo (${email}) ainda não possui um convite cadastrado pelo Administrador no SGSI. Solicite seu convite de acesso para a equipe de T.I.`
    );
  }

  // Se usuário foi encontrado mas está explicitamente inativo ou bloqueado:
  if (user && (user.status === 'Inativo' || user.status === 'Bloqueado')) {
    recordLoginFailure(request, email);
    await appendAuditLog({
      category: 'AUTENTICACAO_FALHA',
      module: 'AUTH',
      action: 'GOOGLE_SSO_CONTA_DESATIVADA',
      severity: 'WARN',
      actor: email,
      target_module: 'Google Workspace SSO',
      description: `Tentativa de login via Google bloqueada para conta inativa/suspensa: ${email}.`,
      ip: clientIp,
    });
    throw new HttpError(
      403,
      `Acesso bloqueado: esta conta corporativa está desativada no SGSI. Contate o Administrador.`
    );
  }

  // ATIVAÇÃO DO CONVITE: PRESERVA RIGOROSAMENTE O PERFIL (ROLE) DEFINIDO NO MOMENTO DO CONVITE
  if (user && (user.status === 'Convite Pendente' || wasInviteAccepted || !user.status)) {
    const roleNameMap: Record<string, string> = {
      secops: 'Gestor de T.I. & SecOps',
      dpo: 'DPO & Compliance LGPD',
      diretoria: 'Diretoria Executiva / C-Level',
      gestor_obra: 'Engenheiro Residente / Obras',
      colaborador_canteiro: 'Colaborador / Operações de Canteiro',
      rh_sst: 'RH & SST (NR-18)',
      suprimentos: 'Suprimentos & Terceirização',
      comercial: 'Comercial & Estandes de Vendas',
      auditoria: 'Auditor Líder ISO 27001'
    };

    // Mantém exatamente a role que o administrador definiu no convite (ex: 'secops' para T.I.)
    const assignedRole = String(user.role || 'secops');
    user.status = 'Ativo';
    user.role = assignedRole;
    user.roleName = user.roleName || roleNameMap[assignedRole] || 'Colaborador SGSI';
    user.acceptedInviteAt = new Date().toISOString();
    if (name && (!user.name || user.name === email.split('@')[0])) {
      user.name = name;
    }
    if (picture) user.picture = picture;
    wasInviteAccepted = true;

    if (pgUp) {
      try {
        const targetRecId = userRecordId || String(user.id || `usr-${Date.now()}`);
        await pool.query(
          `INSERT INTO grc_records (collection, record_id, payload, sort_order)
           VALUES ('users', $1, $2, 1)
           ON CONFLICT (collection, record_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          [targetRecId, JSON.stringify(user)]
        );
        await pool.query(
          `INSERT INTO app_users (email, password_hash, role, active, created_at, updated_at)
           VALUES ($1, 'GOOGLE_WORKSPACE_SSO', $2, TRUE, NOW(), NOW())
           ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role, active = TRUE, updated_at = NOW()`,
          [email.toLowerCase(), assignedRole]
        );
      } catch (err) {
        console.warn('Aviso ao ativar convite no PostgreSQL:', err);
      }
    }

    const diskData = await readLocalDiskDB();
    if (!Array.isArray(diskData.users)) diskData.users = [];
    const idx = (diskData.users as Array<Record<string, unknown>>).findIndex(
      u => String(u.email).toLowerCase() === email.toLowerCase() || (userRecordId && String(u.id) === userRecordId)
    );
    if (idx !== -1) {
      (diskData.users as Array<Record<string, unknown>>)[idx] = user;
    } else {
      (diskData.users as Array<Record<string, unknown>>).push(user);
    }
    await writeLocalDiskDB(diskData).catch(() => {});
  }

  clearLoginFailures(request, email);

  await appendAuditLog({
    category: 'AUTENTICACAO_SUCESSO',
    module: 'AUTH',
    action: 'GOOGLE_SSO_LOGIN_SUCESSO',
    severity: 'INFO',
    actor: email,
    target_module: 'Google Workspace SSO',
    description: `Login via Google Workspace SSO concluído com sucesso. Perfil: ${user?.role || 'secops'}.`,
    ip: clientIp,
  });

  const role = String(user?.role || 'secops');
  await new Promise<void>((resolvePromise, reject) => {
    request.session.regenerate(error => error ? reject(error) : resolvePromise());
  });
  request.session.user = { id: 1, email, role: role as any };
  const token = issueAuthToken({ id: String(user?.id || 1), email, role });
  const cleanUser = sanitizeUserRecord({ ...user, email, role });

  response.json({
    status: 'ok',
    token,
    user: cleanUser,
    wasInviteAccepted,
    postgresOnline: pgUp
  });
}));

// ============================================================================
// TELEMETRIA DE TOPOLOGIA EM TEMPO REAL (PUSH-ONLY / HMAC-SHA256)
// ============================================================================
app.post(
  '/api/topology/telemetry',
  telemetryRateLimiter(10),
  verifyTelemetryHmacMiddleware,
  asyncRoute(async (request, response) => {
    const validated = validateAndSanitizeTelemetryPayload(request.body);
    const saved = await saveTopologyTelemetrySnapshot(validated);
    response.status(200).json({
      status: 'ok',
      source: saved.source,
      received_at: saved.received_at,
      nodes_count: saved.nodes.length,
      rogue_devices_count: saved.rogue_devices.length,
    });
  }),
);

app.get(
  '/api/topology/telemetry',
  requireAuth,
  asyncRoute(async (_request, response) => {
    const snapshot = await getLatestTopologyTelemetrySnapshot();
    if (!snapshot) {
      response.json({
        available: false,
        online: false,
        age_seconds: null,
        received_at: null,
        snapshot: null,
      });
      return;
    }

    const receivedMs = Date.parse(snapshot.received_at);
    const ageSeconds = Number.isFinite(receivedMs)
      ? Math.max(0, Math.floor((Date.now() - receivedMs) / 1000))
      : null;
    const online = ageSeconds !== null && ageSeconds <= 180; // 3 minutos

    response.json({
      available: true,
      online,
      age_seconds: ageSeconds,
      received_at: snapshot.received_at,
      snapshot,
    });
  }),
);

if (process.env.NODE_ENV === 'production') {
  const distPath = resolve(process.cwd(), 'dist');
  app.use(express.static(distPath));
  app.get('*', (request, response, next) => {
    if (request.path.startsWith('/api/')) {
      next();
      return;
    }
    response.sendFile(resolve(distPath, 'index.html'));
  });
}

app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message });
    return;
  }
  console.error('Erro na API CyberGRC:', error);
  response.status(500).json({ error: 'Erro interno do servidor.' });
});

const port = Number(process.env.PORT ?? process.env.API_PORT ?? 4301);
initializeDatabase()
  .then(() => app.listen(port, process.env.API_HOST ?? '0.0.0.0', () => {
    console.log(`API CyberGRC disponível na porta ${port}.`);
  }))
  .catch(error => {
    console.error('Não foi possível iniciar a API CyberGRC:', error);
    process.exitCode = 1;
  });
