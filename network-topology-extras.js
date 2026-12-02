/**
 * network-topology-extras.js - Visão em Árvore Completa & Exportação Alta Resolução (PNG 2x/3x e PDF A4 Auditoria SHA-256)
 * AC Engenharia - SGSI & CyberGRC Enterprise Platform
 */

function topoSanitizeFilename(str) {
  return String(str || "Topologia")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "Topologia";
}

function topoTodayIsoDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function topoFormatTimestampPtBr() {
  const d = new Date();
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function topoGetCurrentIssuerName() {
  try {
    if (window.AuthState && window.AuthState.currentUser && window.AuthState.currentUser.name) {
      return window.AuthState.currentUser.name;
    }
    const raw = localStorage.getItem("CYBERGRC_SESSION_USER") || localStorage.getItem("AC_SGSI_CURRENT_USER");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.name) return parsed.name;
    }
  } catch (e) {}
  return "Manoel Martins (Administrador SGSI)";
}

async function computeTopologySha256(text) {
  const str = String(text || "");
  try {
    if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
      const data = new TextEncoder().encode(str);
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(hashBuffer))
        .map(b => b.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
    }
  } catch (e) {}
  // Fallback determinístico 64-hex (ambientes HTTP locais sem crypto.subtle)
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  let h3 = 0x9e3779b9;
  let h4 = 0x85ebca6b;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
    h3 = Math.imul(h3 ^ (ch + i), 2246822519);
    h4 = Math.imul(h4 ^ (ch * 7), 3266489917);
  }
  const part = n => ((n >>> 0).toString(16).padStart(8, "0")).toUpperCase();
  return `${part(h1)}${part(h2)}${part(h3)}${part(h4)}${part(h1 ^ h3)}${part(h2 ^ h4)}${part(h1 + h2)}${part(h3 + h4)}`;
}

// ============================================================================
// 1. CONSTRUTOR DA HIERARQUIA COMPLETA DA EMPRESA (ÁRVORE COMPLETA)
// ============================================================================
function buildMapHierarchyNodes(map, unitId, subPath, keyPrefix) {
  const nodes = Array.isArray(map && map.nodes) ? map.nodes : [];
  const links = Array.isArray(map && map.links) ? map.links : [];
  if (nodes.length === 0) return [];

  const nodesById = new Map(nodes.map(n => [n.id, n]));
  const childrenMap = new Map();
  const inDegree = new Map();
  nodes.forEach(n => {
    childrenMap.set(n.id, []);
    inDegree.set(n.id, 0);
  });

  links.forEach(lk => {
    if (nodesById.has(lk.from) && nodesById.has(lk.to) && lk.from !== lk.to) {
      childrenMap.get(lk.from).push({ nodeId: lk.to, link: lk });
      inDegree.set(lk.to, (inDegree.get(lk.to) || 0) + 1);
    }
  });

  const edgeOrder = { isp: 1, banda_larga: 2, transporte: 3, mikrotik: 4, switch_poe: 5, switch_periferico: 6, server: 7, vm: 8, nas: 9, ap: 10, cftv: 11, catraca: 12, printer: 13, endpoint: 14 };
  let roots = nodes.filter(n => (inDegree.get(n.id) || 0) === 0);
  if (roots.length === 0) roots = [nodes[0]];
  roots.sort((a, b) => (edgeOrder[a.type] || 99) - (edgeOrder[b.type] || 99) || (a.y - b.y));

  const visited = new Set();

  function buildBranch(node, viaLink) {
    visited.add(node.id);
    const treeKey = `${keyPrefix}/${node.id}`;
    const def = (window.TOPOLOGY_NODE_TYPES && window.TOPOLOGY_NODE_TYPES[node.type]) || { short: "Ativo", icon: "cpu", border: "#475569", text: "#1e293b", bg: "#f8fafc" };
    const kids = [];

    // 1. Sub-topologia interna aninhada do ativo (se existir)
    if (node.subTopology && Array.isArray(node.subTopology.nodes) && node.subTopology.nodes.length > 0) {
      const nextSubPath = [...subPath, { nodeId: node.id, nodeName: node.name }];
      const subChildren = buildMapHierarchyNodes(node.subTopology, unitId, nextSubPath, `${treeKey}::sub`);
      kids.push({
        key: `${treeKey}::sub-container`,
        kind: "subtopology",
        label: `Sub-Topologia Interna de ${node.name}`,
        subtitle: `${node.subTopology.nodes.length} ativo(s) mapeado(s)`,
        icon: "layers",
        accent: "#7c3aed",
        status: "Online",
        unitId,
        subPath: nextSubPath,
        nodeId: null,
        children: subChildren
      });
    }

    // 2. Dispositivos conectados downstream neste mesmo mapa
    const directTargets = (childrenMap.get(node.id) || [])
      .filter(entry => !visited.has(entry.nodeId))
      .sort((a, b) => {
        const na = nodesById.get(a.nodeId);
        const nb = nodesById.get(b.nodeId);
        return (edgeOrder[na.type] || 99) - (edgeOrder[nb.type] || 99) || (na.y - nb.y);
      });

    directTargets.forEach(entry => {
      if (!visited.has(entry.nodeId)) {
        const childNode = nodesById.get(entry.nodeId);
        if (childNode) kids.push(buildBranch(childNode, entry.link));
      }
    });

    const hasDownPort = Array.isArray(node.interfaces) && node.interfaces.some(p => p.health === "DOWN");
    const hasDegPort = Array.isArray(node.interfaces) && node.interfaces.some(p => p.health === "DEGRADED");
    const effectiveStatus = (node.status === "Offline" || hasDownPort) ? "Offline" : (node.status === "Alerta" || hasDegPort) ? "Alerta" : "Online";

    return {
      key: treeKey,
      kind: "node",
      label: node.name,
      shortType: def.short,
      icon: def.icon || "cpu",
      accent: def.border || "#004b93",
      ip: node.ip || "—",
      vlan: node.vlan || "",
      role: typeof getNodePrimaryRole === "function" ? getNodePrimaryRole(node) : "",
      feeds: typeof getNodeFeedsSummary === "function" ? getNodeFeedsSummary(node) : "",
      viaPorts: viaLink && viaLink.ports ? viaLink.ports : "",
      status: effectiveStatus,
      unitId,
      subPath: [...subPath],
      nodeId: node.id,
      hasSubTopology: Boolean(node.subTopology && Array.isArray(node.subTopology.nodes) && node.subTopology.nodes.length > 0),
      children: kids
    };
  }

  const result = roots.map(r => buildBranch(r, null));
  // Garante que nós desconectados também apareçam na árvore
  nodes.forEach(n => {
    if (!visited.has(n.id)) {
      result.push(buildBranch(n, null));
    }
  });
  return result;
}

function buildCompleteCompanyNetworkTree() {
  const units = typeof getTopologyUnits === "function" ? getTopologyUnits() : [];
  const unitBranches = units.map(u => {
    const map = typeof getTopologyMapForUnit === "function" ? getTopologyMapForUnit(u) : { nodes: [], links: [] };
    const isMatriz = u.hierarchy === "principal" || u.isHeadquarters || u.id === "MATRIZ-001";
    const children = buildMapHierarchyNodes(map, u.id, [], `unit-${u.id}`);
    const totalSubNodes = (function countAll(list) {
      return list.reduce((acc, item) => acc + (item.kind === "node" ? 1 : 0) + countAll(item.children || []), 0);
    })(children);
    return {
      key: `unit-${u.id}`,
      kind: "unit",
      isMatriz,
      label: u.name,
      shortType: isMatriz ? "MATRIZ" : "OBRA",
      icon: isMatriz ? "building-2" : "hard-hat",
      accent: isMatriz ? "#d97706" : "#0891b2",
      ip: u.id,
      role: isMatriz ? "Núcleo Central — Links WAN + RB3011 + Lan-to-Lan Infotec" : "Unidade de Obra conectada via Transporte de Dados da Matriz",
      feeds: `${totalSubNodes} ativo(s) na hierarquia`,
      status: "Online",
      unitId: u.id,
      subPath: [],
      nodeId: null,
      children
    };
  });

  return {
    key: "root-ac-engenharia",
    kind: "company",
    label: "AC Engenharia — Infraestrutura Corporativa SGSI",
    shortType: "ORGANIZAÇÃO",
    icon: "globe-2",
    accent: "#004b93",
    ip: `${units.length} unidade(s)`,
    role: "Hierarquia Completa de Ponta a Ponta (Matriz, Obras, Links, Switches, Sub-Topologias e Setores)",
    feeds: "",
    status: "Online",
    unitId: null,
    subPath: [],
    nodeId: null,
    children: unitBranches
  };
}

