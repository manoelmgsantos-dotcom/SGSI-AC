import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Pool } from 'pg';
import { requireEnvironment } from './config.ts';
import type { StoredTopologyTelemetry, TopologyTelemetryPayload } from './http.ts';

const databaseUrl = requireEnvironment('DATABASE_URL');

if (databaseUrl.includes('change-this-password')) {
  throw new Error('Substitua as credenciais de exemplo no arquivo .env.');
}

export const pool = new Pool({
  connectionString: databaseUrl,
  connectionTimeoutMillis: 2500,
});

pool.on('error', () => {
  postgresOnline = false;
});

export const collections = [
  'soaControls', 'raciMatrix', 'policies', 'policyLogs', 'risks', 'ropa', 'dsar',
  'thirdParties', 'wazuhAlerts', 'assets', 'incidents', 'auditLogs',
  'evidence', 'roadmapTasks', 'campaigns', 'connectors', 'users', 'obras',
] as const;

export type Collection = typeof collections[number];
export type StoredRecord = Record<string, unknown> & { id: string | number };

let postgresOnline = false;
const currentDir = dirname(fileURLToPath(import.meta.url));
const localDbPath = resolve(currentDir, 'data', 'cybergrc-local-db.json');

export function isPostgresOnline(): boolean {
  return postgresOnline;
}

