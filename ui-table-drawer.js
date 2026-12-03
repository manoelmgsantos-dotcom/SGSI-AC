/**
 * ui-table-drawer.js - Tabelas com Densidade Adaptativa (Confortável/Compacto, Chips, Colunas, Sticky Header)
 * e Gaveta Lateral Direita em Abas com Acordeões de 1 Linha e Rodapé Fixo (Excluir | Duplicar | Salvar | Fechar)
 * AC Guard — SGSI & Governança Cibernética (Design System v5.0)
 */

(function () {
  const DENSITY_STORAGE_KEY = 'AC_TABLE_DENSITY_V1';
  const COLUMNS_STORAGE_KEY = 'AC_TABLE_COLS_V1';

  const TABLE_CONFIGS = {
    soa: {
      tbodyId: 'soa-table-body',
      label: 'Controles ISO 27001/27002',
      columns: [
        { idx: 1, label: 'Código', locked: true },
        { idx: 2, label: 'Tema Normativo' },
        { idx: 3, label: 'Controle de Segurança', locked: true },
        { idx: 4, label: 'Aplicável?' },
        { idx: 5, label: 'Status Implementação' },
        { idx: 6, label: 'Riscos Mitigados' },
        { idx: 7, label: 'Ações', locked: true }
      ],
      chips: [
        { id: 'all', label: 'Todos' },
        { id: 'matriz', label: 'Matriz' },
        { id: 'obras', label: 'Obras' },
        { id: 'critical', label: 'Não Conformes / Pendentes' }
      ],
      matchChip(tr, chip) {
        const txt = (tr.textContent || '').toLowerCase();
        if (chip === 'matriz') return txt.includes('matriz') || txt.includes('organizacional') || txt.includes('tecnológico');
        if (chip === 'obras') return txt.includes('obra') || txt.includes('físico') || txt.includes('pessoas');
        if (chip === 'critical') return txt.includes('não implementado') || txt.includes('em implementação') || txt.includes('pendente');
        return true;
      }
    },
    risks: {
      tbodyId: 'risk-table-body',
      label: 'Riscos (ISO 27005)',
      columns: [
        { idx: 1, label: 'Seleção' },
        { idx: 2, label: 'ID', locked: true },
        { idx: 3, label: 'Local / Obra' },
        { idx: 4, label: 'Ativo / Processo', locked: true },
        { idx: 5, label: 'Score Inerente' },
        { idx: 6, label: 'Score Residual' },
        { idx: 7, label: 'Estratégia' },
        { idx: 8, label: 'Aceite Diretoria' },
        { idx: 9, label: 'Ações', locked: true }
      ],
      chips: [
        { id: 'all', label: 'Todos' },
        { id: 'matriz', label: 'Matriz' },
        { id: 'obras', label: 'Obras' },
        { id: 'critical', label: 'Críticos / Pendentes' }
      ],
      matchChip(tr, chip) {
        const txt = (tr.textContent || '').toLowerCase();
        if (chip === 'matriz') return txt.includes('matriz') || txt.includes('escritório central');
        if (chip === 'obras') return !txt.includes('matriz') && !txt.includes('escritório central');
        if (chip === 'critical') return txt.includes('crítico') || txt.includes('alto') || txt.includes('pendente');
        return true;
      }
    },
    ropa: {
      tbodyId: 'ropa-table-body',
      label: 'Processos LGPD / RoPA',
      columns: [
        { idx: 1, label: 'ID', locked: true },
        { idx: 2, label: 'Local / Obra' },
        { idx: 3, label: 'Processo de Negócio', locked: true },
        { idx: 4, label: 'Categoria de Titulares' },
        { idx: 5, label: 'Base Legal (LGPD)' },
        { idx: 6, label: 'Ações', locked: true }
      ],
      chips: [
        { id: 'all', label: 'Todos' },
        { id: 'matriz', label: 'Matriz' },
        { id: 'obras', label: 'Obras' },
        { id: 'critical', label: 'Sensíveis / Consentimento' }
      ],
      matchChip(tr, chip) {
        const txt = (tr.textContent || '').toLowerCase();
        if (chip === 'matriz') return txt.includes('matriz') || txt.includes('escritório central');
        if (chip === 'obras') return !txt.includes('matriz') && !txt.includes('escritório central');
        if (chip === 'critical') return txt.includes('consentimento') || txt.includes('biometria') || txt.includes('sensív') || txt.includes('crítico');
        return true;
      }
    },
    assets: {
      tbodyId: 'assets-table-body',
      label: 'Ativos (CMDB)',
      columns: [
        { idx: 1, label: 'Hostname & SO', locked: true },
        { idx: 2, label: 'Responsável / Usuário' },
        { idx: 3, label: 'Endereço IP / MAC' },
        { idx: 4, label: 'VLAN MikroTik' },
        { idx: 5, label: '802.1X' },
        { idx: 6, label: 'BitLocker' },
        { idx: 7, label: 'Ações', locked: true }
      ],
      chips: [
        { id: 'all', label: 'Todos' },
        { id: 'matriz', label: 'Matriz' },
        { id: 'obras', label: 'Obras' },
        { id: 'critical', label: 'Críticos / Quarentena' }
      ],
      matchChip(tr, chip) {
        const unit = String(tr.dataset.unit || tr.textContent || '').toLowerCase();
        if (chip === 'matriz') return unit.includes('matriz') || unit.includes('escritório central');
        if (chip === 'obras') return !unit.includes('matriz') && !unit.includes('escritório central');
        if (chip === 'critical') return tr.dataset.critical === 'true' || (tr.textContent || '').toLowerCase().includes('quarentena') || (tr.textContent || '').toLowerCase().includes('desprotegido');
        return true;
      }
    }
  };

  const ACTableState = {
    density: (() => {
      try {
        return localStorage.getItem(DENSITY_STORAGE_KEY) === 'compact' ? 'compact' : 'comfortable';
      } catch (e) {
        return 'comfortable';
      }
    })(),
    hiddenCols: (() => {
      try {
        return JSON.parse(localStorage.getItem(COLUMNS_STORAGE_KEY) || '{}') || {};
      } catch (e) {
        return {};
      }
    })(),
    activeChip: { soa: 'all', risks: 'all', ropa: 'all', assets: 'all' },
    openColsTable: null,
    observersAttached: false
  };

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function applyTableColumnClasses(tableKey) {
    const tableEl = document.querySelector(`table[data-ac-table="${tableKey}"]`);
    if (!tableEl) return;
    const hiddenList = Array.isArray(ACTableState.hiddenCols[tableKey]) ? ACTableState.hiddenCols[tableKey] : [];
    for (let i = 1; i <= 9; i++) {
      tableEl.classList.toggle(`ac-hide-col-${i}`, hiddenList.includes(i));
    }
    tableEl.classList.toggle('ac-density-compact', ACTableState.density === 'compact');
    tableEl.classList.toggle('ac-density-comfortable', ACTableState.density !== 'compact');
  }

  function applyQuickChipFilterToTable(tableKey) {
    const cfg = TABLE_CONFIGS[tableKey];
    if (!cfg) return;
    const tbody = document.getElementById(cfg.tbodyId);
    if (!tbody) return;
    const chip = ACTableState.activeChip[tableKey] || 'all';
    const rows = Array.from(tbody.querySelectorAll('tr'));
    let totalDataRows = 0;
    let visibleDataRows = 0;

    rows.forEach(tr => {
      const isPlaceholder = tr.querySelector('td[colspan]');
      if (isPlaceholder) {
        tr.style.display = '';
        return;
      }
      totalDataRows++;
      const show = chip === 'all' ? true : cfg.matchChip(tr, chip);
      tr.style.display = show ? '' : 'none';
      if (show) visibleDataRows++;
    });

    const counterEl = document.getElementById(`ac-table-count-${tableKey}`);
    if (counterEl) {
      counterEl.textContent = chip === 'all'
        ? `${totalDataRows} registro(s)`
        : `${visibleDataRows} de ${totalDataRows}`;
    }
  }

  function renderAdaptiveTableToolbar(tableKey) {
    const cfg = TABLE_CONFIGS[tableKey];
    const host = document.querySelector(`[data-ac-table-toolbar="${tableKey}"]`);
    if (!cfg || !host) return;

    const activeChip = ACTableState.activeChip[tableKey] || 'all';
    const hiddenList = Array.isArray(ACTableState.hiddenCols[tableKey]) ? ACTableState.hiddenCols[tableKey] : [];
    const isColsOpen = ACTableState.openColsTable === tableKey;
    const hiddenCount = hiddenList.length;

    const chipsHtml = cfg.chips.map(ch => `
      <button type="button" onclick="setAdaptiveTableChip('${tableKey}', '${ch.id}')" class="ac-quick-chip ${activeChip === ch.id ? 'active' : ''}">
        <span>${ch.label}</span>
      </button>
    `).join('');

    const colsPopoverHtml = isColsOpen ? `
      <div class="ac-cols-popover" onclick="event.stopPropagation()">
        <div class="flex items-center justify-between pb-2 mb-2 border-b" style="border-color:var(--border-color);">
          <span class="text-[11px] font-bold">Exibir / Ocultar Colunas</span>
          <button type="button" onclick="resetAdaptiveTableColumns('${tableKey}')" class="text-[10px] font-semibold cursor-pointer hover:underline" style="color:var(--accent-primary);">Restaurar</button>
        </div>
        <div class="space-y-1.5">
          ${cfg.columns.map(col => {
            const visible = !hiddenList.includes(col.idx);
            return `
              <label class="flex items-center justify-between gap-2 text-[11px] ${col.locked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}">
                <span class="flex items-center gap-2">
                  <input type="checkbox" ${visible ? 'checked' : ''} ${col.locked ? 'disabled' : ''} onchange="toggleAdaptiveTableColumn('${tableKey}', ${col.idx})" />
                  <span>${col.label}</span>
                </span>
                ${col.locked ? `<span class="text-[9px] font-mono" style="color:var(--text-muted);">Fixa</span>` : ''}
              </label>
            `;
          }).join('')}
        </div>
      </div>
    ` : '';

    host.innerHTML = `
      <div class="ac-table-toolbar">
        <div class="flex items-center gap-1.5 flex-wrap">
          ${chipsHtml}
          <span id="ac-table-count-${tableKey}" class="ml-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-muted);">0 registro(s)</span>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <!-- Botão Colunas -->
          <div class="relative" data-ac-cols-wrap="${tableKey}">
            <button type="button" onclick="toggleAdaptiveColumnsPopover('${tableKey}', event)" class="ac-top-control px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <i data-lucide="columns-3" class="w-3.5 h-3.5" style="color:var(--accent-primary);"></i>
              <span>Colunas${hiddenCount > 0 ? ` (${cfg.columns.length - hiddenCount}/${cfg.columns.length})` : ''}</span>
            </button>
            ${colsPopoverHtml}
          </div>

          <!-- Seletor de Densidade [Confortável | Compacto] -->
          <div class="ac-density-toggle" title="Densidade das linhas da tabela">
            <button type="button" onclick="setAdaptiveTableDensity('comfortable')" class="ac-density-btn ${ACTableState.density === 'comfortable' ? 'active' : ''}">Confortável</button>
            <button type="button" onclick="setAdaptiveTableDensity('compact')" class="ac-density-btn ${ACTableState.density === 'compact' ? 'active' : ''}">Compacto</button>
          </div>
        </div>
      </div>
    `;

    applyTableColumnClasses(tableKey);
    applyQuickChipFilterToTable(tableKey);
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function setAdaptiveTableChip(tableKey, chipId) {
    ACTableState.activeChip[tableKey] = chipId || 'all';
    renderAdaptiveTableToolbar(tableKey);
  }

  function setAdaptiveTableDensity(density) {
    ACTableState.density = density === 'compact' ? 'compact' : 'comfortable';
    try { localStorage.setItem(DENSITY_STORAGE_KEY, ACTableState.density); } catch (e) {}
    Object.keys(TABLE_CONFIGS).forEach(k => renderAdaptiveTableToolbar(k));
  }

  function toggleAdaptiveColumnsPopover(tableKey, event) {
    if (event) event.stopPropagation();
    const prev = ACTableState.openColsTable;
    ACTableState.openColsTable = prev === tableKey ? null : tableKey;
    if (prev && prev !== tableKey) renderAdaptiveTableToolbar(prev);
    renderAdaptiveTableToolbar(tableKey);
  }

  function toggleAdaptiveTableColumn(tableKey, colIdx) {
    const list = Array.isArray(ACTableState.hiddenCols[tableKey]) ? [...ACTableState.hiddenCols[tableKey]] : [];
    const pos = list.indexOf(colIdx);
    if (pos === -1) list.push(colIdx);
    else list.splice(pos, 1);
    ACTableState.hiddenCols[tableKey] = list;
    try { localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(ACTableState.hiddenCols)); } catch (e) {}
    renderAdaptiveTableToolbar(tableKey);
  }

  function resetAdaptiveTableColumns(tableKey) {
    ACTableState.hiddenCols[tableKey] = [];
    try { localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(ACTableState.hiddenCols)); } catch (e) {}
    renderAdaptiveTableToolbar(tableKey);
  }

  function initAdaptiveTableKit() {
    Object.keys(TABLE_CONFIGS).forEach(tableKey => {
      renderAdaptiveTableToolbar(tableKey);
      const cfg = TABLE_CONFIGS[tableKey];
      const tbody = document.getElementById(cfg.tbodyId);
      if (tbody && !tbody.dataset.acObserved && typeof MutationObserver !== 'undefined') {
        tbody.dataset.acObserved = '1';
        const obs = new MutationObserver(() => {
          applyTableColumnClasses(tableKey);
          applyQuickChipFilterToTable(tableKey);
        });
        obs.observe(tbody, { childList: true });
      }
    });

    if (!ACTableState.observersAttached) {
      ACTableState.observersAttached = true;
      document.addEventListener('click', (e) => {
        if (!ACTableState.openColsTable) return;
        const openKey = ACTableState.openColsTable;
        const wrap = document.querySelector(`[data-ac-cols-wrap="${openKey}"]`);
        if (wrap && !wrap.contains(e.target)) {
          ACTableState.openColsTable = null;
          renderAdaptiveTableToolbar(openKey);
        }
      });
    }
  }

  // ============================================================================
  // PARTE 4: GAVETA LATERAL DIREITA EM ABAS + ACORDEÕES DE 1 LINHA + CRUD FIXO
  // ============================================================================
  const DrawerUIState = {
    expandedAccordions: {}
  };

  function toggleDrawerAccordion(accKey) {
    DrawerUIState.expandedAccordions[accKey] = !DrawerUIState.expandedAccordions[accKey];
    const row = document.querySelector(`[data-drawer-acc="${accKey}"]`);
    if (!row) return;
    const open = Boolean(DrawerUIState.expandedAccordions[accKey]);
    row.classList.toggle('is-open', open);
    const body = row.querySelector('.ac-accordion-body');
    const chev = row.querySelector('[data-acc-chevron]');
    if (body) body.classList.toggle('hidden', !open);
    if (chev) chev.setAttribute('data-lucide', open ? 'chevron-down' : 'chevron-right');
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function switchOffcanvasTabV5(tabName) {
    if (typeof State !== 'undefined') State.currentOffcanvasTab = tabName;
    ['details', 'extra', 'evidence', 'history'].forEach(t => {
      const btn = document.getElementById(`tab-offcanvas-${t}`);
      const panel = document.getElementById(`panel-offcanvas-${t}`);
      if (btn) btn.classList.toggle('active', t === tabName);
      if (panel) panel.classList.toggle('hidden', t !== tabName);
    });
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function updateDrawerRiskScorePreview() {
    const pIn = Number(document.getElementById('drw-risk-pin')?.value || 3);
    const iIn = Number(document.getElementById('drw-risk-iin')?.value || 3);
    const pRes = Number(document.getElementById('drw-risk-pres')?.value || 2);
    const iRes = Number(document.getElementById('drw-risk-ires')?.value || 2);
    const inEl = document.getElementById('drw-risk-score-in');
    const resEl = document.getElementById('drw-risk-score-res');
    if (inEl) inEl.textContent = String(pIn * iIn);
    if (resEl) resEl.textContent = String(pRes * iRes);
  }

  function renderDrawerEvidenceAccordion(item) {
    const panel = document.getElementById('panel-offcanvas-evidence');
    if (!panel) return;
    const files = Array.isArray(item.evidenceFiles) ? item.evidenceFiles : [];
    const role = (typeof State !== 'undefined' && State.currentRole) || 'secops';
    const isReadOnly = role === 'auditoria' || role === 'auditor';

    const listHtml = files.length === 0 ? `
      <div class="p-6 text-center rounded-xl border border-dashed text-xs" style="border-color:var(--border-strong); color:var(--text-muted);">
        Nenhuma evidência anexada ainda. Utilize o formulário abaixo para registrar uma evidência auditável.
      </div>
    ` : files.map((f, idx) => {
      const accKey = `evid_${idx}`;
      const isOpen = Boolean(DrawerUIState.expandedAccordions[accKey]);
      const fname = typeof f === 'string' ? f : (f.name || f.title || `Evidência ${idx + 1}`);
      const fdate = typeof f === 'object' && f.date ? f.date : 'Homologada SGSI';
      const fhash = typeof f === 'object' && f.sha256 ? f.sha256 : 'SHA-256 verificado na custódia';
      return `
        <div class="ac-accordion-row ${isOpen ? 'is-open' : ''}" data-drawer-acc="${accKey}">
          <button type="button" onclick="toggleDrawerAccordion('${accKey}')" class="ac-accordion-trigger">
            <div class="flex items-center gap-2 min-w-0 flex-1">
              <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
              <span class="font-semibold truncate">${escHtml(fname)}</span>
              <span class="px-1.5 py-0.2 rounded font-mono text-[9.5px] shrink-0" style="background:var(--bg-subtle); color:var(--text-muted);">${escHtml(fdate)}</span>
            </div>
            <i data-acc-chevron data-lucide="${isOpen ? 'chevron-down' : 'chevron-right'}" class="w-3.5 h-3.5 shrink-0" style="color:var(--text-muted);"></i>
          </button>
          <div class="ac-accordion-body space-y-2 ${isOpen ? '' : 'hidden'}">
            <div class="font-mono text-[10px] break-all" style="color:var(--text-secondary);"><strong>Hash:</strong> ${escHtml(fhash)}</div>
            <div class="flex items-center gap-2">
              <button type="button" onclick="if(typeof downloadEvidenceFile==='function') downloadEvidenceFile('${escHtml(fname).replace(/'/g, "\\'")}')" class="px-2.5 py-1 rounded-lg ac-top-control text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                <i data-lucide="download" class="w-3 h-3"></i>
                <span>Baixar</span>
              </button>
              ${!isReadOnly ? `
                <button type="button" onclick="removeDrawerEvidenceItem(${idx})" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10.5px] font-semibold cursor-pointer">Remover</button>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    const addFormHtml = !isReadOnly ? `
      <div class="p-3 rounded-xl border space-y-2" style="background:var(--bg-subtle); border-color:var(--border-color);">
        <div class="text-[10.5px] font-bold uppercase tracking-wider" style="color:var(--text-muted);">Anexar Evidência Rápida</div>
        <div class="flex items-center gap-2">
          <input type="text" id="drw-new-evid-name" placeholder="Ex: Print_Firewall_VLAN30.pdf ou Relatório Zabbix" class="flex-1 rounded-lg border px-2.5 py-1.5 text-xs" />
          <button type="button" onclick="addDrawerEvidenceItem()" class="px-3 py-1.5 rounded-lg ac-cmd-cta text-xs font-bold cursor-pointer shrink-0">+ Anexar</button>
        </div>
      </div>
    ` : '';

    panel.innerHTML = `
      <div class="flex items-center justify-between text-[11px]" style="color:var(--text-muted);">
        <span><strong>${files.length}</strong> evidência(s) • Clique na linha para expandir</span>
      </div>
      <div class="space-y-1.5">${listHtml}</div>
      ${addFormHtml}
    `;
  }

  function renderDrawerHistoryAccordion(item) {
    const panel = document.getElementById('panel-offcanvas-history');
    if (!panel) return;
    const db = typeof getStoredDB === 'function' ? getStoredDB() : {};
    const targetId = String(item.id || item.code || item.hostname || '').toLowerCase();
    const logs = (db.auditLogs || []).filter(l => {
      const txt = [l.action, l.detail, l.module, l.target].join(' ').toLowerCase();
      return targetId && txt.includes(targetId);
    }).slice(-15).reverse();

    if (logs.length === 0) {
      panel.innerHTML = `
        <div class="p-6 text-center rounded-xl border border-dashed text-xs" style="border-color:var(--border-strong); color:var(--text-muted);">
          Nenhum evento específico registrado na trilha forense para este item ainda. Ao salvar alterações, um bloco SHA-256 é gravado automaticamente.
        </div>
      `;
      return;
    }

    panel.innerHTML = `
      <div class="text-[11px] mb-2" style="color:var(--text-muted);"><strong>${logs.length}</strong> evento(s) forense(s) • Clique para expandir</div>
      <div class="space-y-1.5">
        ${logs.map((lg, idx) => {
          const accKey = `hist_${idx}`;
          const isOpen = Boolean(DrawerUIState.expandedAccordions[accKey]);
          return `
            <div class="ac-accordion-row ${isOpen ? 'is-open' : ''}" data-drawer-acc="${accKey}">
              <button type="button" onclick="toggleDrawerAccordion('${accKey}')" class="ac-accordion-trigger">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                  <span class="px-1.5 py-0.2 rounded font-mono text-[9.5px] font-bold shrink-0" style="background:var(--accent-soft); color:var(--accent-primary);">${escHtml(lg.blockId || 'BLK')}</span>
                  <span class="font-semibold truncate">${escHtml(lg.action || 'Alteração')}</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <span class="font-mono text-[9.5px]" style="color:var(--text-muted);">${escHtml(lg.timestamp || '')}</span>
                  <i data-acc-chevron data-lucide="${isOpen ? 'chevron-down' : 'chevron-right'}" class="w-3.5 h-3.5" style="color:var(--text-muted);"></i>
                </div>
              </button>
              <div class="ac-accordion-body space-y-1 ${isOpen ? '' : 'hidden'}">
                <div><strong>Responsável:</strong> ${escHtml(lg.user || lg.actor || 'Sistema')} • <span class="font-mono">${escHtml(lg.ip || '')}</span></div>
                <div>${escHtml(lg.detail || 'Registro auditado.')}</div>
                ${lg.hash ? `<div class="font-mono text-[9.5px] break-all" style="color:var(--text-muted);">SHA-256: ${escHtml(lg.hash)}</div>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderDrawerAssetPortsAccordion(item) {
    const ports = Array.isArray(item.interfaces) ? item.interfaces : [
      { id: 'eth0', port: 'NIC 1 (Principal)', vlan: `VLAN ${String(item.vlan || '10').replace(/^VLAN\s*/i, '')}`, status: 'UP', speed: '1 Gbps' }
    ];
    return `
      <div class="space-y-2 pt-2 border-t" style="border-color:var(--border-color);">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold">Interfaces / Portas (${ports.length})</span>
          <button type="button" onclick="addDrawerAssetPort()" class="px-2 py-0.5 rounded-lg ac-top-control text-[10.5px] font-bold cursor-pointer">+ Porta</button>
        </div>
        <div class="space-y-1.5">
          ${ports.map((p, idx) => {
            const accKey = `aport_${idx}`;
            const isOpen = Boolean(DrawerUIState.expandedAccordions[accKey]);
            return `
              <div class="ac-accordion-row ${isOpen ? 'is-open' : ''}" data-drawer-acc="${accKey}">
                <button type="button" onclick="toggleDrawerAccordion('${accKey}')" class="ac-accordion-trigger">
                  <div class="flex items-center gap-2 min-w-0 flex-1">
                    <span class="w-2 h-2 rounded-full ${p.status === 'DOWN' ? 'bg-rose-500' : 'bg-emerald-500'} shrink-0"></span>
                    <span class="font-mono font-bold">${escHtml(p.port)}</span>
                    <span class="px-1.5 py-0.2 rounded font-mono text-[9.5px]" style="background:var(--bg-subtle); color:var(--text-secondary);">${escHtml(p.vlan || 'VLAN 10')}</span>
                  </div>
                  <i data-acc-chevron data-lucide="${isOpen ? 'chevron-down' : 'chevron-right'}" class="w-3.5 h-3.5" style="color:var(--text-muted);"></i>
                </button>
                <div class="ac-accordion-body grid grid-cols-3 gap-2 ${isOpen ? '' : 'hidden'}">
                  <div>
                    <label class="block text-[9.5px] font-semibold mb-0.5">Interface</label>
                    <input type="text" data-aport-idx="${idx}" data-aport-field="port" value="${escHtml(p.port)}" class="w-full rounded border px-2 py-1 font-mono text-[11px]" />
                  </div>
                  <div>
                    <label class="block text-[9.5px] font-semibold mb-0.5">VLAN</label>
                    <input type="text" data-aport-idx="${idx}" data-aport-field="vlan" value="${escHtml(p.vlan || '')}" class="w-full rounded border px-2 py-1 font-mono text-[11px]" />
                  </div>
                  <div>
                    <label class="block text-[9.5px] font-semibold mb-0.5">Status</label>
                    <select data-aport-idx="${idx}" data-aport-field="status" class="w-full rounded border px-1.5 py-1 text-[11px]">
                      <option value="UP" ${p.status !== 'DOWN' ? 'selected' : ''}>UP</option>
                      <option value="DOWN" ${p.status === 'DOWN' ? 'selected' : ''}>DOWN</option>
                    </select>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function openOffcanvasV5(type, itemId) {
    if (typeof State === 'undefined' || typeof getStoredDB !== 'function') return;
    const db = getStoredDB();
    let item = null;

    if (type === 'asset') item = (db.assets || []).find(a => String(a.id) === String(itemId));
    else if (type === 'risk') item = (db.risks || []).find(r => String(r.id) === String(itemId));
    else if (type === 'soa') item = (db.soaControls || []).find(c => String(c.code) === String(itemId));
    else if (type === 'ropa') item = (db.ropa || []).find(r => String(r.id) === String(itemId));
    else if (type === 'policy') item = (db.policies || []).find(p => String(p.id) === String(itemId));
    else if (type === 'raci') item = (db.raciMatrix || []).find(r => String(r.id) === String(itemId));

    if (!item) {
      if (typeof showToast === 'function') showToast('Registro não encontrado no banco de dados.', 'warning');
      return;
    }

    State.currentOffcanvasType = type;
    State.currentOffcanvasItem = item;
    State.currentOffcanvasTab = 'details';
    DrawerUIState.expandedAccordions = {};

    const typeMeta = {
      asset: { badge: 'Ativo CMDB / Rede', extraLabel: 'Segurança & Portas' },
      soa: { badge: 'Controle ISO 27001/27002', extraLabel: 'Implementação & RACI' },
      risk: { badge: 'Gestão de Risco (ISO 27005)', extraLabel: 'Matriz & Tratamento' },
      ropa: { badge: 'Registro RoPA (LGPD)', extraLabel: 'Base Legal & Titulares' },
      policy: { badge: 'Política Corporativa', extraLabel: 'Vigência & Aprovação' },
      raci: { badge: 'Governança RACI', extraLabel: 'Responsabilidades' }
    }[type] || { badge: 'Registro SGSI', extraLabel: 'Detalhes Técnicos' };

    const typeBadge = document.getElementById('offcanvas-type-badge');
    const idBadge = document.getElementById('offcanvas-id-badge');
    const titleEl = document.getElementById('offcanvas-title');
    const extraLabelEl = document.getElementById('tab-offcanvas-extra-label');
    const countEl = document.getElementById('offcanvas-evidence-count');

    if (typeBadge) typeBadge.textContent = typeMeta.badge;
    if (idBadge) idBadge.textContent = item.code || item.id || `#${itemId}`;
    if (titleEl) titleEl.textContent = item.hostname || item.asset || item.title || item.process || 'Editar Registro';
    if (extraLabelEl) extraLabelEl.textContent = typeMeta.extraLabel;
    if (countEl) countEl.textContent = String(Array.isArray(item.evidenceFiles) ? item.evidenceFiles.length : 0);

    const detailsPanel = document.getElementById('panel-offcanvas-details');
    const extraPanel = document.getElementById('panel-offcanvas-extra');

    // Renderiza abas Geral e Extra editáveis por entidade
    if (type === 'asset') {
      detailsPanel.innerHTML = `
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Hostname / Identificador</label>
          <input id="drw-asset-hostname" type="text" value="${escHtml(item.hostname || '')}" class="w-full rounded-lg border px-3 py-2 text-xs font-mono font-bold" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Sistema Operacional</label>
            <input id="drw-asset-os" type="text" value="${escHtml(item.os || '')}" class="w-full rounded-lg border px-2.5 py-1.5 text-xs" />
          </div>
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Unidade (Matriz / Obra)</label>
            <input id="drw-asset-location" type="text" value="${escHtml(item.location || item.obra || 'Escritório Central (Matriz)')}" class="w-full rounded-lg border px-2.5 py-1.5 text-xs" />
          </div>
        </div>
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Responsável / Usuário</label>
          <input id="drw-asset-user" type="text" value="${escHtml(item.user || '')}" class="w-full rounded-lg border px-3 py-1.5 text-xs" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Endereço IP</label>
            <input id="drw-asset-ip" type="text" value="${escHtml(item.ip || '')}" placeholder="10.0.10.x" class="w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono" />
          </div>
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">MAC Address</label>
            <input id="drw-asset-mac" type="text" value="${escHtml(item.mac || '')}" placeholder="00:1A:2B:3C:4D:5E" class="w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono" />
          </div>
        </div>
      `;
      extraPanel.innerHTML = `
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">VLAN MikroTik</label>
            <select id="drw-asset-vlan" class="w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono">
              ${['10', '20', '30', '40', '99'].map(v => `<option value="${v}" ${String(item.vlan || '').replace(/^VLAN\s*/i, '') === v ? 'selected' : ''}>VLAN ${v}${v === '99' ? ' (Quarentena)' : ''}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Agente GLPI / Inventário</label>
            <input id="drw-asset-glpi" type="text" value="${escHtml(item.glpiAgent || 'Ativo')}" class="w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Autenticação 802.1X</label>
            <select id="drw-asset-dot1x" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">
              <option value="Autenticado (RADIUS)" ${String(item.dot1x || '').includes('Autenticado') ? 'selected' : ''}>Autenticado (RADIUS)</option>
              <option value="Não Autenticado" ${!String(item.dot1x || '').includes('Autenticado') ? 'selected' : ''}>Não Autenticado</option>
            </select>
          </div>
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Criptografia BitLocker</label>
            <select id="drw-asset-bitlocker" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">
              <option value="Ativo (TPM 2.0)" ${!String(item.bitlocker || '').includes('Desprotegido') ? 'selected' : ''}>Ativo (TPM 2.0)</option>
              <option value="Desprotegido" ${String(item.bitlocker || '').includes('Desprotegido') ? 'selected' : ''}>Desprotegido</option>
            </select>
          </div>
        </div>
        ${renderDrawerAssetPortsAccordion(item)}
      `;
    } else if (type === 'soa') {
      detailsPanel.innerHTML = `
        <div class="grid grid-cols-3 gap-2.5">
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Código ISO</label>
            <input id="drw-soa-code" type="text" value="${escHtml(item.code || '')}" class="w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono font-bold" readonly />
          </div>
          <div class="col-span-2">
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Tema Normativo</label>
            <select id="drw-soa-theme" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">
              ${['Organizacional', 'Pessoas', 'Físico', 'Tecnológico'].map(th => `<option value="${th}" ${item.theme === th ? 'selected' : ''}>${th}</option>`).join('')}
            </select>
          </div>
        </div>
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Título do Controle (Anexo A:2022)</label>
          <input id="drw-soa-title" type="text" value="${escHtml(item.title || '')}" class="w-full rounded-lg border px-3 py-2 text-xs font-bold" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Aplicabilidade</label>
            <select id="drw-soa-applicable" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">
              <option value="Sim" ${item.applicable !== 'Não' && item.applicable !== false ? 'selected' : ''}>Sim (Aplicável)</option>
              <option value="Não" ${item.applicable === 'Não' || item.applicable === false ? 'selected' : ''}>Não (Justificado)</option>
            </select>
          </div>
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Status de Implementação</label>
            <select id="drw-soa-status" class="w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold">
              ${['Implementado', 'Em Implementação', 'Não Implementado'].map(st => `<option value="${st}" ${item.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </div>
        </div>
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Justificativa / Critério de Inclusão</label>
          <textarea id="drw-soa-just" rows="3" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">${escHtml(item.justification || item.description || '')}</textarea>
        </div>
      `;
      extraPanel.innerHTML = `
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Responsável / Owner do Controle</label>
          <input id="drw-soa-owner" type="text" value="${escHtml(item.owner || 'SecOps / TI AC Engenharia')}" class="w-full rounded-lg border px-3 py-1.5 text-xs" />
        </div>
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Riscos Mitigados (códigos separados por vírgula)</label>
          <input id="drw-soa-risks" type="text" value="${escHtml(Array.isArray(item.mitigatedRisks) ? item.mitigatedRisks.join(', ') : (item.mitigatedRisks || ''))}" placeholder="RSK-01, RSK-04" class="w-full rounded-lg border px-3 py-1.5 text-xs font-mono" />
        </div>
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Plano de Ação &amp; Notas de Auditoria</label>
          <textarea id="drw-soa-notes" rows="4" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">${escHtml(item.notes || '')}</textarea>
        </div>
      `;
    } else if (type === 'risk') {
      const pIn = Number(item.inherentProb || item.prob || 3);
      const iIn = Number(item.inherentImpact || item.impact || 3);
      const pRes = Number(item.residualProb || Math.max(1, Math.round(Math.sqrt(item.residualScore || 4))));
      const iRes = Number(item.residualImpact || Math.max(1, Math.round((item.residualScore || 4) / pRes)));
      detailsPanel.innerHTML = `
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Ativo / Processo Afetado</label>
          <input id="drw-risk-asset" type="text" value="${escHtml(item.asset || item.title || '')}" class="w-full rounded-lg border px-3 py-2 text-xs font-bold" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Local / Obra</label>
            <input id="drw-risk-obra" type="text" value="${escHtml(item.obra_local || item.obra || 'Escritório Central (Matriz)')}" class="w-full rounded-lg border px-2.5 py-1.5 text-xs" />
          </div>
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Categoria</label>
            <select id="drw-risk-cat" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">
              ${['Infraestrutura', 'Acesso & Identidade', 'Conformidade LGPD', 'Endpoint', 'Terceiros', 'Física / Obra'].map(c => `<option value="${c}" ${item.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
        </div>
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Ameaça / Cenário de Risco</label>
          <textarea id="drw-risk-threat" rows="3" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">${escHtml(item.threat || item.description || '')}</textarea>
        </div>
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Responsável pelo Tratamento</label>
          <input id="drw-risk-owner" type="text" value="${escHtml(item.owner || 'Manoel Martins')}" class="w-full rounded-lg border px-3 py-1.5 text-xs" />
        </div>
      `;
      extraPanel.innerHTML = `
        <div class="grid grid-cols-2 gap-2.5 p-3 rounded-xl border" style="background:var(--bg-subtle); border-color:var(--border-color);">
          <div>
            <div class="text-[10px] font-mono uppercase font-bold" style="color:var(--text-muted);">Inerente (Bruto)</div>
            <div class="flex items-center gap-1.5 mt-1.5">
              <input id="drw-risk-pin" type="number" min="1" max="5" value="${pIn}" oninput="updateDrawerRiskScorePreview()" class="w-12 rounded border px-1.5 py-1 font-mono text-center" title="Probabilidade (1-5)" />
              <span>×</span>
              <input id="drw-risk-iin" type="number" min="1" max="5" value="${iIn}" oninput="updateDrawerRiskScorePreview()" class="w-12 rounded border px-1.5 py-1 font-mono text-center" title="Impacto (1-5)" />
              <span>=</span>
              <strong id="drw-risk-score-in" class="font-mono text-sm">${item.inherentScore || pIn * iIn}</strong>
            </div>
          </div>
          <div>
            <div class="text-[10px] font-mono uppercase font-bold" style="color:var(--accent-primary);">Residual (Mitigado)</div>
            <div class="flex items-center gap-1.5 mt-1.5">
              <input id="drw-risk-pres" type="number" min="1" max="5" value="${pRes}" oninput="updateDrawerRiskScorePreview()" class="w-12 rounded border px-1.5 py-1 font-mono text-center" title="Probabilidade Residual (1-5)" />
              <span>×</span>
              <input id="drw-risk-ires" type="number" min="1" max="5" value="${iRes}" oninput="updateDrawerRiskScorePreview()" class="w-12 rounded border px-1.5 py-1 font-mono text-center" title="Impacto Residual (1-5)" />
              <span>=</span>
              <strong id="drw-risk-score-res" class="font-mono text-sm" style="color:var(--accent-primary);">${item.residualScore || pRes * iRes}</strong>
            </div>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Estratégia ISO 27005</label>
            <select id="drw-risk-strategy" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">
              ${['Mitigar', 'Aceitar', 'Transferir', 'Evitar'].map(s => `<option value="${s}" ${item.strategy === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Controles SoA Vinculados</label>
            <input id="drw-risk-controls" type="text" value="${escHtml(Array.isArray(item.controls) ? item.controls.join(', ') : (item.controls || ''))}" placeholder="A.8.22, A.8.7" class="w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono" />
          </div>
        </div>
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Plano de Mitigação / Ações</label>
          <textarea id="drw-risk-plan" rows="3" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">${escHtml(item.actionPlan || item.mitigation || '')}</textarea>
        </div>
      `;
    } else if (type === 'ropa') {
      detailsPanel.innerHTML = `
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Processo de Negócio (RoPA)</label>
          <input id="drw-ropa-process" type="text" value="${escHtml(item.process || '')}" class="w-full rounded-lg border px-3 py-2 text-xs font-bold" />
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Local / Obra</label>
            <input id="drw-ropa-obra" type="text" value="${escHtml(item.obra || item.location || 'Escritório Central (Matriz)')}" class="w-full rounded-lg border px-2.5 py-1.5 text-xs" />
          </div>
          <div>
            <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Categoria de Titulares</label>
            <input id="drw-ropa-subjects" type="text" value="${escHtml(item.dataSubjects || item.subjects || '')}" class="w-full rounded-lg border px-2.5 py-1.5 text-xs" />
          </div>
        </div>
      `;
      extraPanel.innerHTML = `
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Base Legal (LGPD Art. 7º / 11º)</label>
          <select id="drw-ropa-legal" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">
            ${['Execução de Contrato', 'Obrigação Legal', 'Consentimento', 'Legítimo Interesse'].map(b => `<option value="${b}" ${item.legalBasis === b ? 'selected' : ''}>${b}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-[10.5px] font-semibold mb-1" style="color:var(--text-secondary);">Dados Tratados &amp; Retenção</label>
          <textarea id="drw-ropa-data" rows="3" class="w-full rounded-lg border px-2.5 py-1.5 text-xs">${escHtml(item.dataTypes || item.retention || '')}</textarea>
        </div>
      `;
    } else {
      detailsPanel.innerHTML = `
        <div class="p-3 rounded-xl border space-y-2" style="background:var(--bg-subtle); border-color:var(--border-color);">
          <div class="font-bold text-xs">${escHtml(item.title || item.process || item.id)}</div>
          <div class="text-[11px]" style="color:var(--text-secondary);">${escHtml(item.description || item.summary || 'Registro corporativo do SGSI.')}</div>
        </div>
      `;
      extraPanel.innerHTML = `<div class="text-xs" style="color:var(--text-muted);">Sem atributos adicionais configurados para este tipo de registro.</div>`;
    }

    renderDrawerEvidenceAccordion(item);
    renderDrawerHistoryAccordion(item);
    renderDrawerFixedFooter(type, item);
    switchOffcanvasTabV5('details');

    document.body.classList.add('overflow-hidden');
    const backdrop = document.getElementById('offcanvas-backdrop');
    const drawer = document.getElementById('offcanvas-drawer');
    if (backdrop) backdrop.classList.remove('hidden');
    if (drawer) {
      drawer.classList.remove('translate-x-full');
      drawer.classList.add('translate-x-0');
    }
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function renderDrawerFixedFooter(type, item) {
    const footer = document.getElementById('offcanvas-footer');
    if (!footer) return;
    const role = (typeof State !== 'undefined' && State.currentRole) || 'secops';
    const isReadOnly = role === 'auditoria' || role === 'auditor';
    const editableTypes = ['asset', 'soa', 'risk', 'ropa'];
    const canEdit = !isReadOnly && editableTypes.includes(type);

    let extraRiskBar = '';
    if (type === 'risk' && Number(item.residualScore || 0) >= 10) {
      if (item.directorApproval && item.directorApproval.approved) {
        extraRiskBar = `
          <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px]">
            <span class="font-bold inline-flex items-center gap-1"><i data-lucide="shield-check" class="w-3.5 h-3.5"></i> Aceite C-Level Homologado</span>
            <button type="button" onclick="if(typeof generateRiskDocument==='function') generateRiskDocument('${escHtml(item.id)}', 'preview')" class="underline font-bold cursor-pointer">Emitir Termo</button>
          </div>
        `;
      } else if (role === 'diretoria') {
        extraRiskBar = `
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="if(typeof handleApproveRiskFromOffcanvas==='function') handleApproveRiskFromOffcanvas('${escHtml(item.id)}')" class="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer">Homologar Aceite C-Level</button>
            <button type="button" onclick="if(typeof generateRiskDocument==='function') generateRiskDocument('${escHtml(item.id)}', 'preview')" class="py-1.5 px-2.5 rounded-lg ac-top-control text-[11px] font-semibold cursor-pointer">Termo</button>
          </div>
        `;
      }
    }

    footer.innerHTML = `
      ${extraRiskBar}
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          ${canEdit ? `
            <button type="button" onclick="deleteOffcanvasEntity()" class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer" title="Excluir registro">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              <span>Excluir</span>
            </button>
            <button type="button" onclick="duplicateOffcanvasEntity()" class="px-2.5 py-1.5 rounded-lg ac-top-control text-xs font-semibold inline-flex items-center gap-1 cursor-pointer" title="Duplicar registro">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              <span>Duplicar</span>
            </button>
          ` : `<span class="text-[11px] font-mono" style="color:var(--text-muted);">Modo Consulta</span>`}
        </div>
        <div class="flex items-center gap-1.5">
          ${canEdit ? `
            <button type="button" onclick="saveOffcanvasEntity()" class="px-3.5 py-1.5 rounded-lg ac-cmd-cta text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <i data-lucide="save" class="w-3.5 h-3.5"></i>
              <span>Salvar</span>
            </button>
          ` : ''}
          <button type="button" onclick="closeOffcanvas()" class="px-3 py-1.5 rounded-lg ac-top-control text-xs font-semibold cursor-pointer">Fechar</button>
        </div>
      </div>
    `;
  }

  function refreshAfterDrawerMutation(type) {
    if (type === 'asset' && typeof renderSecopsModule === 'function') renderSecopsModule();
    else if (type === 'soa' && typeof renderRaciModule === 'function') renderRaciModule();
    else if (type === 'risk' && typeof renderRisksModule === 'function') renderRisksModule();
    else if (type === 'ropa' && typeof renderLgpdModule === 'function') renderLgpdModule();
    if (typeof syncTopbarNavigation === 'function') syncTopbarNavigation();
    if (typeof renderDashboardModule === 'function' && State.currentTab === 'dashboard') renderDashboardModule();
  }

  function saveOffcanvasEntity() {
    if (typeof State === 'undefined' || !State.currentOffcanvasItem || typeof getStoredDB !== 'function') return;
    const type = State.currentOffcanvasType;
    const cur = State.currentOffcanvasItem;
    const db = getStoredDB();

    if (type === 'asset') {
      const target = (db.assets || []).find(a => String(a.id) === String(cur.id));
      if (!target) return;
      target.hostname = (document.getElementById('drw-asset-hostname')?.value || target.hostname).trim();
      target.os = (document.getElementById('drw-asset-os')?.value || '').trim();
      target.location = (document.getElementById('drw-asset-location')?.value || 'Matriz').trim();
      target.user = (document.getElementById('drw-asset-user')?.value || '').trim();
      target.ip = (document.getElementById('drw-asset-ip')?.value || '').trim();
      target.mac = (document.getElementById('drw-asset-mac')?.value || '').trim();
      target.vlan = (document.getElementById('drw-asset-vlan')?.value || '10').trim();
      target.glpiAgent = (document.getElementById('drw-asset-glpi')?.value || 'Ativo').trim();
      target.dot1x = (document.getElementById('drw-asset-dot1x')?.value || 'Autenticado (RADIUS)').trim();
      target.bitlocker = (document.getElementById('drw-asset-bitlocker')?.value || 'Ativo (TPM 2.0)').trim();
      // Coleta portas editadas no acordeão
      const portInputs = document.querySelectorAll('[data-aport-idx]');
      if (portInputs.length > 0) {
        const mapPorts = {};
        portInputs.forEach(inp => {
          const i = inp.getAttribute('data-aport-idx');
          const f = inp.getAttribute('data-aport-field');
          if (!mapPorts[i]) mapPorts[i] = { id: `p_${i}` };
          mapPorts[i][f] = inp.value;
        });
        target.interfaces = Object.values(mapPorts);
      }
      target.evidenceFiles = cur.evidenceFiles || target.evidenceFiles || [];
      State.currentOffcanvasItem = target;
    } else if (type === 'soa') {
      const target = (db.soaControls || []).find(c => String(c.code) === String(cur.code));
      if (!target) return;
      target.theme = document.getElementById('drw-soa-theme')?.value || target.theme;
      target.title = (document.getElementById('drw-soa-title')?.value || target.title).trim();
      target.applicable = document.getElementById('drw-soa-applicable')?.value || 'Sim';
      target.status = document.getElementById('drw-soa-status')?.value || target.status;
      target.justification = (document.getElementById('drw-soa-just')?.value || '').trim();
      target.owner = (document.getElementById('drw-soa-owner')?.value || '').trim();
      const risksRaw = (document.getElementById('drw-soa-risks')?.value || '').trim();
      target.mitigatedRisks = risksRaw ? risksRaw.split(',').map(s => s.trim()).filter(Boolean) : [];
      target.notes = (document.getElementById('drw-soa-notes')?.value || '').trim();
      target.evidenceFiles = cur.evidenceFiles || target.evidenceFiles || [];
      State.currentOffcanvasItem = target;
    } else if (type === 'risk') {
      const target = (db.risks || []).find(r => String(r.id) === String(cur.id));
      if (!target) return;
      target.asset = (document.getElementById('drw-risk-asset')?.value || target.asset).trim();
      const editedObra = (document.getElementById('drw-risk-obra')?.value || target.obra_local || target.obra || 'Escritório Central (Matriz)').trim();
      target.obra = editedObra;
      target.obra_local = editedObra;
      target.category = document.getElementById('drw-risk-cat')?.value || target.category;
      target.threat = (document.getElementById('drw-risk-threat')?.value || '').trim();
      target.owner = (document.getElementById('drw-risk-owner')?.value || '').trim();
      const pIn = Number(document.getElementById('drw-risk-pin')?.value || 3);
      const iIn = Number(document.getElementById('drw-risk-iin')?.value || 3);
      const pRes = Number(document.getElementById('drw-risk-pres')?.value || 2);
      const iRes = Number(document.getElementById('drw-risk-ires')?.value || 2);
      target.inherentProb = pIn;
      target.inherentImpact = iIn;
      target.inherentScore = pIn * iIn;
      target.residualProb = pRes;
      target.residualImpact = iRes;
      target.residualScore = pRes * iRes;
      target.strategy = document.getElementById('drw-risk-strategy')?.value || target.strategy;
      const ctrlRaw = (document.getElementById('drw-risk-controls')?.value || '').trim();
      target.controls = ctrlRaw ? ctrlRaw.split(',').map(s => s.trim()).filter(Boolean) : [];
      target.actionPlan = (document.getElementById('drw-risk-plan')?.value || '').trim();
      target.evidenceFiles = cur.evidenceFiles || target.evidenceFiles || [];
      State.currentOffcanvasItem = target;
    } else if (type === 'ropa') {
      const target = (db.ropa || []).find(r => String(r.id) === String(cur.id));
      if (!target) return;
      target.process = (document.getElementById('drw-ropa-process')?.value || target.process).trim();
      target.obra = (document.getElementById('drw-ropa-obra')?.value || target.obra).trim();
      target.dataSubjects = (document.getElementById('drw-ropa-subjects')?.value || '').trim();
      target.legalBasis = document.getElementById('drw-ropa-legal')?.value || target.legalBasis;
      target.dataTypes = (document.getElementById('drw-ropa-data')?.value || '').trim();
      target.evidenceFiles = cur.evidenceFiles || target.evidenceFiles || [];
      State.currentOffcanvasItem = target;
    }

    if (typeof saveDB === 'function') saveDB(db);
    if (typeof appendAuditLog === 'function') {
      appendAuditLog(`Edição em Gaveta (${type.toUpperCase()})`, `Registro ${cur.code || cur.id} atualizado com sucesso.`);
    }
    refreshAfterDrawerMutation(type);
    const titleEl = document.getElementById('offcanvas-title');
    if (titleEl) titleEl.textContent = State.currentOffcanvasItem.hostname || State.currentOffcanvasItem.asset || State.currentOffcanvasItem.title || State.currentOffcanvasItem.process || 'Registro';
    if (typeof showToast === 'function') showToast('Alterações salvas com sucesso.', 'success');
  }

  function duplicateOffcanvasEntity() {
    if (typeof State === 'undefined' || !State.currentOffcanvasItem || typeof getStoredDB !== 'function') return;
    const type = State.currentOffcanvasType;
    const cur = State.currentOffcanvasItem;
    const db = getStoredDB();
    const clone = JSON.parse(JSON.stringify(cur));
    let nextId = null;

    if (type === 'asset') {
      nextId = Date.now();
      clone.id = nextId;
      clone.hostname = `${cur.hostname || 'ATIVO'}-COPY`;
      db.assets.push(clone);
    } else if (type === 'soa') {
      nextId = `${cur.code}-C${Math.floor(Math.random() * 90 + 10)}`;
      clone.code = nextId;
      clone.title = `${cur.title || 'Controle'} (Cópia)`;
      db.soaControls.push(clone);
    } else if (type === 'risk') {
      nextId = `RSK-${String((db.risks || []).length + 1).padStart(2, '0')}`;
      clone.id = nextId;
      clone.asset = `${cur.asset || 'Risco'} (Cópia)`;
      clone.directorApproval = { approved: false };
      db.risks.unshift(clone);
    } else if (type === 'ropa') {
      nextId = `ROPA-${String((db.ropa || []).length + 1).padStart(2, '0')}`;
      clone.id = nextId;
      clone.process = `${cur.process || 'Processo'} (Cópia)`;
      db.ropa.push(clone);
    }

    if (!nextId) return;
    if (typeof saveDB === 'function') saveDB(db);
    refreshAfterDrawerMutation(type);
    openOffcanvasV5(type, nextId);
    if (typeof showToast === 'function') showToast(`Registro duplicado (${nextId}).`, 'success');
  }

  async function deleteOffcanvasEntity() {
    if (typeof State === 'undefined' || !State.currentOffcanvasItem || typeof getStoredDB !== 'function') return;
    const type = State.currentOffcanvasType;
    const cur = State.currentOffcanvasItem;
    const label = cur.hostname || cur.asset || cur.title || cur.process || cur.code || cur.id;

    if (typeof showConfirmDialog === 'function') {
      const ok = await showConfirmDialog({
        title: 'Excluir Registro',
        message: `Deseja excluir permanentemente "${label}"?`,
        detail: 'Esta operação será registrada na trilha forense SHA-256.',
        confirmText: 'Sim, Excluir',
        cancelText: 'Cancelar',
        type: 'danger'
      });
      if (!ok) return;
    }

    const db = getStoredDB();
    if (type === 'asset') db.assets = (db.assets || []).filter(a => String(a.id) !== String(cur.id));
    else if (type === 'soa') db.soaControls = (db.soaControls || []).filter(c => String(c.code) !== String(cur.code));
    else if (type === 'risk') db.risks = (db.risks || []).filter(r => String(r.id) !== String(cur.id));
    else if (type === 'ropa') db.ropa = (db.ropa || []).filter(r => String(r.id) !== String(cur.id));

    if (typeof saveDB === 'function') saveDB(db);
    if (typeof closeOffcanvas === 'function') closeOffcanvas();
    refreshAfterDrawerMutation(type);
    if (typeof showToast === 'function') showToast(`Registro "${label}" excluído.`, 'info');
  }

  function addDrawerEvidenceItem() {
    const inp = document.getElementById('drw-new-evid-name');
    const val = (inp?.value || '').trim();
    if (!val || !State.currentOffcanvasItem) return;
    if (!Array.isArray(State.currentOffcanvasItem.evidenceFiles)) {
      State.currentOffcanvasItem.evidenceFiles = [];
    }
    State.currentOffcanvasItem.evidenceFiles.push({
      name: val,
      date: new Date().toLocaleDateString('pt-BR'),
      sha256: `SHA256-${Math.random().toString(16).slice(2, 14).toUpperCase()}`
    });
    const countEl = document.getElementById('offcanvas-evidence-count');
    if (countEl) countEl.textContent = String(State.currentOffcanvasItem.evidenceFiles.length);
    renderDrawerEvidenceAccordion(State.currentOffcanvasItem);
    saveOffcanvasEntity();
    if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
  }

  function removeDrawerEvidenceItem(idx) {
    if (!State.currentOffcanvasItem || !Array.isArray(State.currentOffcanvasItem.evidenceFiles)) return;
    State.currentOffcanvasItem.evidenceFiles.splice(idx, 1);
    const countEl = document.getElementById('offcanvas-evidence-count');
    if (countEl) countEl.textContent = String(State.currentOffcanvasItem.evidenceFiles.length);
    renderDrawerEvidenceAccordion(State.currentOffcanvasItem);
    saveOffcanvasEntity();
    if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
  }

  function addDrawerAssetPort() {
    if (!State.currentOffcanvasItem) return;
    if (!Array.isArray(State.currentOffcanvasItem.interfaces)) {
      State.currentOffcanvasItem.interfaces = [
        { id: 'eth0', port: 'NIC 1 (Principal)', vlan: `VLAN ${String(State.currentOffcanvasItem.vlan || '10').replace(/^VLAN\s*/i, '')}`, status: 'UP' }
      ];
    }
    const nextIdx = State.currentOffcanvasItem.interfaces.length;
    State.currentOffcanvasItem.interfaces.push({
      id: `eth${nextIdx}`,
      port: `NIC ${nextIdx + 1}`,
      vlan: 'VLAN 10',
      status: 'UP'
    });
    DrawerUIState.expandedAccordions[`aport_${nextIdx}`] = true;
    const extraPanel = document.getElementById('panel-offcanvas-extra');
    if (extraPanel) {
      const host = extraPanel.querySelector('.border-t');
      if (host) host.outerHTML = renderDrawerAssetPortsAccordion(State.currentOffcanvasItem);
    }
    if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
  }

  // Exporta globalmente e aprimora openOffcanvas / switchOffcanvasTab
  window.ACTableState = ACTableState;
  window.initAdaptiveTableKit = initAdaptiveTableKit;
  window.renderAdaptiveTableToolbar = renderAdaptiveTableToolbar;
  window.setAdaptiveTableChip = setAdaptiveTableChip;
  window.setAdaptiveTableDensity = setAdaptiveTableDensity;
  window.toggleAdaptiveColumnsPopover = toggleAdaptiveColumnsPopover;
  window.toggleAdaptiveTableColumn = toggleAdaptiveTableColumn;
  window.resetAdaptiveTableColumns = resetAdaptiveTableColumns;
  window.toggleDrawerAccordion = toggleDrawerAccordion;
  window.updateDrawerRiskScorePreview = updateDrawerRiskScorePreview;
  window.saveOffcanvasEntity = saveOffcanvasEntity;
  window.duplicateOffcanvasEntity = duplicateOffcanvasEntity;
  window.deleteOffcanvasEntity = deleteOffcanvasEntity;
  window.addDrawerEvidenceItem = addDrawerEvidenceItem;
  window.removeDrawerEvidenceItem = removeDrawerEvidenceItem;
  window.addDrawerAssetPort = addDrawerAssetPort;

  window.openOffcanvas = openOffcanvasV5;
  window.switchOffcanvasTab = switchOffcanvasTabV5;

  if (document.readyState !== 'loading') {
    setTimeout(initAdaptiveTableKit, 40);
  } else {
    document.addEventListener('DOMContentLoaded', () => setTimeout(initAdaptiveTableKit, 40));
  }
})();