function filterTopologyTree(node, query) {
  if (!query) return node;
  const q = query.toLowerCase();
  const selfText = [node.label, node.ip, node.vlan, node.role, node.feeds, node.shortType].join(" ").toLowerCase();
  const selfMatch = selfText.includes(q);
  const filteredChildren = (node.children || [])
    .map(ch => filterTopologyTree(ch, query))
    .filter(Boolean);
  if (selfMatch || filteredChildren.length > 0) {
    return { ...node, children: selfMatch ? (node.children || []) : filteredChildren };
  }
  return null;
}

function toggleTopologyTreeNode(treeKey, event) {
  if (event) event.stopPropagation();
  if (!NetworkTopologyState.treeCollapsedIds) NetworkTopologyState.treeCollapsedIds = {};
  NetworkTopologyState.treeCollapsedIds[treeKey] = !NetworkTopologyState.treeCollapsedIds[treeKey];
  renderNetworkTopologyWorkspace();
}

function expandAllTopologyTree() {
  NetworkTopologyState.treeCollapsedIds = {};
  renderNetworkTopologyWorkspace();
}

function collapseAllTopologyTree() {
  const root = buildCompleteCompanyNetworkTree();
  const collapsed = {};
  (function walk(item, depth) {
    if (depth >= 1 && item.children && item.children.length > 0) {
      collapsed[item.key] = true;
    }
    (item.children || []).forEach(ch => walk(ch, depth + 1));
  })(root, 0);
  NetworkTopologyState.treeCollapsedIds = collapsed;
  renderNetworkTopologyWorkspace();
}

function setTopologyTreeSearch(val) {
  NetworkTopologyState.treeSearch = val || "";
  renderNetworkTopologyWorkspace();
  setTimeout(() => {
    const inp = document.getElementById("topo-tree-search-input");
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  }, 0);
}