export async function readLocalDiskDB(): Promise<Record<string, unknown>> {
  try {
    const raw = await readFile(localDbPath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export async function writeLocalDiskDB(data: Record<string, unknown>): Promise<void> {
  await mkdir(dirname(localDbPath), { recursive: true });
  await writeFile(localDbPath, JSON.stringify(data, null, 2), 'utf8');
}

export async function checkAndInitializePostgres(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    await pool.query(
      await readFile(resolve(currentDir, 'schema.sql'), 'utf8'),
    );
    await pool.query(`
      DO $$
      BEGIN
        ALTER TABLE grc_records DROP CONSTRAINT IF EXISTS grc_records_collection_check;
        ALTER TABLE grc_records ADD CONSTRAINT grc_records_collection_check CHECK (
          collection IN (
            'soaControls', 'raciMatrix', 'policies', 'policyLogs', 'risks', 'ropa', 'dsar',
            'thirdParties', 'wazuhAlerts', 'assets', 'incidents', 'auditLogs',
            'evidence', 'roadmapTasks', 'campaigns', 'connectors', 'users', 'obras'
          )
        );
        ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_check;
        ALTER TABLE app_users ADD CONSTRAINT app_users_role_check CHECK (
          role IN ('gestor_obra', 'secops', 'dpo', 'rh_sst', 'comercial', 'suprimentos', 'diretoria', 'auditoria', 'executivo', 'auditor')
        );
      EXCEPTION WHEN OTHERS THEN
        NULL;
      END $$;
    `);

    const email = (process.env.BOOTSTRAP_ADMIN_EMAIL || 'ti@acengenhariase.com.br').toLowerCase().trim();
    const existingAdmin = await pool.query('SELECT 1 FROM app_users WHERE LOWER(email) = $1', [email]);
    if (existingAdmin.rowCount === 0) {
      const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || '@Ac123456';
      const hash = await bcrypt.hash(password, 10);
      await pool.query(
        `INSERT INTO app_users (email, password_hash, role, active, created_at, updated_at)
         VALUES ($1, $2, 'secops', TRUE, NOW(), NOW()) ON CONFLICT (email) DO NOTHING`,
        [email, hash],
      );
    }

    // Se a tabela grc_records estiver vazia (primeira instalação na VPS), popula automaticamente com o estado limpo inicial
    const recordsCountRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM grc_records');
    const recordsCount = recordsCountRes.rows[0]?.cnt ?? 0;
    if (recordsCount === 0) {
      const initialCleanData = await readLocalDiskDB();
      for (const col of collections) {
        const items = initialCleanData[col];
        if (Array.isArray(items)) {
          for (let i = 0; i < items.length; i++) {
            const item = items[i] as Record<string, unknown>;
            const recId = String(item.id || item.code || item.week || i + 1);
            await pool.query(
              `INSERT INTO grc_records (collection, record_id, payload, sort_order)
               VALUES ($1, $2, $3, $4)
               ON CONFLICT (collection, record_id) DO NOTHING`,
              [col, recId, JSON.stringify(item), i],
            );
          }
        }
      }
    } else {
      // Migração automática: se grc_records contiver o catálogo legado (> 19 tarefas no roadmap), atualiza para o plano oficial de 19 tarefas LGPD
      try {
        const oldTasksRes = await pool.query(
          "SELECT COUNT(*)::int AS cnt FROM grc_records WHERE collection = 'roadmapTasks' AND record_id ~ '^[0-9]+$' AND record_id::int > 19"
        );
        if ((oldTasksRes.rows[0]?.cnt ?? 0) > 0) {
          await pool.query("DELETE FROM grc_records WHERE collection = 'roadmapTasks'");
          const initialCleanData = await readLocalDiskDB();
          const tasks = initialCleanData.roadmapTasks;
          if (Array.isArray(tasks)) {
            for (let i = 0; i < tasks.length; i++) {
              const item = tasks[i] as Record<string, unknown>;
              const recId = String(item.id || i + 1);
              await pool.query(
                `INSERT INTO grc_records (collection, record_id, payload, sort_order)
                 VALUES ('roadmapTasks', $1, $2, $3)
                 ON CONFLICT (collection, record_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
                [recId, JSON.stringify(item), i],
              );
            }
          }
        }
      } catch {
        // Ignora silenciosamente
      }

      // Migração de papéis de usuários: garante que os gestores de T.I. e administradores tenham permissão SecOps
      try {
        await pool.query(`
          UPDATE app_users 
          SET role = 'secops', active = TRUE 
          WHERE LOWER(email) = 'ti@acengenhariase.com.br';
          
          UPDATE app_users 
          SET role = 'secops', active = TRUE 
          WHERE LOWER(email) = 'manoelmgsantos@acengenhariase.com.br';

          UPDATE grc_records 
          SET payload = jsonb_set(
            jsonb_set(
              jsonb_set(
                payload,
                '{role}', '"secops"'::jsonb
              ),
              '{roleName}', '"Gestor de T.I. & SecOps"'::jsonb
            ),
            '{status}', '"Ativo"'::jsonb
          )
          WHERE collection = 'users' AND LOWER(payload->>'email') = 'manoelmgsantos@acengenhariase.com.br';

          UPDATE grc_records 
          SET payload = jsonb_set(
            jsonb_set(
              jsonb_set(
                jsonb_set(payload, '{isSuperAdmin}', 'true'::jsonb),
                '{role}', '"secops"'::jsonb
              ),
              '{roleName}', '"Gestor de T.I. & SecOps"'::jsonb
            ),
            '{id}', '"usr-admin"'::jsonb
          )
          WHERE collection = 'users' AND LOWER(payload->>'email') = 'ti@acengenhariase.com.br';
        `);
      } catch (migErr) {
        console.warn('Aviso ao sincronizar papéis no PostgreSQL:', migErr);
      }
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS topology_telemetry (
        id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        source TEXT NOT NULL,
        collector_timestamp BIGINT NOT NULL,
        received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        payload JSONB NOT NULL
      );
    `);

    postgresOnline = true;
    return true;
  } catch {
    postgresOnline = false;
    return false;
  }
}

let latestTopologyTelemetryCache: StoredTopologyTelemetry | null = null;

export async function saveTopologyTelemetrySnapshot(
  payload: TopologyTelemetryPayload,
): Promise<StoredTopologyTelemetry> {
  const receivedAt = new Date().toISOString();
  const stored: StoredTopologyTelemetry = {
    source: payload.source,
    timestamp: payload.timestamp,
    received_at: receivedAt,
    nodes: payload.nodes,
    rogue_devices: payload.rogue_devices,
  };
  latestTopologyTelemetryCache = stored;

  let pgUp = postgresOnline;
  if (!pgUp) pgUp = await checkAndInitializePostgres();

  if (pgUp) {
    try {
      await pool.query(
        `INSERT INTO topology_telemetry (id, source, collector_timestamp, received_at, payload)
         VALUES (1, $1, $2, $3::timestamptz, $4::jsonb)
         ON CONFLICT (id) DO UPDATE
         SET source = EXCLUDED.source,
             collector_timestamp = EXCLUDED.collector_timestamp,
             received_at = EXCLUDED.received_at,
             payload = EXCLUDED.payload`,
        [stored.source, stored.timestamp, receivedAt, JSON.stringify(stored)],
      );
    } catch (err) {
      console.warn('⚠️ [Telemetria] Falha ao persistir snapshot no PostgreSQL:', err);
    }
  } else {
    try {
      const disk = await readLocalDiskDB();
      disk.topologyTelemetry = stored;
      await writeLocalDiskDB(disk);
    } catch {
      // Fallback silencioso mantendo cache em memória
    }
  }

  return stored;
}

export async function getLatestTopologyTelemetrySnapshot(): Promise<StoredTopologyTelemetry | null> {
  if (latestTopologyTelemetryCache) {
    return latestTopologyTelemetryCache;
  }

  let pgUp = postgresOnline;
  if (!pgUp) pgUp = await checkAndInitializePostgres();

  if (pgUp) {
    try {
      const res = await pool.query(
        'SELECT payload, received_at FROM topology_telemetry WHERE id = 1 LIMIT 1',
      );
      if (res.rows[0]?.payload) {
        const parsed = typeof res.rows[0].payload === 'string'
          ? JSON.parse(res.rows[0].payload)
          : res.rows[0].payload;
        latestTopologyTelemetryCache = {
          source: String(parsed.source || 'collector'),
          timestamp: Number(parsed.timestamp || 0),
          received_at: parsed.received_at || new Date(res.rows[0].received_at).toISOString(),
          nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
          rogue_devices: Array.isArray(parsed.rogue_devices) ? parsed.rogue_devices : [],
        };
        return latestTopologyTelemetryCache;
      }
    } catch (err) {
      console.warn('⚠️ [Telemetria] Falha ao ler snapshot do PostgreSQL:', err);
    }
  }

  try {
    const disk = await readLocalDiskDB();
    if (disk.topologyTelemetry && typeof disk.topologyTelemetry === 'object') {
      latestTopologyTelemetryCache = disk.topologyTelemetry as StoredTopologyTelemetry;
      return latestTopologyTelemetryCache;
    }
  } catch {
    // ignore
  }

  return null;
}

export async function initializeDatabase() {
  const connected = await checkAndInitializePostgres();
  if (connected) {
    console.log('✅ [CyberGRC] Conectado com sucesso ao PostgreSQL na porta 5432.');
  } else {
    console.log('ℹ️ [CyberGRC] PostgreSQL ainda não conectado na porta 5432. Operando com persistência local em disco (server/data/cybergrc-local-db.json) até a inicialização do banco.');
  }
}

export interface AuditLogEntry {
  category: 'AUTENTICACAO_SUCESSO' | 'AUTENTICACAO_FALHA' | 'CONTROLE_ACESSO' | 'CONFIGURACAO' | string;
  module: string;
  action: string;
  severity: 'INFO' | 'WARN' | 'CRITICAL';
  actor: string;
  target_module: string;
  description: string;
  ip: string;
}

export async function appendAuditLog(entry: AuditLogEntry): Promise<void> {
  try {
    const timestamp = new Date().toISOString();
    const id = `BLK-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    // Obter hash do último registro para encadeamento criptográfico Merkle
    let prevHash = '0000000000000000000000000000000000000000000000000000000000000000';
    let sortOrder = 0;

    if (postgresOnline) {
      try {
        const lastRow = await pool.query(
          "SELECT payload, sort_order FROM grc_records WHERE collection = 'auditLogs' ORDER BY sort_order DESC, created_at DESC LIMIT 1"
        );
        if (lastRow.rows[0]) {
          const lastPayload = typeof lastRow.rows[0].payload === 'string'
            ? JSON.parse(lastRow.rows[0].payload)
            : lastRow.rows[0].payload;
          prevHash = lastPayload.hash || lastPayload.prev_hash || prevHash;
          sortOrder = (Number(lastRow.rows[0].sort_order) || 0) + 1;
        }
      } catch {
        // Fallback silencioso em caso de erro na consulta
      }
    }

    const hash = createHash('sha256')
      .update(`${id}|${timestamp}|${entry.category}|${entry.actor}|${entry.action}|${entry.ip}|${prevHash}`)
      .digest('hex');

    const logPayload = {
      id,
      timestamp,
      role: entry.severity === 'CRITICAL' ? 'Alerta Forense' : 'Sistema SGSI',
      category: entry.category,
      module: entry.module,
      action: entry.action,
      severity: entry.severity,
      actor: entry.actor,
      target_module: entry.target_module,
      description: entry.description,
      ip: entry.ip,
      previousHash: prevHash,
      prev_hash: prevHash,
      hash,
    };

    if (postgresOnline) {
      await pool.query(
        `INSERT INTO grc_records (collection, record_id, payload, sort_order, created_at, updated_at)
         VALUES ('auditLogs', $1, $2, $3, NOW(), NOW())
         ON CONFLICT (collection, record_id) DO NOTHING`,
        [id, JSON.stringify(logPayload), sortOrder]
      );
    }

    // Persiste também no armazenamento local em disco
    const localDb = await readLocalDiskDB();
    if (!Array.isArray(localDb.auditLogs)) {
      localDb.auditLogs = [];
    }
    (localDb.auditLogs as Array<unknown>).push(logPayload);
    if (localDb.auditLogs.length > 1000) {
      localDb.auditLogs = localDb.auditLogs.slice(-1000);
    }
    await writeLocalDiskDB(localDb).catch(() => {});
  } catch (err) {
    console.warn('Aviso: falha ao persistir auditLog forense:', err);
  }
}