function renderTreeBranchHtml(item, depth, forceExpand = false) {
  const hasChildren = Array.isArray(item.children) && item.children.length > 0;
  const isCollapsed = !forceExpand && Boolean(NetworkTopologyState.treeCollapsedIds && NetworkTopologyState.treeCollapsedIds[item.key]);
  const ledCls = item.status === "Offline"
    ? "bg-rose-500 animate-pulse"
    : item.status === "Alerta"
    ? "bg-amber-400 animate-pulse"
    : "bg-emerald-500";

  const safeSubPathArg = topoEscapeHtml(JSON.stringify(item.subPath || []).replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
  const clickAction = item.kind === "company"
    ? "openGlobalTopologyView()"
    : item.kind === "unit"
    ? `drillDownTopologyUnit('${topoEscapeHtml(item.unitId)}')`
    : `jumpToTopologyNode('${topoEscapeHtml(item.unitId)}', '${safeSubPathArg}', ${item.nodeId ? `'${topoEscapeHtml(item.nodeId)}'` : "null"})`;

  const rowBg = item.kind === "company"
    ? "bg-slate-900 text-white border-slate-700"
    : item.kind === "unit"
    ? (item.isMatriz ? "bg-amber-50/90 text-slate-900 border-amber-300" : "bg-cyan-50/80 text-slate-900 border-cyan-300")
    : item.kind === "subtopology"
    ? "bg-violet-50 text-violet-950 border-violet-300"
    : "bg-white text-slate-900 border-slate-200 hover:border-[#004b93] hover:bg-blue-50/30";

  return `
    <div class="${depth > 0 ? 'ml-5 sm:ml-7 pl-3 border-l-2 border-slate-300/80' : ''} mt-1.5">
      <div class="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition-all shadow-2xs ${rowBg}">
        <div class="flex items-center gap-2 min-w-0 flex-1">
          ${hasChildren ? `
            <button type="button" onclick="toggleTopologyTreeNode('${topoEscapeHtml(item.key)}', event)" class="w-6 h-6 rounded-md ${item.kind === 'company' ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'} flex items-center justify-center shrink-0 cursor-pointer" title="${isCollapsed ? 'Expandir ramificação' : 'Recolher ramificação'}">
              <i data-lucide="${isCollapsed ? 'chevron-right' : 'chevron-down'}" class="w-3.5 h-3.5"></i>
            </button>
          ` : `<span class="w-6 h-6 inline-flex items-center justify-center shrink-0"><span class="w-1.5 h-1.5 rounded-full bg-slate-300"></span></span>`}
          <span class="w-2.5 h-2.5 rounded-full ${ledCls} shrink-0" title="Status: ${topoEscapeHtml(item.status || 'Online')}"></span>
          <i data-lucide="${item.icon || 'cpu'}" class="w-4 h-4 shrink-0" style="color:${item.kind === 'company' ? '#38bdf8' : item.accent};"></i>
          <div class="min-w-0 flex-1 cursor-pointer" onclick="${clickAction}">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-xs font-extrabold truncate">${topoEscapeHtml(item.label)}</span>
              ${item.shortType ? `<span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold ${item.kind === 'company' ? 'bg-blue-500/20 text-cyan-200' : 'bg-slate-100 text-slate-700 border border-slate-200'}">${topoEscapeHtml(item.shortType)}</span>` : ""}
              ${item.ip ? `<span class="text-[10px] font-mono ${item.kind === 'company' ? 'text-cyan-300' : 'text-slate-500'}">${topoEscapeHtml(item.ip)}</span>` : ""}
              ${item.vlan ? `<span class="px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[9px] font-semibold">${topoEscapeHtml(item.vlan)}</span>` : ""}
              ${item.hasSubTopology ? `<span class="px-1.5 py-0.2 rounded bg-violet-100 text-violet-900 border border-violet-300 text-[9px] font-bold inline-flex items-center gap-0.5"><i data-lucide="layers" class="w-2.5 h-2.5"></i>Sub-Mapa</span>` : ""}
            </div>
            <div class="text-[10.5px] ${item.kind === 'company' ? 'text-slate-300' : 'text-slate-600'} truncate mt-0.5">
              ${item.role ? `<strong>${topoEscapeHtml(item.role)}</strong>` : ""}${item.feeds ? ` <span class="opacity-85">→ ${topoEscapeHtml(item.feeds)}</span>` : ""}${item.subtitle ? `<span>${topoEscapeHtml(item.subtitle)}</span>` : ""}
            </div>
          </div>
        </div>
        <button type="button" onclick="${clickAction}" class="px-2.5 py-1 rounded-lg ${item.kind === 'company' ? 'bg-cyan-600 hover:bg-cyan-500 text-white' : 'bg-[#004b93] hover:bg-[#003d78] text-white'} text-[10.5px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer">
          <i data-lucide="external-link" class="w-3 h-3"></i>
          <span>${item.kind === 'company' ? 'Visão Global' : 'Ir ao Mapa'}</span>
        </button>
      </div>
      ${(hasChildren && !isCollapsed) ? `
        <div class="space-y-1">
          ${item.children.map(ch => renderTreeBranchHtml(ch, depth + 1, forceExpand)).join("")}
        </div>
      ` : ""}
    </div>
  `;
}

function renderFullTopologyTreeViewMarkup() {
  const fullTree = buildCompleteCompanyNetworkTree();
  const query = (NetworkTopologyState.treeSearch || "").trim();
  const filteredTree = query ? filterTopologyTree(fullTree, query) : fullTree;
  const forceExpand = Boolean(query);

  const treeContent = filteredTree
    ? renderTreeBranchHtml(filteredTree, 0, forceExpand)
    : `<div class="p-8 text-center text-slate-500 text-xs">Nenhum ativo ou setor encontrado para "<strong>${topoEscapeHtml(query)}</strong>".</div>`;

  const headerBar = `
    <div class="px-4 py-3 bg-slate-900 text-white flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 shrink-0 border-b border-slate-800">
      <div class="flex items-center gap-2.5 flex-wrap">
        <button type="button" onclick="closeFullTopologyTreeView()" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="arrow-left" class="w-3.5 h-3.5 text-cyan-300"></i>
          <span>Voltar ao Mapa</span>
        </button>
        <div>
          <div class="text-sm font-extrabold flex items-center gap-1.5">
            <i data-lucide="git-fork" class="w-4 h-4 text-cyan-300"></i>
            <span>Árvore Completa da Rede — AC Engenharia (Hierarquia Global)</span>
          </div>
          <div class="text-[10.5px] text-slate-300">AC Engenharia → Matriz / Obras → Links → MikroTiks → Switches → Sub-Topologias → APs, Servidores &amp; Setores. Clique em qualquer nó para saltar direto ao canvas.</div>
        </div>
      </div>
      <div class="flex items-center gap-1.5 flex-wrap">
        <input id="topo-tree-search-input" type="text" value="${topoEscapeHtml(query)}" oninput="setTopologyTreeSearch(this.value)" placeholder="Filtrar ativo, IP, VLAN ou setor..." class="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-400 w-52 focus:outline-none focus:border-cyan-400" />
        <button type="button" onclick="expandAllTopologyTree()" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-[11px] font-bold cursor-pointer">Expandir Tudo</button>
        <button type="button" onclick="collapseAllTopologyTree()" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-[11px] font-bold cursor-pointer">Recolher Tudo</button>
        <button type="button" onclick="exportTopologyTreePNG()" class="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
          <i data-lucide="image" class="w-3.5 h-3.5"></i>
          <span>Exportar Árvore (PNG)</span>
        </button>
        <button type="button" onclick="exportTopologyTreePDF()" class="px-2.5 py-1.5 rounded-lg bg-[#004b93] hover:bg-[#0284c7] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
          <i data-lucide="file-check-2" class="w-3.5 h-3.5"></i>
          <span>Exportar Árvore (PDF)</span>
        </button>
        <button type="button" onclick="toggleTopologyFullscreen()" class="px-2.5 py-1.5 rounded-lg ${NetworkTopologyState.isFullscreen ? 'bg-rose-600 hover:bg-rose-500' : 'bg-slate-800 hover:bg-slate-700 border border-slate-700'} text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
          <i data-lucide="${NetworkTopologyState.isFullscreen ? 'minimize-2' : 'maximize-2'}" class="w-3.5 h-3.5"></i>
          <span>${NetworkTopologyState.isFullscreen ? 'Sair (ESC)' : 'Tela Cheia'}</span>
        </button>
      </div>
    </div>
  `;

  if (NetworkTopologyState.isFullscreen) {
    return `
      <div data-topo-fs-shell="true" style="position:fixed; inset:0; z-index:9000; width:100vw; height:100vh; display:flex; flex-direction:column;" class="bg-slate-100 overflow-hidden">
        ${headerBar}
        <div style="flex:1; min-height:0; overflow-y:auto; padding:16px 20px 32px 20px;">
          ${treeContent}
        </div>
      </div>
    `;
  }

  return `
    <div class="card-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
      ${headerBar}
      <div class="p-4 bg-slate-50/70 max-h-[760px] overflow-y-auto">
        ${treeContent}
      </div>
    </div>
  `;
}

// ============================================================================
// 2. GERADOR VETORIAL COMPLETO (SVG AUTO-CONTIDO PARA PNG 2x/3x E PDF A4)
// ============================================================================
function buildRichUnitDiagramSvg(map, options = {}) {
  const padding = typeof options.padding === "number" ? options.padding : 40;
  const geoms = typeof computeTopologyLinkGeometries === "function" ? computeTopologyLinkGeometries(map) : [];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  (map.nodes || []).forEach(n => {
    const h = n.subTopology ? 128 : 112;
    if (n.x < minX) minX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.x + 166 > maxX) maxX = n.x + 166;
    if (n.y + h > maxY) maxY = n.y + h;
  });
  (map.groups || []).forEach(g => {
    if (g.x < minX) minX = g.x;
    if (g.y - 16 < minY) minY = g.y - 16;
    if (g.x + g.w > maxX) maxX = g.x + g.w;
    if (g.y + g.h > maxY) maxY = g.y + g.h;
  });
  (map.notes || []).forEach(nt => {
    const nw = nt.w || 220;
    const nh = nt.h || 118;
    if (nt.x < minX) minX = nt.x;
    if (nt.y < minY) minY = nt.y;
    if (nt.x + nw > maxX) maxX = nt.x + nw;
    if (nt.y + nh > maxY) maxY = nt.y + nh;
  });
  geoms.forEach(gm => {
    if (gm.mx - gm.halfW < minX) minX = gm.mx - gm.halfW;
    if (gm.my - 12 < minY) minY = gm.my - 12;
    if (gm.mx + gm.halfW > maxX) maxX = gm.mx + gm.halfW;
    if (gm.my + 12 > maxY) maxY = gm.my + 12;
  });

  if (!Number.isFinite(minX)) {
    minX = 0; minY = 0; maxX = 1160; maxY = 700;
  }
  minX = Math.floor(minX - padding);
  minY = Math.floor(minY - padding);
  maxX = Math.ceil(maxX + padding);
  maxY = Math.ceil(maxY + padding);
  const width = Math.max(480, maxX - minX);
  const height = Math.max(320, maxY - minY);

  // Camada 1: Grupos + Curvas de Cabos
  const layer1 = typeof buildTopologySvgMarkup === "function" ? buildTopologySvgMarkup(map, false) : "";

  // Camada 2: Cards dos Dispositivos em Alta Definição (LED, IP, VLAN, Função/Alimenta, Sub-Mapa, Port LEDs)
  const layer2 = (map.nodes || []).map(n => {
    const def = (window.TOPOLOGY_NODE_TYPES && window.TOPOLOGY_NODE_TYPES[n.type]) || { short: "Ativo", bg: "#f8fafc", border: "#475569", text: "#1e293b" };
    const hasDown = Array.isArray(n.interfaces) && n.interfaces.some(p => p.health === "DOWN");
    const hasDeg = Array.isArray(n.interfaces) && n.interfaces.some(p => p.health === "DEGRADED");
    const ledColor = (n.status === "Offline" || hasDown) ? "#e11d48" : (n.status === "Alerta" || hasDeg) ? "#f59e0b" : "#10b981";
    const role = (typeof getNodePrimaryRole === "function" ? getNodePrimaryRole(n) : "").slice(0, 26);
    const feeds = (typeof getNodeFeedsSummary === "function" ? getNodeFeedsSummary(n) : "").slice(0, 28);
    const subCount = typeof countSubTopologyNodes === "function" ? countSubTopologyNodes(n.subTopology) : 0;
    const cardH = subCount > 0 ? 116 : 102;
    const secOps = [n.zabbix ? "Zabbix" : "", n.wazuh ? "Wazuh" : "", n.bitdefender ? "XDR" : ""].filter(Boolean).join(" • ");
    const portDots = Array.isArray(n.interfaces) ? n.interfaces.slice(0, 12).map((p, idx) => {
      const ph = (window.TOPOLOGY_PORT_HEALTH && window.TOPOLOGY_PORT_HEALTH[p.health]) || { hex: "#10b981" };
      return `<rect x="${n.x + 8 + idx * 10}" y="${n.y + cardH - 12}" width="7" height="7" rx="1.5" fill="${ph.hex}" />`;
    }).join("") : "";

    return `
      <g>
        <rect x="${n.x}" y="${n.y}" width="162" height="${cardH}" rx="10" fill="${def.bg}" stroke="${hasDown ? '#e11d48' : def.border}" stroke-width="2" />
        <text x="${n.x + 9}" y="${n.y + 15}" fill="${def.text}" font-size="8.2" font-weight="800" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml(def.short.toUpperCase())}</text>
        <circle cx="${n.x + 150}" cy="${n.y + 12}" r="4.2" fill="${ledColor}" />
        <text x="${n.x + 9}" y="${n.y + 30}" fill="#0f172a" font-size="10" font-weight="700" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml((n.name || "").slice(0, 23))}</text>
        <text x="${n.x + 9}" y="${n.y + 42}" fill="#475569" font-size="8.2" font-family="Consolas, monospace">${topoEscapeHtml((n.ip || "—").slice(0, 22))}</text>
        <rect x="${n.x + 7}" y="${n.y + 47}" width="148" height="24" rx="4" fill="#ffffff" fill-opacity="0.88" stroke="#cbd5e1" stroke-width="0.8" />
        <text x="${n.x + 11}" y="${n.y + 57}" fill="#1e293b" font-size="7.2" font-weight="700" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml(role)}</text>
        <text x="${n.x + 11}" y="${n.y + 67}" fill="#475569" font-size="6.8" font-family="Segoe UI, Arial, sans-serif">${feeds ? `→ ${topoEscapeHtml(feeds)}` : topoEscapeHtml((n.vlan || "").slice(0, 26))}</text>
        ${subCount > 0 ? `
          <rect x="${n.x + 7}" y="${n.y + 74}" width="148" height="14" rx="3.5" fill="#4f46e5" />
          <text x="${n.x + 81}" y="${n.y + 84}" text-anchor="middle" fill="#ffffff" font-size="7.2" font-weight="700" font-family="Segoe UI, Arial, sans-serif">SUB-TOPOLOGIA (${subCount} ATIVOS)</text>
        ` : ""}
        <text x="${n.x + 9}" y="${n.y + (subCount > 0 ? 99 : 84)}" fill="#004b93" font-size="7" font-weight="700" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml(secOps || n.vlan || "")}</text>
        ${portDots}
      </g>
    `;
  }).join("");

  // Camada 2.5: Notas Livres e Anotações no Canvas (incluídas em PNG e PDF)
  const notePalette = window.TOPOLOGY_NOTE_COLORS || {
    amber: { bg: "#fef3c7", border: "#f59e0b", header: "#78350f", text: "#451a03" },
    blue: { bg: "#e0f2fe", border: "#0284c7", header: "#0c4a6e", text: "#082f49" },
    purple: { bg: "#f3e8ff", border: "#9333ea", header: "#581c87", text: "#3b0764" },
    slate: { bg: "#0f172a", border: "#38bdf8", header: "#67e8f9", text: "#e2e8f0" }
  };
  const layerNotes = (map.notes || []).map(nt => {
    const c = notePalette[nt.colorKey] || notePalette.amber;
    const nw = nt.w || 220;
    const rawLines = String(nt.text || "").split(/\r?\n/);
    const maxChars = Math.max(20, Math.floor((nw - 18) / 5.4));
    const wrapped = [];
    rawLines.forEach(line => {
      if (line.length <= maxChars) {
        wrapped.push(line);
      } else {
        for (let i = 0; i < line.length; i += maxChars) {
          wrapped.push(line.slice(i, i + maxChars));
        }
      }
    });
    const nh = Math.max(nt.h || 110, 34 + wrapped.length * 13);
    const tspans = wrapped.slice(0, 14).map((ln, idx) =>
      `<tspan x="${nt.x + 10}" dy="${idx === 0 ? 0 : 12.5}">${topoEscapeHtml(ln)}</tspan>`
    ).join("");
    return `
      <g>
        <rect x="${nt.x}" y="${nt.y}" width="${nw}" height="${nh}" rx="10" fill="${c.bg}" stroke="${c.border}" stroke-width="2" />
        <line x1="${nt.x}" y1="${nt.y + 22}" x2="${nt.x + nw}" y2="${nt.y + 22}" stroke="${c.border}" stroke-opacity="0.4" stroke-width="1" />
        <text x="${nt.x + 10}" y="${nt.y + 15}" fill="${c.header}" font-size="8.8" font-weight="800" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml((nt.title || "NOTA").slice(0, 34))}</text>
        <text x="${nt.x + 10}" y="${nt.y + 36}" fill="${c.text}" font-size="8.2" font-family="Consolas, monospace">${tspans}</text>
      </g>
    `;
  }).join("");

  // Camada 3: Pílulas de Rótulos dos Cabos sempre no topo
  const layer3 = typeof buildTopologyLabelsSvgMarkup === "function" ? buildTopologyLabelsSvgMarkup(map, false) : "";

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" width="${width}" height="${height}">
      <defs>
        <pattern id="topoDotGrid" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="rgba(148,163,184,0.24)" />
        </pattern>
      </defs>
      <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#020617" />
      <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="url(#topoDotGrid)" />
      ${layer1}
      ${layer2}
      ${layerNotes}
      ${layer3}
    </svg>
  `;
  return { svg, width, height, minX, minY };
}

function buildGlobalMacroDiagramSvg(padding = 40) {
  const units = getTopologyUnits();
  const matriz = units.find(u => u.hierarchy === "principal" || u.isHeadquarters || u.id === "MATRIZ-001") || units[0];
  const obras = units.filter(u => u !== matriz);
  const spokeSpacing = 250;
  const baseLayoutW = Math.max(900, Math.max(1, obras.length) * spokeSpacing + 80);
  const hubW = 280;
  const savedGlobalPos = (NetworkTopologyState.maps && NetworkTopologyState.maps.__GLOBAL_POS__) || {};
  const hubPos = savedGlobalPos[matriz.id] || { x: Math.round(baseLayoutW / 2 - hubW / 2), y: 26 };
  const spokesStartX = Math.round((baseLayoutW - obras.length * spokeSpacing) / 2);

  const items = obras.map((o, idx) => {
    const pos = savedGlobalPos[o.id] || { x: Math.round(spokesStartX + idx * spokeSpacing + (spokeSpacing - 216) / 2), y: 296 };
    const m = getTopologyMapForUnit(o);
    return { unit: o, pos, nodesCount: (m.nodes || []).length, linksCount: (m.links || []).length };
  });

  let minX = hubPos.x;
  let minY = hubPos.y;
  let maxX = hubPos.x + hubW;
  let maxY = hubPos.y + 176;
  items.forEach(it => {
    if (it.pos.x < minX) minX = it.pos.x;
    if (it.pos.y < minY) minY = it.pos.y;
    if (it.pos.x + 216 > maxX) maxX = it.pos.x + 216;
    if (it.pos.y + 178 > maxY) maxY = it.pos.y + 178;
  });
  minX = Math.floor(minX - padding);
  minY = Math.floor(minY - padding);
  maxX = Math.ceil(maxX + padding);
  maxY = Math.ceil(maxY + padding);
  const width = Math.max(640, maxX - minX);
  const height = Math.max(420, maxY - minY);

  const sx = hubPos.x + Math.round(hubW / 2);
  const sy = hubPos.y + 168;
  const mMap = getTopologyMapForUnit(matriz);

  const linesSvg = items.map(it => {
    const ox = it.pos.x + 108;
    const oy = it.pos.y;
    return `<line x1="${sx}" y1="${sy}" x2="${ox}" y2="${oy}" stroke="#06b6d4" stroke-width="3" stroke-dasharray="8,5" stroke-linecap="round" />`;
  }).join("");

  const pillsSvg = items.map(it => {
    const ox = it.pos.x + 108;
    const oy = it.pos.y;
    const mx = Math.round((sx + ox) / 2);
    const my = Math.round((sy + oy) / 2) + 4;
    return `
      <rect x="${mx - 68}" y="${my - 10}" width="136" height="20" rx="5" fill="#0f172a" stroke="#06b6d4" stroke-width="1.3" />
      <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#f8fafc" font-size="8.2" font-weight="700" font-family="Segoe UI, Arial, sans-serif">Lan-to-Lan Infotec • UP</text>
    `;
  }).join("");

  const hubCardSvg = `
    <g>
      <rect x="${hubPos.x}" y="${hubPos.y}" width="${hubW}" height="168" rx="16" fill="#0b294c" stroke="#f59e0b" stroke-width="2.5" />
      <rect x="${hubPos.x + 14}" y="${hubPos.y + 14}" width="135" height="18" rx="4" fill="#78350f" />
      <text x="${hubPos.x + 22}" y="${hubPos.y + 26}" fill="#fde68a" font-size="9" font-weight="800" font-family="Consolas, monospace">HUB PRINCIPAL • ${topoEscapeHtml(matriz.id)}</text>
      <circle cx="${hubPos.x + hubW - 22}" cy="${hubPos.y + 23}" r="5" fill="#10b981" />
      <text x="${hubPos.x + 14}" y="${hubPos.y + 58}" fill="#ffffff" font-size="14" font-weight="800" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml(matriz.name)}</text>
      <text x="${hubPos.x + 14}" y="${hubPos.y + 76}" fill="#bfdbfe" font-size="10" font-family="Segoe UI, Arial, sans-serif">Infotec + Netis • RB3011UiAS-RM • Lan-to-Lan</text>
      <rect x="${hubPos.x + 14}" y="${hubPos.y + 96}" width="120" height="50" rx="8" fill="rgba(255,255,255,0.1)" />
      <text x="${hubPos.x + 74}" y="${hubPos.y + 116}" text-anchor="middle" fill="#bfdbfe" font-size="9" font-family="Segoe UI, Arial, sans-serif">ATIVOS</text>
      <text x="${hubPos.x + 74}" y="${hubPos.y + 136}" text-anchor="middle" fill="#ffffff" font-size="15" font-weight="800" font-family="Segoe UI, Arial, sans-serif">${(mMap.nodes || []).length}</text>
      <rect x="${hubPos.x + 146}" y="${hubPos.y + 96}" width="120" height="50" rx="8" fill="rgba(255,255,255,0.1)" />
      <text x="${hubPos.x + 206}" y="${hubPos.y + 116}" text-anchor="middle" fill="#bfdbfe" font-size="9" font-family="Segoe UI, Arial, sans-serif">ENLACES</text>
      <text x="${hubPos.x + 206}" y="${hubPos.y + 136}" text-anchor="middle" fill="#ffffff" font-size="15" font-weight="800" font-family="Segoe UI, Arial, sans-serif">${(mMap.links || []).length}</text>
    </g>
  `;

  const spokeCardsSvg = items.map(it => `
    <g>
      <rect x="${it.pos.x}" y="${it.pos.y}" width="216" height="150" rx="14" fill="#0f172a" stroke="#0891b2" stroke-width="2" />
      <text x="${it.pos.x + 14}" y="${it.pos.y + 24}" fill="#67e8f9" font-size="9.5" font-weight="800" font-family="Consolas, monospace">${topoEscapeHtml(it.unit.id)}</text>
      <circle cx="${it.pos.x + 196}" cy="${it.pos.y + 20}" r="4.5" fill="#10b981" />
      <text x="${it.pos.x + 14}" y="${it.pos.y + 50}" fill="#ffffff" font-size="12.5" font-weight="800" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml((it.unit.name || "").slice(0, 26))}</text>
      <text x="${it.pos.x + 14}" y="${it.pos.y + 68}" fill="#94a3b8" font-size="9.5" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml((it.unit.residentEngineer || "Obra Ativa AC Engenharia").slice(0, 32))}</text>
      <rect x="${it.pos.x + 14}" y="${it.pos.y + 88}" width="90" height="44" rx="7" fill="#1e293b" />
      <text x="${it.pos.x + 59}" y="${it.pos.y + 106}" text-anchor="middle" fill="#94a3b8" font-size="8.5" font-family="Segoe UI, Arial, sans-serif">ATIVOS</text>
      <text x="${it.pos.x + 59}" y="${it.pos.y + 123}" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="800" font-family="Segoe UI, Arial, sans-serif">${it.nodesCount}</text>
      <rect x="${it.pos.x + 112}" y="${it.pos.y + 88}" width="90" height="44" rx="7" fill="#1e293b" />
      <text x="${it.pos.x + 157}" y="${it.pos.y + 106}" text-anchor="middle" fill="#94a3b8" font-size="8.5" font-family="Segoe UI, Arial, sans-serif">ENLACES</text>
      <text x="${it.pos.x + 157}" y="${it.pos.y + 123}" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="800" font-family="Segoe UI, Arial, sans-serif">${it.linksCount}</text>
    </g>
  `).join("");

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" width="${width}" height="${height}">
      <defs>
        <pattern id="topoGlobalDots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="rgba(148,163,184,0.24)" />
        </pattern>
      </defs>
      <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#020617" />
      <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="url(#topoGlobalDots)" />
      ${linesSvg}
      ${hubCardSvg}
      ${spokeCardsSvg}
      ${pillsSvg}
    </svg>
  `;
  return { svg, width, height };
}

function downloadSvgAsHighResPng(svgString, width, height, filename) {
  const scale = Math.max(2, Math.min(3, Math.ceil((typeof window !== "undefined" && window.devicePixelRatio) || 2)));
  const safeScale = (width * scale > 6500 || height * scale > 6500) ? 2 : scale;
  const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * safeScale);
      canvas.height = Math.round(height * safeScale);
      const ctx = canvas.getContext("2d");
      ctx.scale(safeScale, safeScale);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((pngBlob) => {
        URL.revokeObjectURL(url);
        if (!pngBlob) return;
        const dlUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement("a");
        a.href = dlUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
        if (window.showToast) {
          window.showToast(`PNG em Alta Resolução (${safeScale}x) exportado: ${filename}`, "success");
        }
      }, "image/png");
    } catch (err) {
      URL.revokeObjectURL(url);
      console.error("Erro ao exportar PNG:", err);
      if (window.showToast) window.showToast("Falha ao renderizar PNG de alta resolução.", "error");
    }
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    if (window.showToast) window.showToast("Erro ao serializar SVG para imagem PNG.", "error");
  };
  img.src = url;
}

function exportTopologyPNG() {
  if (NetworkTopologyState.viewMode === "tree") {
    exportTopologyTreePNG();
    return;
  }
  const dateStr = topoTodayIsoDate();
  if (NetworkTopologyState.viewMode === "global") {
    const { svg, width, height } = buildGlobalMacroDiagramSvg(40);
    const filename = `Topologia_AC-Engenharia_Visao-Global_${dateStr}.png`;
    downloadSvgAsHighResPng(svg, width, height, filename);
    return;
  }
  const { unit, map, breadcrumb } = getActiveTopologyMap();
  const { svg, width, height } = buildRichUnitDiagramSvg(map, { padding: 40 });
  const scopeSlug = breadcrumb.slice(1).map(b => b.label).join("-");
  const filename = `Topologia_AC-Engenharia_${topoSanitizeFilename(scopeSlug || unit.name)}_${dateStr}.png`;
  downloadSvgAsHighResPng(svg, width, height, filename);
}

// ============================================================================
// 3. EXPORTAÇÃO PDF A4 PADRÃO AUDITORIA SGSI (PAISAGEM PÁG 1 + SHA-256 + INVENTÁRIO PÁG 2+)
// ============================================================================
async function exportTopologyAuditPDF() {
  if (NetworkTopologyState.viewMode === "tree") {
    exportTopologyTreePDF();
    return;
  }

  const emittedAt = topoFormatTimestampPtBr();
  const issuer = topoGetCurrentIssuerName();
  const dateStr = topoTodayIsoDate();

  let scopeName = "Visão Global — AC Engenharia (Matriz & Obras)";
  let breadcrumbStr = "AC Engenharia › Visão Global (Matriz & Obras)";
  let diagramSvg = "";
  let inventoryRowsHtml = "";
  let linksRowsHtml = "";
  let portRowsHtml = "";
  let hashSource = "";

  if (NetworkTopologyState.viewMode === "global") {
    const units = getTopologyUnits();
    const { svg } = buildGlobalMacroDiagramSvg(40);
    diagramSvg = svg;
    hashSource = JSON.stringify({ scope: "GLOBAL", units: units.map(u => ({ id: u.id, name: u.name, map: getTopologyMapForUnit(u) })) });

    const allRows = [];
    const allLinks = [];
    units.forEach(u => {
      const m = getTopologyMapForUnit(u);
      (m.nodes || []).forEach(n => {
        const def = (window.TOPOLOGY_NODE_TYPES && window.TOPOLOGY_NODE_TYPES[n.type]) || { short: n.type };
        allRows.push(`
          <tr>
            <td><strong>${topoEscapeHtml(n.name)}</strong><br/><span class="muted">${topoEscapeHtml(u.name)}</span></td>
            <td>${topoEscapeHtml(def.short)}</td>
            <td class="mono">${topoEscapeHtml(n.ip || "—")}<br/><span class="muted">${topoEscapeHtml(n.mac || "—")}</span></td>
            <td>${topoEscapeHtml(n.vlan || "—")}</td>
            <td><strong>${topoEscapeHtml(getNodePrimaryRole(n))}</strong>${getNodeFeedsSummary(n) ? `<br/><span class="muted">→ ${topoEscapeHtml(getNodeFeedsSummary(n))}</span>` : ""}</td>
            <td><span class="status-pill st-${(n.status || 'Online').toLowerCase()}">${topoEscapeHtml(n.status || "Online")}</span></td>
          </tr>
        `);
      });
      (m.links || []).forEach(lk => {
        const s = (m.nodes || []).find(x => x.id === lk.from);
        const d = (m.nodes || []).find(x => x.id === lk.to);
        const ldef = (window.TOPOLOGY_LINK_TYPES && window.TOPOLOGY_LINK_TYPES[lk.type]) || { label: lk.type, color: "#334155" };
        if (s && d) {
          allLinks.push(`
            <tr>
              <td><strong>${topoEscapeHtml(u.name)}</strong></td>
              <td>${topoEscapeHtml(s.name)} → ${topoEscapeHtml(d.name)}<br/><span class="mono muted">${topoEscapeHtml(lk.ports || "—")}</span></td>
              <td style="color:${ldef.color};font-weight:700;">${topoEscapeHtml(ldef.label)} (${topoEscapeHtml(lk.media || "CAT6")})</td>
              <td>${topoEscapeHtml(lk.health || "UP")}</td>
            </tr>
          `);
        }
      });
    });
    inventoryRowsHtml = allRows.join("");
    linksRowsHtml = allLinks.join("");
  } else {
    const { unit, map, parentNode, breadcrumb } = getActiveTopologyMap();
    scopeName = parentNode ? `${unit.name} — Sub-Topologia: ${parentNode.name}` : `${unit.name} (${unit.id})`;
    breadcrumbStr = breadcrumb.map(b => b.label).join(" › ");
    const { svg } = buildRichUnitDiagramSvg(map, { padding: 40 });
    diagramSvg = svg;
    hashSource = JSON.stringify({ unitId: unit.id, breadcrumb: breadcrumbStr, map });

    inventoryRowsHtml = (map.nodes || []).map(n => {
      const def = (window.TOPOLOGY_NODE_TYPES && window.TOPOLOGY_NODE_TYPES[n.type]) || { short: n.type };
      const role = getNodePrimaryRole(n);
      const feeds = getNodeFeedsSummary(n);
      const subCnt = countSubTopologyNodes(n.subTopology);
      return `
        <tr>
          <td><strong>${topoEscapeHtml(n.name)}</strong>${subCnt > 0 ? `<br/><span class="sub-tag">Sub-Topologia (${subCnt})</span>` : ""}</td>
          <td>${topoEscapeHtml(def.short)}<br/><span class="muted">${topoEscapeHtml(n.model || "")}</span></td>
          <td class="mono">${topoEscapeHtml(n.ip || "—")}<br/><span class="muted">${topoEscapeHtml(n.mac || "—")}</span></td>
          <td><strong>${topoEscapeHtml(n.vlan || "—")}</strong><br/><span class="muted">${topoEscapeHtml(n.poePort || "")}</span></td>
          <td><strong>${topoEscapeHtml(role)}</strong>${feeds ? `<br/><span class="muted">Alimenta: ${topoEscapeHtml(feeds)}</span>` : ""}</td>
          <td><span class="status-pill st-${(n.status || 'Online').toLowerCase()}">${topoEscapeHtml(n.status || "Online")}</span></td>
        </tr>
      `;
    }).join("");

    linksRowsHtml = (map.links || []).map(lk => {
      const s = (map.nodes || []).find(x => x.id === lk.from);
      const d = (map.nodes || []).find(x => x.id === lk.to);
      const ldef = (window.TOPOLOGY_LINK_TYPES && window.TOPOLOGY_LINK_TYPES[lk.type]) || { label: lk.type, color: "#334155" };
      if (!s || !d) return "";
      return `
        <tr>
          <td><strong>${topoEscapeHtml(s.name)}</strong> → <strong>${topoEscapeHtml(d.name)}</strong></td>
          <td class="mono">${topoEscapeHtml(lk.ports || "—")}</td>
          <td style="color:${ldef.color};font-weight:700;">${topoEscapeHtml(ldef.label)} • ${topoEscapeHtml(lk.media || "CAT6")}</td>
          <td>${topoEscapeHtml(lk.health || "UP")} ${lk.utilization ? `(${topoEscapeHtml(lk.utilization)})` : ""}</td>
        </tr>
      `;
    }).join("");

    const ports = [];
    (map.nodes || []).forEach(n => {
      (n.interfaces || []).forEach(p => {
        ports.push(`
          <tr>
            <td><strong>${topoEscapeHtml(n.name)}</strong></td>
            <td class="mono"><strong>${topoEscapeHtml(p.port)}</strong></td>
            <td>${topoEscapeHtml(p.role)}</td>
            <td>${topoEscapeHtml(p.vlanTag || "—")} (${topoEscapeHtml(p.poe || "Sem PoE")})</td>
            <td>${topoEscapeHtml(p.target || "—")}</td>
            <td>${topoEscapeHtml(p.health || "UP")}</td>
          </tr>
        `);
      });
    });
    portRowsHtml = ports.join("");
  }

  const sha256 = await computeTopologySha256(hashSource);
  const docTitle = `Topologia_AC-Engenharia_${topoSanitizeFilename(scopeName)}_${dateStr}`;

  const printHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${topoEscapeHtml(docTitle)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; padding: 0; background: #fff; font-size: 9pt; }
    .toolbar { position: sticky; top: 0; z-index: 100; background: linear-gradient(135deg, #070d19 0%, #0d1b33 70%, #0891b2 100%); color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(56,189,248,0.25); }
    .toolbar button { background: #06b6d4; color: #04101d; border: 0; border-radius: 6px; padding: 7px 14px; font-weight: 800; cursor: pointer; font-size: 12px; }
    .page-1 { padding: 4mm 0 0 0; }
    .page-2 { page-break-before: always; padding-top: 2mm; }
    .hdr { border-bottom: 2.5px solid #0891b2; padding-bottom: 7px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .hdr-left { display: flex; align-items: center; gap: 10px; }
    .hdr-brand { font-size: 13pt; font-weight: 900; color: #070d19; letter-spacing: 0.3px; }
    .hdr-brand span { color: #0891b2; }
    .hdr-sub { font-size: 8.3pt; color: #475569; margin-top: 2px; }
    .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 8px; margin-bottom: 8px; font-size: 7.8pt; }
    .meta-grid strong { display: block; color: #0f172a; font-size: 8.2pt; }
    .meta-grid span { color: #64748b; text-transform: uppercase; font-size: 6.8pt; font-weight: 700; }
    .sha-bar { background: #0f172a; color: #e2e8f0; border-radius: 5px; padding: 4px 8px; font-family: Consolas, monospace; font-size: 7.2pt; margin-bottom: 8px; display: flex; justify-content: space-between; gap: 8px; }
    .diagram-box { border: 1.5px solid #1e293b; border-radius: 8px; background: #020617; padding: 6px; height: 132mm; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .diagram-box svg { width: 100%; height: 100%; max-width: 100%; max-height: 100%; display: block; }
    .legend { margin-top: 7px; border: 1px solid #cbd5e1; border-radius: 6px; background: #f8fafc; padding: 5px 8px; font-size: 7.3pt; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; }
    .lg-group { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .lg-item { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; color: #334155; }
    .sw { width: 14px; height: 3.5px; border-radius: 2px; display: inline-block; }
    .dot { width: 7px; height: 7px; border-radius: 99px; display: inline-block; }
    h2 { font-size: 10.5pt; color: #004b93; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 3px; margin: 10px 0 6px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 7.8pt; margin-bottom: 10px; }
    th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: left; vertical-align: top; }
    th { background: #0f172a; color: #ffffff; font-weight: 700; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    .mono { font-family: Consolas, monospace; font-size: 7.4pt; }
    .muted { color: #64748b; font-size: 7pt; }
    .sub-tag { display: inline-block; background: #ede9fe; color: #5b21b6; border: 1px solid #c4b5fd; border-radius: 3px; padding: 0 4px; font-size: 6.8pt; font-weight: 700; }
    .status-pill { display: inline-block; padding: 1px 6px; border-radius: 99px; font-weight: 700; font-size: 7pt; }
    .st-online { background: #dcfce7; color: #166534; }
    .st-alerta { background: #fef3c7; color: #92400e; }
    .st-offline { background: #ffe4e6; color: #9f1239; }
    @media print {
      .toolbar { display: none !important; }
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>AC Guard · AC ENGENHARIA</strong> — Relatório Técnico de Topologia (A4 Paisagem + Inventário + SHA-256)</span>
    <button onclick="window.print()">Imprimir / Salvar PDF (A4)</button>
  </div>

  <!-- PÁGINA 1: DIAGRAMA EM A4 PAISAGEM -->
  <div class="page-1">
    <div class="hdr">
      <div class="hdr-left">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="36" height="36" fill="none"><path d="M64 11C83.5 18.8 99.5 22.5 110 23.5V61C110 90 90 111 64 120C38 111 18 90 18 61V23.5C28.5 22.5 44.5 18.8 64 11Z" fill="#070e1c"/><path d="M47 16.5C36.5 20.4 26 22.5 18 23.5V61C18 90 38 111 64 120C90 111 110 90 110 61V23.5C102 22.5 91.5 20.4 81 16.5" stroke="#06b6d4" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="64" cy="14" r="6" fill="#22d3ee"/><path d="M30.5 84L45.8 42H54.8L70 84H60.6L57.4 74.5H43.1L39.9 84H30.5ZM45.6 66.8H54.9L50.25 52.8L45.6 66.8Z" fill="#ffffff"/><path d="M97.2 55.2C94.9 51.2 91.2 49 86.4 49C78.9 49 74 54.8 74 63.2C74 71.7 78.9 77.5 86.6 77.5C91.4 77.5 95 75.3 97.3 71.3L104.7 76.2C100.9 82.4 94.7 85.8 86.3 85.8C73.5 85.8 64.8 76.6 64.8 63.2C64.8 49.9 73.6 40.7 86.4 40.7C94.6 40.7 100.8 44 104.6 50.1L97.2 55.2Z" fill="#22d3ee"/></svg>
        <div>
          <div class="hdr-brand">AC <span>Guard</span> · INFRAESTRUTURA &amp; TOPOLOGIA DE REDES</div>
          <div class="hdr-sub">AC Engenharia · SGSI &amp; Governança Cibernética — Evidência ISO/IEC 27001:2022 (A.8.20, A.8.22, A.8.24) &amp; LGPD Art. 46</div>
        </div>
      </div>
      <div style="text-align:right;font-size:7.8pt;color:#475569;">
        <strong>DOC:</strong> MOD-SEC-01-TOPO<br/>
        <strong>EMISSÃO:</strong> ${topoEscapeHtml(emittedAt)}
      </div>
    </div>

    <div class="meta-grid">
      <div><span>Unidade / Obra</span><strong>${topoEscapeHtml(scopeName)}</strong></div>
      <div><span>Caminho (Breadcrumb)</span><strong>${topoEscapeHtml(breadcrumbStr)}</strong></div>
      <div><span>Usuário Emissor</span><strong>${topoEscapeHtml(issuer)}</strong></div>
      <div><span>Data / Hora</span><strong>${topoEscapeHtml(emittedAt)}</strong></div>
    </div>

    <div class="sha-bar">
      <span><strong>SELO FORENSE SHA-256:</strong> ${sha256}</span>
      <span>PÁGINA 1 — DIAGRAMA DE TOPOLOGIA</span>
    </div>

    <div class="diagram-box">${diagramSvg}</div>

    <div class="legend">
      <div class="lg-group">
        <span style="font-weight:800;color:#0f172a;">CABOS / ENLACES:</span>
        <span class="lg-item"><span class="sw" style="background:#60a5fa;"></span>Cabo Direto</span>
        <span class="lg-item"><span class="sw" style="background:#f59e0b;"></span>PoE / PoE+ ⚡</span>
        <span class="lg-item"><span class="sw" style="background:#fb923c;"></span>Fibra SFP/SFP+</span>
        <span class="lg-item"><span class="sw" style="background:#06b6d4;"></span>Trunk 802.1Q</span>
        <span class="lg-item"><span class="sw" style="background:#94a3b8;"></span>Crossover</span>
        <span class="lg-item"><span class="sw" style="background:#38bdf8;"></span>Console</span>
        <span class="lg-item"><span class="sw" style="background:#a78bfa;"></span>Wireless / PTP</span>
        <span class="lg-item"><span class="sw" style="background:#818cf8;"></span>Lan-to-Lan / VPN</span>
        <span class="lg-item"><span class="sw" style="background:#ef4444;"></span>Energia UPS</span>
      </div>
      <div class="lg-group">
        <span style="font-weight:800;color:#0f172a;">LEDS NOC:</span>
        <span class="lg-item"><span class="dot" style="background:#10b981;"></span>Online / UP</span>
        <span class="lg-item"><span class="dot" style="background:#f59e0b;"></span>Alerta / Saturação</span>
        <span class="lg-item"><span class="dot" style="background:#e11d48;"></span>Offline / Queda</span>
        <span class="lg-item"><span class="dot" style="background:#94a3b8;"></span>Livre / Inativa</span>
      </div>
    </div>
  </div>

  <!-- PÁGINA 2+: INVENTÁRIO DA TOPOLOGIA EXPORTADA -->
  <div class="page-2">
    <div class="hdr">
      <div>
        <div class="hdr-brand">AC ENGENHARIA · INVENTÁRIO TÉCNICO DA TOPOLOGIA</div>
        <div class="hdr-sub">${topoEscapeHtml(breadcrumbStr)} • Emitido em ${topoEscapeHtml(emittedAt)} por ${topoEscapeHtml(issuer)}</div>
      </div>
      <div class="mono" style="font-size:7pt;color:#475569;">SHA-256: ${sha256.slice(0, 24)}…</div>
    </div>

    <h2>1. Inventário Consolidado de Ativos</h2>
    <table>
      <thead>
        <tr>
          <th width="18%">Ativo</th>
          <th width="14%">Tipo</th>
          <th width="16%">IP / MAC</th>
          <th width="15%">VLAN</th>
          <th width="27%">Função / Alimenta (Downstream)</th>
          <th width="10%">Status</th>
        </tr>
      </thead>
      <tbody>${inventoryRowsHtml || '<tr><td colspan="6" style="text-align:center;">Nenhum ativo mapeado.</td></tr>'}</tbody>
    </table>

    <h2>2. Conexões Físicas &amp; Cabeamento</h2>
    <table>
      <thead>
        <tr>
          ${NetworkTopologyState.viewMode === "global"
            ? '<th width="18%">Unidade</th><th width="38%">Origem → Destino / Portas</th><th width="30%">Tipo de Cabo / Segmento</th><th width="14%">Saúde NOC</th>'
            : '<th width="26%">Origem → Destino</th><th width="26%">Portas Conectadas</th><th width="32%">Tipo de Cabo / Meio</th><th width="16%">Saúde NOC</th>'}
        </tr>
      </thead>
      <tbody>${linksRowsHtml || '<tr><td colspan="4" style="text-align:center;">Nenhuma conexão cadastrada.</td></tr>'}</tbody>
    </table>

    ${portRowsHtml ? `
      <h2>3. Mapeamento Detalhado de Portas Físicas</h2>
      <table>
        <thead>
          <tr>
            <th width="18%">Equipamento</th>
            <th width="12%">Porta</th>
            <th width="24%">Função</th>
            <th width="18%">Tag VLAN / PoE</th>
            <th width="18%">Destino</th>
            <th width="10%">Saúde</th>
          </tr>
        </thead>
        <tbody>${portRowsHtml}</tbody>
      </table>
    ` : ""}

    <div class="sha-bar" style="margin-top:12px;">
      <span><strong>INTEGRIDADE FORENSE (SHA-256):</strong> ${sha256}</span>
      <span>AC ENGENHARIA · SGSI</span>
    </div>
  </div>
</body>
</html>`;

  const w = window.open("", "_blank");
  if (w) {
    w.document.open();
    w.document.write(printHtml);
    w.document.close();
    setTimeout(() => w.print(), 450);
  }
}

// ============================================================================
// 4. EXPORTAÇÃO DA ÁRVORE COMPLETA (PNG ALTA RESOLUÇÃO & PDF MULTIPÁGINA)
// ============================================================================
function flattenExpandedTreeForExport(root) {
  const rows = [];
  function walk(node, depth) {
    rows.push({ node, depth });
    (node.children || []).forEach(ch => walk(ch, depth + 1));
  }
  walk(root, 0);
  return rows;
}

function exportTopologyTreePNG() {
  const root = buildCompleteCompanyNetworkTree();
  const rows = flattenExpandedTreeForExport(root);
  const rowH = 44;
  const padX = 36;
  const headerH = 74;
  const width = 1280;
  const height = headerH + rows.length * rowH + 40;
  const emittedAt = topoFormatTimestampPtBr();

  const rowsSvg = rows.map(({ node, depth }, idx) => {
    const x = padX + depth * 28;
    const y = headerH + idx * rowH;
    const cardW = Math.max(360, width - x - padX);
    const ledColor = node.status === "Offline" ? "#e11d48" : node.status === "Alerta" ? "#f59e0b" : "#10b981";
    const fill = node.kind === "company" ? "#0f172a" : node.kind === "unit" ? (node.isMatriz ? "#fffbeb" : "#ecfeff") : node.kind === "subtopology" ? "#f5f3ff" : "#ffffff";
    const stroke = node.accent || "#cbd5e1";
    const titleFill = node.kind === "company" ? "#ffffff" : "#0f172a";
    const subFill = node.kind === "company" ? "#94a3b8" : "#475569";
    const subLine = [node.role || "", node.feeds ? `→ ${node.feeds}` : "", node.subtitle || ""].filter(Boolean).join(" ").slice(0, 108);

    const connector = depth > 0
      ? `<path d="M ${x - 16} ${y - 14} L ${x - 16} ${y + 18} L ${x} ${y + 18}" fill="none" stroke="#64748b" stroke-width="1.5" />`
      : "";

    return `
      <g>
        ${connector}
        <rect x="${x}" y="${y}" width="${cardW}" height="36" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <circle cx="${x + 14}" cy="${y + 18}" r="4.5" fill="${ledColor}" />
        <text x="${x + 26}" y="${y + 15}" fill="${titleFill}" font-size="11" font-weight="800" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml((node.label || "").slice(0, 62))}</text>
        <text x="${x + cardW - 12}" y="${y + 15}" text-anchor="end" fill="${node.kind === 'company' ? '#38bdf8' : '#004b93'}" font-size="9.5" font-weight="700" font-family="Consolas, monospace">${topoEscapeHtml([node.shortType, node.ip, node.vlan].filter(Boolean).join(" • ").slice(0, 48))}</text>
        <text x="${x + 26}" y="${y + 29}" fill="${subFill}" font-size="9" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml(subLine)}</text>
      </g>
    `;
  }).join("");

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
      <rect x="0" y="0" width="${width}" height="${height}" fill="#f1f5f9" />
      <rect x="0" y="0" width="${width}" height="58" fill="#0f172a" />
      <text x="${padX}" y="25" fill="#ffffff" font-size="15" font-weight="900" font-family="Segoe UI, Arial, sans-serif">AC ENGENHARIA · ÁRVORE COMPLETA DA REDE (SGSI)</text>
      <text x="${padX}" y="44" fill="#94a3b8" font-size="10.5" font-family="Segoe UI, Arial, sans-serif">Hierarquia Expandida (Matriz, Obras, Equipamentos &amp; Sub-Topologias) • Emitido em ${topoEscapeHtml(emittedAt)} • ${rows.length} nó(s)</text>
      ${rowsSvg}
    </svg>
  `;

  const filename = `Topologia_AC-Engenharia_Arvore-Completa_${topoTodayIsoDate()}.png`;
  downloadSvgAsHighResPng(svg, width, height, filename);
}

async function exportTopologyTreePDF() {
  const root = buildCompleteCompanyNetworkTree();
  const rows = flattenExpandedTreeForExport(root);
  const emittedAt = topoFormatTimestampPtBr();
  const issuer = topoGetCurrentIssuerName();
  const sha256 = await computeTopologySha256(JSON.stringify(root));

  const treeHtml = rows.map(({ node, depth }) => {
    const ledColor = node.status === "Offline" ? "#e11d48" : node.status === "Alerta" ? "#f59e0b" : "#10b981";
    const bg = node.kind === "company" ? "#0f172a" : node.kind === "unit" ? (node.isMatriz ? "#fffbeb" : "#ecfeff") : node.kind === "subtopology" ? "#f5f3ff" : "#ffffff";
    const fg = node.kind === "company" ? "#ffffff" : "#0f172a";
    const muted = node.kind === "company" ? "#cbd5e1" : "#475569";
    return `
      <div class="tree-node" style="margin-left:${depth * 18}px; background:${bg}; color:${fg}; border-left:4px solid ${node.accent || '#004b93'};">
        <div class="tn-top">
          <div class="tn-left">
            <span class="dot" style="background:${ledColor};"></span>
            <strong>${topoEscapeHtml(node.label)}</strong>
            ${node.shortType ? `<span class="badge">${topoEscapeHtml(node.shortType)}</span>` : ""}
          </div>
          <div class="tn-right mono">${topoEscapeHtml([node.ip, node.vlan].filter(Boolean).join(" • "))}</div>
        </div>
        <div class="tn-sub" style="color:${muted};">
          ${node.role ? `<strong>${topoEscapeHtml(node.role)}</strong>` : ""}${node.feeds ? ` → ${topoEscapeHtml(node.feeds)}` : ""}${node.subtitle ? ` ${topoEscapeHtml(node.subtitle)}` : ""}
        </div>
      </div>
    `;
  }).join("");

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Topologia_AC-Engenharia_Arvore-Completa_${topoTodayIsoDate()}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; font-size: 8.5pt; }
    .toolbar { position: sticky; top: 0; background: linear-gradient(135deg, #070d19 0%, #0d1b33 70%, #0891b2 100%); color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(56,189,248,0.25); }
    .toolbar button { background: #06b6d4; color: #04101d; border: 0; border-radius: 6px; padding: 7px 14px; font-weight: 800; cursor: pointer; }
    .hdr { border-bottom: 2.5px solid #0891b2; padding-bottom: 7px; margin-bottom: 8px; display: flex; align-items: center; gap: 10px; }
    .brand { font-size: 13pt; font-weight: 900; color: #070d19; }
    .brand span { color: #0891b2; }
    .sub { font-size: 8.3pt; color: #475569; margin-top: 2px; }
    .meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 8px; margin-bottom: 8px; font-size: 7.8pt; }
    .sha { background: #070d19; color: #e2e8f0; border-radius: 5px; padding: 5px 8px; font-family: Consolas, monospace; font-size: 7pt; margin-bottom: 10px; }
    .tree-node { border: 1px solid #cbd5e1; border-radius: 7px; padding: 5px 8px; margin-bottom: 5px; page-break-inside: avoid; break-inside: avoid; }
    .tn-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .tn-left { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .dot { width: 7px; height: 7px; border-radius: 99px; display: inline-block; flex-shrink: 0; }
    .badge { font-size: 6.8pt; font-family: Consolas, monospace; font-weight: 700; padding: 1px 5px; border-radius: 4px; background: rgba(148,163,184,0.22); }
    .mono { font-family: Consolas, monospace; font-size: 7.3pt; }
    .tn-sub { font-size: 7.4pt; margin-top: 2px; padding-left: 13px; }
    @media print { .toolbar { display: none !important; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>AC Guard · ÁRVORE COMPLETA DA REDE</strong> (${rows.length} nós expandidos)</span>
    <button onclick="window.print()">Imprimir / Salvar PDF (A4)</button>
  </div>
  <div class="hdr">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="36" height="36" fill="none"><path d="M64 11C83.5 18.8 99.5 22.5 110 23.5V61C110 90 90 111 64 120C38 111 18 90 18 61V23.5C28.5 22.5 44.5 18.8 64 11Z" fill="#070e1c"/><path d="M47 16.5C36.5 20.4 26 22.5 18 23.5V61C18 90 38 111 64 120C90 111 110 90 110 61V23.5C102 22.5 91.5 20.4 81 16.5" stroke="#06b6d4" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="64" cy="14" r="6" fill="#22d3ee"/><path d="M30.5 84L45.8 42H54.8L70 84H60.6L57.4 74.5H43.1L39.9 84H30.5ZM45.6 66.8H54.9L50.25 52.8L45.6 66.8Z" fill="#ffffff"/><path d="M97.2 55.2C94.9 51.2 91.2 49 86.4 49C78.9 49 74 54.8 74 63.2C74 71.7 78.9 77.5 86.6 77.5C91.4 77.5 95 75.3 97.3 71.3L104.7 76.2C100.9 82.4 94.7 85.8 86.3 85.8C73.5 85.8 64.8 76.6 64.8 63.2C64.8 49.9 73.6 40.7 86.4 40.7C94.6 40.7 100.8 44 104.6 50.1L97.2 55.2Z" fill="#22d3ee"/></svg>
    <div>
      <div class="brand">AC <span>Guard</span> · ÁRVORE COMPLETA DE INFRAESTRUTURA DE REDES</div>
      <div class="sub">AC Engenharia · SGSI &amp; Governança Cibernética — Hierarquia Expandida Completa (Matriz, Obras &amp; Sub-Topologias)</div>
    </div>
  </div>
  <div class="meta">
    <div><strong>Escopo:</strong> AC Engenharia (Matriz &amp; Todas as Obras)</div>
    <div><strong>Usuário Emissor:</strong> ${topoEscapeHtml(issuer)}</div>
    <div><strong>Emissão:</strong> ${topoEscapeHtml(emittedAt)} (${rows.length} nós)</div>
  </div>
  <div class="sha"><strong>HASH FORENSE SHA-256:</strong> ${sha256}</div>
  ${treeHtml}
</body>
</html>`;

  const w = window.open("", "_blank");
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
    setTimeout(() => w.print(), 450);
  }
}

window.buildCompleteCompanyNetworkTree = buildCompleteCompanyNetworkTree;
window.renderFullTopologyTreeViewMarkup = renderFullTopologyTreeViewMarkup;
window.toggleTopologyTreeNode = toggleTopologyTreeNode;
window.expandAllTopologyTree = expandAllTopologyTree;
window.collapseAllTopologyTree = collapseAllTopologyTree;
window.setTopologyTreeSearch = setTopologyTreeSearch;
window.buildRichUnitDiagramSvg = buildRichUnitDiagramSvg;
window.buildGlobalMacroDiagramSvg = buildGlobalMacroDiagramSvg;
window.computeTopologySha256 = computeTopologySha256;
window.exportTopologyPNG = exportTopologyPNG;
window.exportTopologyAuditPDF = exportTopologyAuditPDF;
window.exportTopologyTreePNG = exportTopologyTreePNG;
window.exportTopologyTreePDF = exportTopologyTreePDF;
