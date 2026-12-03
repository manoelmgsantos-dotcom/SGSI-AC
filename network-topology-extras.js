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
function buildMapHierarchyNodes(map, unitId, subPath, keyPrefix, parentKey, pathLabels) {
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

  const edgeOrder = {
    nuvem_isp: 1, isp: 2, banda_larga: 3, transporte: 4, vpn_tunnel: 5,
    modem_ont: 6, firewall: 7, mikrotik: 8,
    switch_core: 9, switch_poe: 10, switch_periferico: 11, patch_panel: 12,
    wifi_controller: 13, radio_ptp: 14, ap: 15,
    server: 16, vm: 17, docker_container: 18, nas: 19, backup_server: 20, cloud_vps: 21,
    cftv: 22, camera_ip: 23, catraca: 24, printer: 25, ip_phone: 26, ups: 27,
    desktop: 28, endpoint: 29, mobile_corp: 30
  };
  let roots = nodes.filter(n => (inDegree.get(n.id) || 0) === 0);
  if (roots.length === 0) roots = [nodes[0]];
  roots.sort((a, b) => (edgeOrder[a.type] || 99) - (edgeOrder[b.type] || 99) || ((a.y || 0) - (b.y || 0)));

  const visited = new Set();

  function buildBranch(node, viaLink, branchParentKey, branchPathLabels) {
    visited.add(node.id);
    const treeKey = `${keyPrefix}/${node.id}`;
    const def = (window.TOPOLOGY_NODE_TYPES && window.TOPOLOGY_NODE_TYPES[node.type]) || {
      short: "Ativo", icon: "cpu", border: "#475569", text: "#1e293b", bg: "#f8fafc", category: "endpoints"
    };
    const nextPathLabels = [...branchPathLabels, node.name || "Ativo"];
    const kids = [];

    // 1. Sub-topologia interna aninhada do ativo (se existir)
    if (node.subTopology && Array.isArray(node.subTopology.nodes) && node.subTopology.nodes.length > 0) {
      const nextSubPath = [...subPath, { nodeId: node.id, nodeName: node.name }];
      const subContainerKey = `${treeKey}::sub-container`;
      const subContainerLabel = `Sub-Topologia: ${node.name}`;
      const subChildren = buildMapHierarchyNodes(
        node.subTopology,
        unitId,
        nextSubPath,
        `${treeKey}::sub`,
        subContainerKey,
        [...nextPathLabels, subContainerLabel]
      );
      kids.push({
        key: subContainerKey,
        parentKey: treeKey,
        pathLabels: [...nextPathLabels, subContainerLabel],
        kind: "subtopology",
        label: subContainerLabel,
        shortType: "SUB-MAPA",
        subtitle: `${node.subTopology.nodes.length} ativo(s) interno(s)`,
        icon: "layers",
        accent: "#8b5cf6",
        bgTint: "#1e1b4b",
        status: "Online",
        unitId,
        subPath: nextSubPath,
        nodeId: null,
        viaPorts: "Sub-Topologia",
        viaMedia: "",
        viaLinkType: "virtual",
        children: subChildren
      });
    }

    // 2. Dispositivos conectados downstream neste mesmo mapa
    const directTargets = (childrenMap.get(node.id) || [])
      .filter(entry => !visited.has(entry.nodeId))
      .sort((a, b) => {
        const na = nodesById.get(a.nodeId);
        const nb = nodesById.get(b.nodeId);
        return (edgeOrder[na.type] || 99) - (edgeOrder[nb.type] || 99) || ((na.y || 0) - (nb.y || 0));
      });

    directTargets.forEach(entry => {
      if (!visited.has(entry.nodeId)) {
        const childNode = nodesById.get(entry.nodeId);
        if (childNode) kids.push(buildBranch(childNode, entry.link, treeKey, nextPathLabels));
      }
    });

    // Status integrado com telemetria em tempo real (quando ativa)
    const liveTel = typeof getNodeLiveTelemetry === "function" ? getNodeLiveTelemetry(node) : null;
    const hasDownPort = Array.isArray(node.interfaces) && node.interfaces.some(p => p.health === "DOWN");
    const hasDegPort = Array.isArray(node.interfaces) && node.interfaces.some(p => p.health === "DEGRADED");
    let effectiveStatus = (node.status === "Offline" || hasDownPort) ? "Offline" : (node.status === "Alerta" || hasDegPort) ? "Alerta" : "Online";
    if (liveTel && liveTel.status) {
      effectiveStatus = liveTel.status;
    }

    const portsList = Array.isArray(node.interfaces) ? node.interfaces : [];
    const portsInUse = portsList.filter(p => Boolean(p.connectedLinkId || p.target)).length;

    return {
      key: treeKey,
      parentKey: branchParentKey,
      pathLabels: nextPathLabels,
      kind: "node",
      nodeType: node.type,
      category: def.category || "endpoints",
      label: node.name || "Ativo",
      shortType: def.short || "Ativo",
      icon: def.icon || "cpu",
      accent: def.border || "#0ea5e9",
      ip: node.ip || "—",
      vlan: node.vlan || "",
      model: node.model || "",
      techOwner: node.techOwner || "",
      isoClause: node.isoClause || "",
      lgpdClause: node.lgpdClause || "",
      role: typeof getNodePrimaryRole === "function" ? getNodePrimaryRole(node) : "",
      feeds: typeof getNodeFeedsSummary === "function" ? getNodeFeedsSummary(node) : "",
      viaPorts: viaLink && viaLink.ports ? viaLink.ports : "",
      viaMedia: viaLink && viaLink.media ? viaLink.media : "",
      viaLinkType: viaLink && viaLink.type ? viaLink.type : "",
      portsCount: portsList.length,
      portsInUse,
      status: effectiveStatus,
      liveTelemetry: Boolean(liveTel),
      unitId,
      subPath: [...subPath],
      nodeId: node.id,
      hasSubTopology: Boolean(node.subTopology && Array.isArray(node.subTopology.nodes) && node.subTopology.nodes.length > 0),
      children: kids
    };
  }

  const result = roots.map(r => buildBranch(r, null, parentKey, pathLabels));
  // Garante que nós desconectados também apareçam na árvore
  nodes.forEach(n => {
    if (!visited.has(n.id)) {
      result.push(buildBranch(n, null, parentKey, pathLabels));
    }
  });
  return result;
}

function annotateTreeDescendants(node) {
  let count = 0;
  let offlineCount = 0;
  let alertCount = 0;
  (node.children || []).forEach(ch => {
    const sub = annotateTreeDescendants(ch);
    count += 1 + sub.count;
    offlineCount += (ch.status === "Offline" ? 1 : 0) + sub.offlineCount;
    alertCount += (ch.status === "Alerta" ? 1 : 0) + sub.alertCount;
  });
  node.descendantCount = count;
  node.offlineDescendants = offlineCount;
  node.alertDescendants = alertCount;
  return { count, offlineCount, alertCount };
}

function buildCompleteCompanyNetworkTree() {
  const units = typeof getTopologyUnits === "function" ? getTopologyUnits() : [];
  const rootKey = "root-ac-engenharia";
  const rootLabel = "AC Engenharia";

  const unitBranches = units.map(u => {
    const map = typeof getTopologyMapForUnit === "function" ? getTopologyMapForUnit(u) : { nodes: [], links: [] };
    const isMatriz = u.hierarchy === "principal" || u.isHeadquarters || u.id === "MATRIZ-001";
    const unitKey = `unit-${u.id}`;
    const children = buildMapHierarchyNodes(map, u.id, [], unitKey, rootKey, [rootLabel, u.name]);
    const totalSubNodes = (function countAll(list) {
      return list.reduce((acc, item) => acc + (item.kind === "node" ? 1 : 0) + countAll(item.children || []), 0);
    })(children);
    const hasOffline = (function anyStatus(list, st) {
      return list.some(item => item.status === st || anyStatus(item.children || [], st));
    })(children, "Offline");
    const hasAlert = (function anyStatus(list, st) {
      return list.some(item => item.status === st || anyStatus(item.children || [], st));
    })(children, "Alerta");

    return {
      key: unitKey,
      parentKey: rootKey,
      pathLabels: [rootLabel, u.name],
      kind: "unit",
      isMatriz,
      label: u.name,
      shortType: isMatriz ? "MATRIZ" : "OBRA",
      icon: isMatriz ? "building-2" : "hard-hat",
      accent: isMatriz ? "#f59e0b" : "#06b6d4",
      ip: `${totalSubNodes} ativo(s)`,
      vlan: isMatriz ? "Núcleo Central" : "Lan-to-Lan / WAN",
      role: isMatriz ? "Escritório Central — Links WAN + RB3011 + Transporte Lan-to-Lan" : "Unidade de Obra conectada à Matriz via Transporte de Dados",
      feeds: `${totalSubNodes} ativo(s) na hierarquia`,
      status: hasOffline ? "Offline" : hasAlert ? "Alerta" : "Online",
      unitId: u.id,
      subPath: [],
      nodeId: null,
      viaPorts: isMatriz ? "Backbone Principal" : "Lan-to-Lan / VPN",
      viaLinkType: isMatriz ? "fibra_sfp" : "transporte_vpn",
      children
    };
  });

  const root = {
    key: rootKey,
    parentKey: null,
    pathLabels: [rootLabel],
    kind: "company",
    label: "AC Engenharia",
    subtitle: "Infraestrutura Corporativa",
    shortType: "RAIZ SGSI",
    icon: "globe-2",
    accent: "#0ea5e9",
    ip: `${units.length} unidade(s)`,
    vlan: "AC Guard NOC",
    role: "Hierarquia Completa de Ponta a Ponta (Matriz, Obras, Links, MikroTiks, Switches & Sub-Topologias)",
    feeds: "",
    status: unitBranches.some(u => u.status === "Offline") ? "Offline" : unitBranches.some(u => u.status === "Alerta") ? "Alerta" : "Online",
    unitId: null,
    subPath: [],
    nodeId: null,
    children: unitBranches
  };

  annotateTreeDescendants(root);
  return root;
}

function filterTopologyTree(node, query) {
  if (!query) return node;
  const q = query.toLowerCase();
  const selfText = [node.label, node.ip, node.vlan, node.role, node.feeds, node.shortType, node.model].join(" ").toLowerCase();
  const selfMatch = selfText.includes(q);
  const filteredChildren = (node.children || [])
    .map(ch => filterTopologyTree(ch, query))
    .filter(Boolean);
  if (selfMatch || filteredChildren.length > 0) {
    return { ...node, children: selfMatch ? (node.children || []) : filteredChildren };
  }
  return null;
}

// ============================================================================
// 1B. MOTOR DE LAYOUT HIERÁRQUICO AUTOMÁTICO (SEM SOBREPOSIÇÃO) — HORIZONTAL & VERTICAL
// ============================================================================
function getVisualTreeNodeSize(node) {
  if (node.kind === "company") return { w: 248, h: 76 };
  if (node.kind === "unit") return { w: 222, h: 72 };
  if (node.kind === "subtopology") return { w: 208, h: 64 };
  return { w: 202, h: 70 };
}

function computeVisualTreeLayout(root, orientation = "horizontal", collapsedIds = {}) {
  const isHorizontal = orientation !== "vertical";
  const levelGap = isHorizontal ? 92 : 80;
  const siblingGap = isHorizontal ? 18 : 22;
  const unitBranchExtraGap = isHorizontal ? 16 : 22;
  const pad = 48;

  const visibleDepthMaxPrimary = [];
  const flatNodes = [];
  const edges = [];
  const nodeByKey = new Map();
  let totalHiddenNodes = 0;

  // Passo 1: Construir árvore de layout visível e medir dimensões por profundidade
  function buildLayoutNode(item, depth, parentLayoutNode) {
    const sz = getVisualTreeNodeSize(item);
    const hasChildren = Array.isArray(item.children) && item.children.length > 0;
    const isCollapsed = hasChildren && Boolean(collapsedIds && collapsedIds[item.key]);

    const primarySize = isHorizontal ? sz.w : sz.h;
    if (!visibleDepthMaxPrimary[depth] || primarySize > visibleDepthMaxPrimary[depth]) {
      visibleDepthMaxPrimary[depth] = primarySize;
    }

    const lNode = {
      item,
      key: item.key,
      depth,
      parent: parentLayoutNode,
      w: sz.w,
      h: sz.h,
      x: 0,
      y: 0,
      hasChildren,
      isCollapsed,
      hiddenCount: isCollapsed ? (item.descendantCount || item.children.length) : 0,
      children: [],
      span: 0
    };

    if (isCollapsed) {
      totalHiddenNodes += lNode.hiddenCount;
    } else if (hasChildren) {
      lNode.children = item.children.map(ch => buildLayoutNode(ch, depth + 1, lNode));
    }

    // Passo 2 (bottom-up): Calcular span perpendicular sem sobreposição
    const selfSecondary = isHorizontal ? sz.h : sz.w;
    if (lNode.children.length === 0) {
      lNode.span = selfSecondary;
    } else {
      let childrenSpan = 0;
      lNode.children.forEach((ch, idx) => {
        childrenSpan += ch.span;
        if (idx < lNode.children.length - 1) {
          childrenSpan += siblingGap + (depth === 0 ? unitBranchExtraGap : 0);
        }
      });
      lNode.span = Math.max(selfSecondary, childrenSpan);
    }

    return lNode;
  }

  const rootLayout = buildLayoutNode(root, 0, null);

  // Passo 3: Calcular trilhos (colX no horizontal, rowY no vertical)
  const levelOffset = [pad];
  for (let d = 1; d < visibleDepthMaxPrimary.length; d++) {
    levelOffset[d] = levelOffset[d - 1] + visibleDepthMaxPrimary[d - 1] + levelGap;
  }

  // Passo 4 (top-down): Atribuir coordenadas (x, y) exatas
  function assignPositions(lNode, secStart) {
    const primaryCoord = levelOffset[lNode.depth] || pad;
    const selfSecondary = isHorizontal ? lNode.h : lNode.w;

    if (lNode.children.length === 0) {
      const secPos = secStart + (lNode.span - selfSecondary) / 2;
      lNode.x = Math.round(isHorizontal ? primaryCoord : secPos);
      lNode.y = Math.round(isHorizontal ? secPos : primaryCoord);
    } else {
      let totalChildrenSpan = 0;
      lNode.children.forEach((ch, idx) => {
        totalChildrenSpan += ch.span;
        if (idx < lNode.children.length - 1) {
          totalChildrenSpan += siblingGap + (lNode.depth === 0 ? unitBranchExtraGap : 0);
        }
      });

      let cursor = secStart + (lNode.span - totalChildrenSpan) / 2;
      lNode.children.forEach((ch, idx) => {
        assignPositions(ch, cursor);
        cursor += ch.span + (idx < lNode.children.length - 1 ? (siblingGap + (lNode.depth === 0 ? unitBranchExtraGap : 0)) : 0);
      });

      const firstCh = lNode.children[0];
      const lastCh = lNode.children[lNode.children.length - 1];
      const firstCenter = isHorizontal ? (firstCh.y + firstCh.h / 2) : (firstCh.x + firstCh.w / 2);
      const lastCenter = isHorizontal ? (lastCh.y + lastCh.h / 2) : (lastCh.x + lastCh.w / 2);
      const midCenter = (firstCenter + lastCenter) / 2;
      const secPos = midCenter - selfSecondary / 2;
      lNode.x = Math.round(isHorizontal ? primaryCoord : secPos);
      lNode.y = Math.round(isHorizontal ? secPos : primaryCoord);
    }

    flatNodes.push(lNode);
    nodeByKey.set(lNode.key, lNode);
  }

  assignPositions(rootLayout, pad);

  // Passo 5: Construir arestas Bezier suaves e bounding box completo
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  flatNodes.forEach(lNode => {
    if (lNode.x < minX) minX = lNode.x;
    if (lNode.y < minY) minY = lNode.y;
    if (lNode.x + lNode.w > maxX) maxX = lNode.x + lNode.w;
    if (lNode.y + lNode.h > maxY) maxY = lNode.y + lNode.h;

    lNode.children.forEach(ch => {
      let x1, y1, x2, y2, pathD, mx, my;
      if (isHorizontal) {
        x1 = lNode.x + lNode.w;
        y1 = Math.round(lNode.y + lNode.h / 2);
        x2 = ch.x;
        y2 = Math.round(ch.y + ch.h / 2);
        const dx = Math.max(36, Math.abs(x2 - x1) * 0.48);
        pathD = `M ${x1} ${y1} C ${Math.round(x1 + dx)} ${y1}, ${Math.round(x2 - dx)} ${y2}, ${x2} ${y2}`;
        mx = Math.round((x1 + x2) / 2);
        my = Math.round((y1 + y2) / 2);
      } else {
        x1 = Math.round(lNode.x + lNode.w / 2);
        y1 = lNode.y + lNode.h;
        x2 = Math.round(ch.x + ch.w / 2);
        y2 = ch.y;
        const dy = Math.max(32, Math.abs(y2 - y1) * 0.48);
        pathD = `M ${x1} ${y1} C ${x1} ${Math.round(y1 + dy)}, ${x2} ${Math.round(y2 - dy)}, ${x2} ${y2}`;
        mx = Math.round((x1 + x2) / 2);
        my = Math.round((y1 + y2) / 2);
      }

      const linkDef = (ch.item.viaLinkType && window.TOPOLOGY_LINK_TYPES && window.TOPOLOGY_LINK_TYPES[ch.item.viaLinkType]) || null;
      const strokeColor = ch.item.kind === "subtopology"
        ? "#a78bfa"
        : ch.item.kind === "unit"
        ? (ch.item.isMatriz ? "#f59e0b" : "#38bdf8")
        : (linkDef && linkDef.color) ? linkDef.color : "#475569";

      edges.push({
        id: `${lNode.key}__to__${ch.key}`,
        fromKey: lNode.key,
        toKey: ch.key,
        x1, y1, x2, y2, mx, my,
        pathD,
        strokeColor,
        dashed: ch.item.kind === "subtopology" || ch.item.viaLinkType === "transporte_vpn" || ch.item.viaLinkType === "wireless_ptp" || ch.item.viaLinkType === "virtual",
        viaPorts: ch.item.viaPorts || ""
      });
    });
  });

  if (!Number.isFinite(minX)) {
    minX = 0; minY = 0; maxX = 800; maxY = 500;
  }

  return {
    root: rootLayout,
    orientation: isHorizontal ? "horizontal" : "vertical",
    nodes: flatNodes,
    edges,
    nodeByKey,
    minX: Math.max(0, minX - pad),
    minY: Math.max(0, minY - pad),
    maxX: maxX + pad + 30,
    maxY: maxY + pad + 30,
    width: Math.max(960, maxX + pad + 40),
    height: Math.max(620, maxY + pad + 40),
    totalVisibleNodes: flatNodes.length,
    totalHiddenNodes
  };
}

// ============================================================================
// 1C. BUSCA GLOBAL NA ÁRVORE, TRILHA LUMINOSA & CONTROLES 60 FPS (PAN / ZOOM / FIT)
// ============================================================================
function collectAllTreeFlatEntries(root) {
  const entries = [];
  function walk(node, ancestorKeys) {
    entries.push({
      key: node.key,
      node,
      ancestorKeys
    });
    const nextAnc = [...ancestorKeys, node.key];
    (node.children || []).forEach(ch => walk(ch, nextAnc));
  }
  walk(root, []);
  return entries;
}

function searchTopologyTreeMatches(root, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [];
  const all = collectAllTreeFlatEntries(root);
  const scored = [];
  all.forEach(entry => {
    const n = entry.node;
    const labelL = String(n.label || "").toLowerCase();
    const ipL = String(n.ip || "").toLowerCase();
    const vlanL = String(n.vlan || "").toLowerCase();
    const restL = [n.shortType, n.role, n.feeds, n.model, (n.pathLabels || []).join(" ")].join(" ").toLowerCase();
    let score = 0;
    if (labelL === q || ipL === q) score = 100;
    else if (labelL.startsWith(q) || ipL.startsWith(q)) score = 80;
    else if (labelL.includes(q) || ipL.includes(q)) score = 60;
    else if (vlanL.includes(q)) score = 45;
    else if (restL.includes(q)) score = 25;
    if (score > 0) scored.push({ ...entry, score });
  });
  scored.sort((a, b) => b.score - a.score || (a.node.label || "").localeCompare(b.node.label || ""));
  return scored.slice(0, 14);
}

function getTreeHighlightPathSet(root, targetKey) {
  const nodeKeys = new Set();
  const edgeIds = new Set();
  if (!targetKey) return { nodeKeys, edgeIds };
  const all = collectAllTreeFlatEntries(root);
  const found = all.find(e => e.key === targetKey);
  if (!found) return { nodeKeys, edgeIds };
  const chain = [...found.ancestorKeys, found.key];
  chain.forEach((k, idx) => {
    nodeKeys.add(k);
    if (idx > 0) edgeIds.add(`${chain[idx - 1]}__to__${k}`);
  });
  return { nodeKeys, edgeIds };
}

function getActiveTreeViewport() {
  const ws = typeof getVisibleTopologyWorkspace === "function" ? getVisibleTopologyWorkspace() : document;
  return (ws && ws.querySelector("#topo-tree-viewport")) || document.getElementById("topo-tree-viewport");
}

function getActiveTreeStage() {
  const ws = typeof getVisibleTopologyWorkspace === "function" ? getVisibleTopologyWorkspace() : document;
  return (ws && ws.querySelector("#topo-tree-stage")) || document.getElementById("topo-tree-stage");
}

function applyTopologyTreeTransform() {
  const stage = getActiveTreeStage();
  const vp = getActiveTreeViewport();
  const z = NetworkTopologyState.treeZoom || 0.85;
  const px = NetworkTopologyState.treePanX || 0;
  const py = NetworkTopologyState.treePanY || 0;
  if (stage) {
    stage.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${z})`;
  }
  if (vp) {
    vp.style.backgroundPosition = `${px}px ${py}px`;
  }
  const pctEl = document.getElementById("topo-tree-zoom-pct");
  if (pctEl) pctEl.textContent = `${Math.round(z * 100)}%`;
}

function fitTopologyTreeToScreen() {
  if (NetworkTopologyState.treeDisplayMode === "list") return;
  const vp = getActiveTreeViewport();
  const layout = window._lastVisualTreeLayout;
  if (!vp || !layout) return;

  const vpW = vp.clientWidth;
  const vpH = vp.clientHeight;
  if (!vpW || !vpH) return;

  const contentW = Math.max(280, layout.maxX - layout.minX);
  const contentH = Math.max(200, layout.maxY - layout.minY);
  const pad = 28;
  const scaleX = (vpW - pad * 2) / contentW;
  const scaleY = (vpH - pad * 2) / contentH;
  const fitZoom = Math.max(0.18, Math.min(1.15, Number(Math.min(scaleX, scaleY).toFixed(2))));

  const scaledW = contentW * fitZoom;
  const scaledH = contentH * fitZoom;
  NetworkTopologyState.treeZoom = fitZoom;
  NetworkTopologyState.treePanX = Math.round((vpW - scaledW) / 2 - layout.minX * fitZoom);
  NetworkTopologyState.treePanY = Math.round((vpH - scaledH) / 2 - layout.minY * fitZoom);
  NetworkTopologyState.treeInitializedViewport = true;
  applyTopologyTreeTransform();
}

function focusTopologyTreeNode(treeKey, targetZoom = null) {
  const vp = getActiveTreeViewport();
  const layout = window._lastVisualTreeLayout;
  if (!vp || !layout) return;
  const lNode = layout.nodeByKey && layout.nodeByKey.get(treeKey);
  if (!lNode) return;

  const vpW = vp.clientWidth || 1000;
  const vpH = vp.clientHeight || 620;
  const z = targetZoom !== null ? targetZoom : Math.max(0.88, Math.min(1.2, NetworkTopologyState.treeZoom || 0.95));
  const cx = lNode.x + lNode.w / 2;
  const cy = lNode.y + lNode.h / 2;

  NetworkTopologyState.treeZoom = z;
  NetworkTopologyState.treePanX = Math.round(vpW / 2 - cx * z);
  NetworkTopologyState.treePanY = Math.round(vpH / 2 - cy * z);
  NetworkTopologyState.treeInitializedViewport = true;
  applyTopologyTreeTransform();
}

function zoomTopologyTree(delta, anchorX = null, anchorY = null) {
  const prevZoom = NetworkTopologyState.treeZoom || 0.85;
  const nextZoom = Math.max(0.15, Math.min(2.2, Number((prevZoom + delta).toFixed(2))));
  if (nextZoom === prevZoom) return;

  const vp = getActiveTreeViewport();
  if (vp) {
    const rect = vp.getBoundingClientRect();
    const cx = anchorX !== null ? anchorX : rect.width / 2;
    const cy = anchorY !== null ? anchorY : rect.height / 2;
    const worldX = (cx - (NetworkTopologyState.treePanX || 0)) / prevZoom;
    const worldY = (cy - (NetworkTopologyState.treePanY || 0)) / prevZoom;
    NetworkTopologyState.treePanX = Math.round(cx - worldX * nextZoom);
    NetworkTopologyState.treePanY = Math.round(cy - worldY * nextZoom);
  }
  NetworkTopologyState.treeZoom = nextZoom;
  applyTopologyTreeTransform();
}

function handleTopologyTreeWheel(event) {
  event.preventDefault();
  const vp = getActiveTreeViewport();
  if (!vp) return;
  const rect = vp.getBoundingClientRect();
  const anchorX = event.clientX - rect.left;
  const anchorY = event.clientY - rect.top;
  const step = event.deltaY < 0 ? 0.1 : -0.1;
  zoomTopologyTree(step, anchorX, anchorY);
}

function startTopologyTreePan(event) {
  if (event.button !== 0) return;
  if (event.target.closest("[data-tree-node-key]") || event.target.closest("[data-tree-hud]")) return;
  event.preventDefault();

  const vp = getActiveTreeViewport();
  const stage = getActiveTreeStage();
  if (!vp) return;

  NetworkTopologyState.treeIsPanning = true;
  const startX = event.clientX;
  const startY = event.clientY;
  const originPanX = NetworkTopologyState.treePanX || 0;
  const originPanY = NetworkTopologyState.treePanY || 0;
  let moved = false;

  vp.classList.add("cursor-grabbing");
  if (stage) stage.classList.add("topo-tree-stage-panning");

  let rafId = null;
  let latestX = startX;
  let latestY = startY;

  const commitFrame = () => {
    rafId = null;
    if (!NetworkTopologyState.treeIsPanning) return;
    const dx = latestX - startX;
    const dy = latestY - startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
    NetworkTopologyState.treePanX = Math.round(originPanX + dx);
    NetworkTopologyState.treePanY = Math.round(originPanY + dy);
    applyTopologyTreeTransform();
  };

  const onMove = (mv) => {
    if (!NetworkTopologyState.treeIsPanning) return;
    latestX = mv.clientX;
    latestY = mv.clientY;
    if (rafId === null) rafId = requestAnimationFrame(commitFrame);
  };

  const onUp = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      commitFrame();
    }
    NetworkTopologyState.treeIsPanning = false;
    vp.classList.remove("cursor-grabbing");
    if (stage) stage.classList.remove("topo-tree-stage-panning");
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
    if (!moved && (NetworkTopologyState.treeSelectedNodeKey || NetworkTopologyState.treeSearchDropdownOpen)) {
      NetworkTopologyState.treeSelectedNodeKey = null;
      NetworkTopologyState.treeSearchDropdownOpen = false;
      renderNetworkTopologyWorkspace();
    }
  };

  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
}

function setTopologyTreeDisplayMode(mode) {
  NetworkTopologyState.treeDisplayMode = mode === "list" ? "list" : "visual";
  NetworkTopologyState.treeSearchDropdownOpen = false;
  renderNetworkTopologyWorkspace();
  if (NetworkTopologyState.treeDisplayMode === "visual") {
    requestAnimationFrame(() => fitTopologyTreeToScreen());
  }
}

function toggleTopologyTreeOrientation(forced = null) {
  const next = forced ? forced : (NetworkTopologyState.treeOrientation === "vertical" ? "horizontal" : "vertical");
  NetworkTopologyState.treeOrientation = next === "vertical" ? "vertical" : "horizontal";
  renderNetworkTopologyWorkspace();
  requestAnimationFrame(() => fitTopologyTreeToScreen());
}

function selectTopologyTreeVisualNode(treeKey, event) {
  if (event) event.stopPropagation();
  NetworkTopologyState.treeSelectedNodeKey = treeKey;
  NetworkTopologyState.treeSearchDropdownOpen = false;
  renderNetworkTopologyWorkspace();
}

function closeTopologyTreePopover(event) {
  if (event) event.stopPropagation();
  NetworkTopologyState.treeSelectedNodeKey = null;
  renderNetworkTopologyWorkspace();
}

function highlightTopologyTreeNodeTrail(treeKey, shouldFocus = true) {
  const root = buildCompleteCompanyNetworkTree();
  const all = collectAllTreeFlatEntries(root);
  const found = all.find(e => e.key === treeKey);
  if (found) {
    if (!NetworkTopologyState.treeCollapsedIds) NetworkTopologyState.treeCollapsedIds = {};
    found.ancestorKeys.forEach(ak => {
      delete NetworkTopologyState.treeCollapsedIds[ak];
    });
  }
  NetworkTopologyState.treeSearchFocusedKey = treeKey;
  NetworkTopologyState.treeSelectedNodeKey = treeKey;
  NetworkTopologyState.treeSearchDropdownOpen = false;
  renderNetworkTopologyWorkspace();
  if (shouldFocus) {
    requestAnimationFrame(() => focusTopologyTreeNode(treeKey, 0.96));
  }
}

function clearTopologyTreeHighlight() {
  NetworkTopologyState.treeSearch = "";
  NetworkTopologyState.treeSearchFocusedKey = null;
  NetworkTopologyState.treeSearchDropdownOpen = false;
  renderNetworkTopologyWorkspace();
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
  if (NetworkTopologyState.treeDisplayMode !== "list") {
    requestAnimationFrame(() => fitTopologyTreeToScreen());
  }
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
  NetworkTopologyState.treeSearchFocusedKey = null;
  NetworkTopologyState.treeSelectedNodeKey = null;
  renderNetworkTopologyWorkspace();
  if (NetworkTopologyState.treeDisplayMode !== "list") {
    requestAnimationFrame(() => fitTopologyTreeToScreen());
  }
}

function setTopologyTreeSearch(val) {
  NetworkTopologyState.treeSearch = val || "";
  NetworkTopologyState.treeSearchDropdownOpen = Boolean((val || "").trim());
  if (!(val || "").trim()) {
    NetworkTopologyState.treeSearchFocusedKey = null;
  }
  renderNetworkTopologyWorkspace();
  setTimeout(() => {
    const inp = document.getElementById("topo-tree-search-input");
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  }, 0);
}

function handleTopologyTreeSearchKeydown(event) {
  if (event.key === "Enter") {
    event.preventDefault();
    const q = (NetworkTopologyState.treeSearch || "").trim();
    if (!q) return;
    const root = buildCompleteCompanyNetworkTree();
    const matches = searchTopologyTreeMatches(root, q);
    if (matches.length > 0) {
      highlightTopologyTreeNodeTrail(matches[0].key, true);
    }
  } else if (event.key === "Escape") {
    NetworkTopologyState.treeSearchDropdownOpen = false;
    renderNetworkTopologyWorkspace();
  }
}

function getTreeNodeJumpOnclick(item) {
  const safeSubPathArg = topoEscapeHtml(JSON.stringify(item.subPath || []).replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
  if (item.kind === "company") return "openGlobalTopologyView()";
  if (item.kind === "unit") return `drillDownTopologyUnit('${topoEscapeHtml(item.unitId)}')`;
  return `jumpToTopologyNode('${topoEscapeHtml(item.unitId)}', '${safeSubPathArg}', ${item.nodeId ? `'${topoEscapeHtml(item.nodeId)}'` : "null"})`;
}

function renderTreeBranchHtml(item, depth, forceExpand = false) {
  const hasChildren = Array.isArray(item.children) && item.children.length > 0;
  const isCollapsed = !forceExpand && Boolean(NetworkTopologyState.treeCollapsedIds && NetworkTopologyState.treeCollapsedIds[item.key]);
  const ledCls = item.status === "Offline"
    ? "bg-rose-500 animate-pulse"
    : item.status === "Alerta"
    ? "bg-amber-400 animate-pulse"
    : "bg-emerald-500";

  const clickAction = getTreeNodeJumpOnclick(item);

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

function renderVisualTreeCanvasMarkup(fullTree) {
  const orientation = NetworkTopologyState.treeOrientation === "vertical" ? "vertical" : "horizontal";
  const isHoriz = orientation === "horizontal";
  const layout = computeVisualTreeLayout(fullTree, orientation, NetworkTopologyState.treeCollapsedIds || {});
  window._lastVisualTreeLayout = layout;

  const focusedKey = NetworkTopologyState.treeSearchFocusedKey || null;
  const selectedKey = NetworkTopologyState.treeSelectedNodeKey || null;
  const hasTrail = Boolean(focusedKey);
  const { nodeKeys: trailNodeKeys, edgeIds: trailEdgeIds } = hasTrail
    ? getTreeHighlightPathSet(fullTree, focusedKey)
    : { nodeKeys: new Set(), edgeIds: new Set() };

  const zoom = NetworkTopologyState.treeZoom || 0.85;
  const panX = NetworkTopologyState.treePanX || 40;
  const panY = NetworkTopologyState.treePanY || 40;

  // Camada SVG de conexões Bezier suaves + trilha luminosa
  const baseEdgesSvg = layout.edges.map(e => {
    const isTrail = trailEdgeIds.has(e.id);
    const dimCls = hasTrail && !isTrail ? "topo-tree-edge-dimmed" : "";
    const strokeW = isTrail ? 3.8 : (e.strokeColor === "#f59e0b" || e.strokeColor === "#38bdf8" ? 2.4 : 1.9);
    const strokeDash = e.dashed && !isTrail ? 'stroke-dasharray="6 4"' : "";
    const portPill = e.viaPorts && e.viaPorts.length <= 26 ? `
      <g transform="translate(${e.mx}, ${e.my - 9})" class="${dimCls}">
        <rect x="${-Math.min(58, Math.round(e.viaPorts.length * 3.1 + 8))}" y="-7" width="${Math.min(116, Math.round(e.viaPorts.length * 6.2 + 16))}" height="14" rx="5" fill="#0b1324" fill-opacity="0.88" stroke="${isTrail ? '#22d3ee' : '#334155'}" stroke-width="0.9" />
        <text x="0" y="3" text-anchor="middle" fill="${isTrail ? '#67e8f9' : '#94a3b8'}" font-size="8" font-weight="700" font-family="Consolas, monospace">${topoEscapeHtml(e.viaPorts.slice(0, 18))}</text>
      </g>
    ` : "";

    if (isTrail) {
      return `
        <g>
          <path d="${e.pathD}" fill="none" stroke="#06b6d4" stroke-width="8" stroke-opacity="0.24" stroke-linecap="round" />
          <path d="${e.pathD}" fill="none" stroke="#22d3ee" stroke-width="${strokeW}" stroke-linecap="round" />
          <path d="${e.pathD}" fill="none" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round" class="topo-tree-edge-trail-pulse" />
          ${portPill}
        </g>
      `;
    }
    return `
      <g class="${dimCls}">
        <path d="${e.pathD}" fill="none" stroke="${e.strokeColor}" stroke-width="${strokeW}" stroke-opacity="0.82" stroke-linecap="round" ${strokeDash} />
        ${portPill}
      </g>
    `;
  }).join("");

  // Cards compactos posicionados com GPU translate3d
  const cardsHtml = layout.nodes.map(lNode => {
    const item = lNode.item;
    const isTrailNode = trailNodeKeys.has(lNode.key);
    const isFocusedTarget = focusedKey === lNode.key;
    const isSelected = selectedKey === lNode.key;
    const dimCls = hasTrail && !isTrailNode ? "topo-tree-card-dimmed" : "";
    const hlCls = isFocusedTarget || isTrailNode ? "topo-tree-card-highlight" : (isSelected ? "ring-2 ring-cyan-400" : "");

    const ledColor = item.status === "Offline"
      ? "bg-rose-500 shadow-[0_0_8px_#f43f5e] animate-pulse"
      : item.status === "Alerta"
      ? "bg-amber-400 shadow-[0_0_8px_#fbbf24] animate-pulse"
      : "bg-emerald-400 shadow-[0_0_6px_#34d399]";

    const cardSurface = item.kind === "company"
      ? "bg-gradient-to-br from-[#0f172a] via-[#132240] to-[#0c4a6e] text-white"
      : item.kind === "unit"
      ? (item.isMatriz
        ? "bg-gradient-to-br from-[#1f1708] to-[#111827] text-amber-50"
        : "bg-gradient-to-br from-[#082032] to-[#0f172a] text-cyan-50")
      : item.kind === "subtopology"
      ? "bg-gradient-to-br from-[#1e1038] to-[#111827] text-violet-100"
      : "bg-[#0d1526]/95 text-slate-100";

    const borderStyle = isFocusedTarget
      ? "border-color:#22d3ee; border-width:2px;"
      : `border-color:${item.accent || '#334155'}; border-width:1.5px; border-left-width:4px;`;

    const togglePosStyle = isHoriz
      ? "right:-13px; top:50%; transform:translateY(-50%);"
      : "bottom:-13px; left:50%; transform:translateX(-50%);";

    const toggleBtnHtml = lNode.hasChildren ? `
      <button
        type="button"
        onclick="toggleTopologyTreeNode('${topoEscapeHtml(lNode.key)}', event)"
        style="position:absolute; ${togglePosStyle} z-index:12;"
        class="${lNode.isCollapsed
          ? 'min-w-[26px] h-[22px] px-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 border-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.5)]'
          : 'w-[22px] h-[22px] bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-500'} rounded-full border text-[10px] font-mono font-black inline-flex items-center justify-center cursor-pointer transition-colors"
        title="${lNode.isCollapsed ? `Expandir ramo (+${lNode.hiddenCount} nó(s))` : 'Recolher ramo'}"
      >${lNode.isCollapsed ? `+${lNode.hiddenCount}` : "−"}</button>
    ` : "";

    const metaRight = item.vlan
      ? `<span class="px-1.5 py-0.2 rounded bg-slate-800/90 border border-slate-700 text-[8.5px] font-semibold text-cyan-200 truncate max-w-[92px]">${topoEscapeHtml(item.vlan)}</span>`
      : "";

    return `
      <div
        data-tree-node-key="${topoEscapeHtml(lNode.key)}"
        onclick="selectTopologyTreeVisualNode('${topoEscapeHtml(lNode.key)}', event)"
        style="position:absolute; left:0; top:0; width:${lNode.w}px; height:${lNode.h}px; transform:translate3d(${lNode.x}px, ${lNode.y}px, 0); z-index:10; ${borderStyle}"
        class="topo-tree-card rounded-xl border px-2.5 py-2 cursor-pointer select-none shadow-lg ${cardSurface} ${dimCls} ${hlCls} flex flex-col justify-between"
        title="${topoEscapeHtml(`${item.label}${item.ip ? ` (${item.ip})` : ""}${item.role ? ` — ${item.role}` : ""}`)}"
      >
        <div class="flex items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="w-2 h-2 rounded-full ${ledColor} shrink-0" title="Status: ${topoEscapeHtml(item.status || 'Online')}"></span>
            <i data-lucide="${item.icon || 'cpu'}" class="w-3.5 h-3.5 shrink-0" style="color:${item.kind === 'company' ? '#38bdf8' : item.accent};"></i>
            <span class="text-[8.5px] font-mono font-extrabold uppercase tracking-wider text-slate-300 truncate">${topoEscapeHtml(item.shortType || "ATIVO")}</span>
          </div>
          ${item.hasSubTopology ? `<span class="px-1 py-0.2 rounded bg-violet-500/25 border border-violet-400/50 text-violet-200 text-[8px] font-bold shrink-0">SUB</span>` : ""}
        </div>

        <div class="text-[11.5px] font-extrabold leading-tight truncate ${item.kind === 'company' ? 'text-white' : 'text-slate-50'}">
          ${topoEscapeHtml(item.label)}
        </div>

        <div class="flex items-center justify-between gap-1.5 min-w-0">
          <span class="text-[9.5px] font-mono text-slate-300/90 truncate">${topoEscapeHtml(item.ip || item.subtitle || "—")}</span>
          ${metaRight}
        </div>
        ${toggleBtnHtml}
      </div>
    `;
  }).join("");

  // Popover rápido ao clicar em qualquer nó (z-index 9620)
  const selectedLayoutNode = selectedKey ? layout.nodeByKey.get(selectedKey) : null;
  let popoverHtml = "";
  if (selectedLayoutNode) {
    const sn = selectedLayoutNode.item;
    const jumpOnclick = getTreeNodeJumpOnclick(sn);
    const statusPill = sn.status === "Offline"
      ? `<span class="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[9.5px] font-bold">Offline / Queda</span>`
      : sn.status === "Alerta"
      ? `<span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9.5px] font-bold">Alerta NOC</span>`
      : `<span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[9.5px] font-bold">Online${sn.liveTelemetry ? " • Telemetria" : ""}</span>`;
    const jumpLabel = sn.kind === "company"
      ? "Abrir Visão Global"
      : sn.kind === "unit"
      ? `Abrir Mapa da ${sn.isMatriz ? "Matriz" : "Obra"}`
      : sn.kind === "subtopology"
      ? "Abrir Sub-Topologia Interna"
      : (sn.hasSubTopology ? "Ir ao Mapa Local / Sub-Topologia" : "Ir ao Mapa Local & Editar");

    popoverHtml = `
      <div data-tree-hud="true" style="position:absolute; left:16px; bottom:16px; z-index:9620; width:340px; max-width:calc(100% - 32px);" class="rounded-2xl bg-[#0b1324]/96 backdrop-blur-md border border-cyan-500/40 shadow-2xl text-slate-100 p-3.5 space-y-2.5">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style="background:${sn.accent}22; border:1px solid ${sn.accent}66;">
              <i data-lucide="${sn.icon || 'cpu'}" class="w-4 h-4" style="color:${sn.accent};"></i>
            </div>
            <div class="min-w-0">
              <div class="text-xs font-extrabold text-white truncate">${topoEscapeHtml(sn.label)}</div>
              <div class="text-[10px] font-mono text-cyan-300 truncate">${topoEscapeHtml([sn.shortType, sn.ip].filter(Boolean).join(" • "))}</div>
            </div>
          </div>
          <button type="button" onclick="closeTopologyTreePopover(event)" class="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0" title="Fechar resumo">
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
          </button>
        </div>

        <div class="text-[10px] text-slate-400 bg-slate-900/80 border border-slate-800 rounded-lg px-2 py-1 truncate" title="${topoEscapeHtml((sn.pathLabels || []).join(' › '))}">
          <span class="text-slate-500">Caminho:</span> ${topoEscapeHtml((sn.pathLabels || []).join(" › "))}
        </div>

        <div class="flex items-center gap-1.5 flex-wrap">
          ${statusPill}
          ${sn.vlan ? `<span class="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 text-[9.5px] font-semibold">${topoEscapeHtml(sn.vlan)}</span>` : ""}
          ${sn.portsCount ? `<span class="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-[9.5px] font-mono">${sn.portsInUse || 0}/${sn.portsCount} portas</span>` : ""}
          ${selectedLayoutNode.hasChildren ? `<span class="px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300 border border-slate-700 text-[9.5px] font-mono">${sn.descendantCount || 0} ramo(s)</span>` : ""}
        </div>

        ${(sn.role || sn.feeds || sn.viaPorts || sn.subtitle) ? `
          <div class="text-[10.5px] text-slate-300 space-y-1 bg-slate-900/60 rounded-xl p-2 border border-slate-800/90">
            ${sn.role ? `<div><span class="text-slate-400">Função:</span> <strong class="text-slate-100">${topoEscapeHtml(sn.role)}</strong></div>` : ""}
            ${sn.feeds ? `<div><span class="text-slate-400">Atende:</span> ${topoEscapeHtml(sn.feeds)}</div>` : ""}
            ${sn.viaPorts ? `<div><span class="text-slate-400">Conexão:</span> <span class="font-mono text-cyan-300">${topoEscapeHtml(sn.viaPorts)}</span></div>` : ""}
            ${sn.subtitle && sn.kind !== "company" ? `<div>${topoEscapeHtml(sn.subtitle)}</div>` : ""}
          </div>
        ` : ""}

        <div class="flex items-center gap-1.5 pt-0.5">
          <button type="button" onclick="${jumpOnclick}" class="flex-1 px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-md">
            <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
            <span>${jumpLabel}</span>
          </button>
          <button type="button" onclick="highlightTopologyTreeNodeTrail('${topoEscapeHtml(sn.key)}', true)" class="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-[10.5px] font-bold cursor-pointer" title="Destacar trilha desde a raiz e centralizar">
            <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
          </button>
          ${selectedLayoutNode.hasChildren ? `
            <button type="button" onclick="toggleTopologyTreeNode('${topoEscapeHtml(sn.key)}', event)" class="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[10.5px] font-bold cursor-pointer" title="${selectedLayoutNode.isCollapsed ? 'Expandir ramo' : 'Recolher ramo'}">
              <i data-lucide="${selectedLayoutNode.isCollapsed ? 'unfold-vertical' : 'fold-vertical'}" class="w-3.5 h-3.5"></i>
            </button>
          ` : ""}
        </div>
      </div>
    `;
  }

  // Banner discreto quando há trilha luminosa ativa
  const trailBannerHtml = hasTrail ? `
    <div data-tree-hud="true" style="position:absolute; top:12px; left:16px; z-index:40;" class="px-3 py-1.5 rounded-xl bg-cyan-950/90 border border-cyan-400/50 text-cyan-100 text-[11px] font-semibold flex items-center gap-2 shadow-lg backdrop-blur-sm">
      <span class="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
      <span>Trilha destacada da raiz até o ativo selecionado</span>
      <button type="button" onclick="clearTopologyTreeHighlight()" class="px-1.5 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 text-[10px] font-bold cursor-pointer">Limpar</button>
    </div>
  ` : "";

  const viewportHeightStyle = NetworkTopologyState.isFullscreen
    ? "flex:1; min-height:0; height:100%;"
    : "height:720px;";

  return `
    <div
      id="topo-tree-viewport"
      onmousedown="startTopologyTreePan(event)"
      onwheel="handleTopologyTreeWheel(event)"
      style="position:relative; ${viewportHeightStyle} overflow:hidden; background-color:#070d19; background-image:radial-gradient(rgba(56,189,248,0.16) 1px, transparent 1px); background-size:24px 24px; background-position:${panX}px ${panY}px;"
      class="w-full cursor-grab select-none"
    >
      <div
        id="topo-tree-stage"
        style="position:absolute; left:0; top:0; width:${layout.width}px; height:${layout.height}px; transform-origin:0 0; transform:translate3d(${panX}px, ${panY}px, 0) scale(${zoom});"
      >
        <svg
          width="${layout.width}"
          height="${layout.height}"
          viewBox="0 0 ${layout.width} ${layout.height}"
          style="position:absolute; left:0; top:0; pointer-events:none; overflow:visible;"
        >
          ${baseEdgesSvg}
        </svg>
        ${cardsHtml}
      </div>

      ${trailBannerHtml}
      ${popoverHtml}

      <!-- Controles Flutuantes de Zoom / Fit (Canto Inferior Direito) -->
      <div data-tree-hud="true" style="position:absolute; right:16px; bottom:16px; z-index:45;" class="flex items-center gap-1.5 bg-[#0b1324]/92 backdrop-blur-md border border-slate-700/80 rounded-2xl px-2.5 py-1.5 shadow-2xl text-slate-200">
        <span class="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono text-slate-400 pr-1.5 border-r border-slate-700">
          <span>${layout.totalVisibleNodes} nós${layout.totalHiddenNodes > 0 ? ` (+${layout.totalHiddenNodes} ocultos)` : ""}</span>
        </span>
        <button type="button" onclick="zoomTopologyTree(-0.15)" class="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm inline-flex items-center justify-center cursor-pointer" title="Diminuir Zoom">−</button>
        <span id="topo-tree-zoom-pct" class="min-w-[42px] text-center font-mono text-[11px] font-bold text-cyan-300">${Math.round(zoom * 100)}%</span>
        <button type="button" onclick="zoomTopologyTree(0.15)" class="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm inline-flex items-center justify-center cursor-pointer" title="Aumentar Zoom">+</button>
        <button type="button" onclick="fitTopologyTreeToScreen()" class="px-2.5 h-7 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer ml-0.5" title="Ajustar toda a árvore na tela">
          <i data-lucide="maximize" class="w-3 h-3"></i>
          <span>Fit</span>
        </button>
      </div>
    </div>
  `;
}

function renderFullTopologyTreeViewMarkup() {
  const fullTree = buildCompleteCompanyNetworkTree();
  const displayMode = NetworkTopologyState.treeDisplayMode === "list" ? "list" : "visual";
  const orientation = NetworkTopologyState.treeOrientation === "vertical" ? "vertical" : "horizontal";
  const query = (NetworkTopologyState.treeSearch || "").trim();
  const searchMatches = query ? searchTopologyTreeMatches(fullTree, query) : [];
  const showDropdown = displayMode === "visual" && Boolean(query) && Boolean(NetworkTopologyState.treeSearchDropdownOpen);

  const searchDropdownHtml = showDropdown ? `
    <div data-tree-hud="true" style="position:absolute; top:calc(100% + 6px); left:0; z-index:9660; width:340px; max-width:90vw; max-height:320px; overflow-y:auto;" class="rounded-xl bg-[#0b1324] border border-cyan-500/40 shadow-2xl divide-y divide-slate-800 text-left">
      ${searchMatches.length === 0 ? `
        <div class="px-3 py-3 text-[11px] text-slate-400">Nenhum equipamento encontrado para "<strong>${topoEscapeHtml(query)}</strong>".</div>
      ` : searchMatches.map(m => `
        <button
          type="button"
          onclick="highlightTopologyTreeNodeTrail('${topoEscapeHtml(m.key)}', true)"
          class="w-full px-3 py-2 hover:bg-cyan-500/15 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5">
              <i data-lucide="${m.node.icon || 'cpu'}" class="w-3.5 h-3.5 shrink-0" style="color:${m.node.accent || '#38bdf8'};"></i>
              <span class="text-[11.5px] font-bold text-white truncate">${topoEscapeHtml(m.node.label)}</span>
              <span class="text-[9.5px] font-mono text-cyan-300 shrink-0">${topoEscapeHtml(m.node.ip || "")}</span>
            </div>
            <div class="text-[9.5px] text-slate-400 truncate mt-0.5">${topoEscapeHtml((m.node.pathLabels || []).join(" › "))}</div>
          </div>
          <span class="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200 text-[9px] font-bold shrink-0">Focar</span>
        </button>
      `).join("")}
    </div>
  ` : "";

  const headerBar = `
    <div class="px-3.5 py-2.5 bg-slate-950 text-white flex flex-col xl:flex-row xl:items-center justify-between gap-2 shrink-0 border-b border-slate-800">
      <div class="flex items-center gap-2 flex-wrap">
        <button type="button" onclick="closeFullTopologyTreeView()" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="arrow-left" class="w-3.5 h-3.5 text-cyan-300"></i>
          <span>Voltar</span>
        </button>
        <div>
          <div class="text-xs sm:text-sm font-extrabold flex items-center gap-1.5 flex-wrap">
            <i data-lucide="git-fork" class="w-4 h-4 text-cyan-400"></i>
            <span>Árvore Completa da Rede — AC Engenharia</span>
            <span class="px-1.5 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-[10px]">${fullTree.descendantCount || 0} nós</span>
          </div>
          <div class="text-[10px] text-slate-400 hidden sm:block">Grafo hierárquico completo (Raiz → Matriz &amp; Obras → Links → MikroTiks → Switches → Sub-Topologias). Arraste para navegar, use o scroll para zoom.</div>
        </div>
      </div>

      <div class="flex items-center gap-1.5 flex-wrap">
        <!-- Seletor discreto [Árvore Visual | Lista] -->
        <div class="inline-flex items-center rounded-lg bg-slate-900 border border-slate-700 p-0.5 text-[10.5px] font-bold">
          <button type="button" onclick="setTopologyTreeDisplayMode('visual')" class="px-2 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors ${displayMode === 'visual' ? 'bg-cyan-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'}">
            <i data-lucide="network" class="w-3 h-3"></i>
            <span>Árvore Visual</span>
          </button>
          <button type="button" onclick="setTopologyTreeDisplayMode('list')" class="px-2 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors ${displayMode === 'list' ? 'bg-cyan-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'}">
            <i data-lucide="list-tree" class="w-3 h-3"></i>
            <span>Lista</span>
          </button>
        </div>

        ${displayMode === "visual" ? `
          <button type="button" onclick="toggleTopologyTreeOrientation()" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer" title="Alternar orientação do grafo">
            <i data-lucide="${orientation === 'horizontal' ? 'arrow-right-from-line' : 'arrow-down-from-line'}" class="w-3.5 h-3.5 text-cyan-400"></i>
            <span>${orientation === "horizontal" ? "Horizontal (→)" : "Vertical (↓)"}</span>
          </button>
        ` : ""}

        <!-- Busca com foco automático -->
        <div style="position:relative;" class="flex items-center">
          <input
            id="topo-tree-search-input"
            type="text"
            value="${topoEscapeHtml(query)}"
            oninput="setTopologyTreeSearch(this.value)"
            onkeydown="handleTopologyTreeSearchKeydown(event)"
            onfocus="if(this.value.trim() && !NetworkTopologyState.treeSearchDropdownOpen){ NetworkTopologyState.treeSearchDropdownOpen=true; renderNetworkTopologyWorkspace(); setTimeout(()=>{const i=document.getElementById('topo-tree-search-input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},0); }"
            placeholder="Buscar ativo, IP ou VLAN..."
            class="bg-slate-800 border border-slate-700 rounded-lg pl-2.5 pr-7 py-1.5 text-xs text-white placeholder-slate-400 w-48 focus:outline-none focus:border-cyan-400"
          />
          ${query ? `
            <button type="button" onclick="clearTopologyTreeHighlight()" class="absolute right-1.5 text-slate-400 hover:text-white cursor-pointer" title="Limpar busca">
              <i data-lucide="x" class="w-3.5 h-3.5"></i>
            </button>
          ` : `<i data-lucide="search" class="w-3.5 h-3.5 text-slate-400 absolute right-2 pointer-events-none"></i>`}
          ${searchDropdownHtml}
        </div>

        <button type="button" onclick="expandAllTopologyTree()" class="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-[10.5px] font-bold cursor-pointer" title="Expandir toda a árvore">Expandir Tudo</button>
        <button type="button" onclick="collapseAllTopologyTree()" class="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-[10.5px] font-bold cursor-pointer" title="Recolher para Matriz e Obras">Recolher Unidades</button>

        ${displayMode === "visual" ? `
          <button type="button" onclick="fitTopologyTreeToScreen()" class="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer" title="Ajustar toda a árvore à tela">
            <i data-lucide="maximize" class="w-3 h-3"></i>
            <span>Fit</span>
          </button>
        ` : ""}

        <button type="button" onclick="exportTopologyTreePNG()" class="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer">
          <i data-lucide="image" class="w-3.5 h-3.5"></i>
          <span>PNG</span>
        </button>
        <button type="button" onclick="exportTopologyTreePDF()" class="px-2.5 py-1.5 rounded-lg bg-[#004b93] hover:bg-[#0284c7] text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer">
          <i data-lucide="file-check-2" class="w-3.5 h-3.5"></i>
          <span>PDF</span>
        </button>
        <button type="button" onclick="toggleTopologyFullscreen()" class="px-2.5 py-1.5 rounded-lg ${NetworkTopologyState.isFullscreen ? 'bg-rose-600 hover:bg-rose-500' : 'bg-slate-800 hover:bg-slate-700 border border-slate-700'} text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer">
          <i data-lucide="${NetworkTopologyState.isFullscreen ? 'minimize-2' : 'maximize-2'}" class="w-3.5 h-3.5"></i>
          <span>${NetworkTopologyState.isFullscreen ? 'Sair (ESC)' : 'Tela Cheia'}</span>
        </button>
      </div>
    </div>
  `;

  let bodyMarkup = "";
  if (displayMode === "visual") {
    bodyMarkup = renderVisualTreeCanvasMarkup(fullTree);
  } else {
    const filteredTree = query ? filterTopologyTree(fullTree, query) : fullTree;
    const forceExpand = Boolean(query);
    const listContent = filteredTree
      ? renderTreeBranchHtml(filteredTree, 0, forceExpand)
      : `<div class="p-8 text-center text-slate-500 text-xs">Nenhum ativo ou setor encontrado para "<strong>${topoEscapeHtml(query)}</strong>".</div>`;
    bodyMarkup = NetworkTopologyState.isFullscreen
      ? `<div style="flex:1; min-height:0; overflow-y:auto; padding:16px 20px 32px 20px;" class="bg-slate-100">${listContent}</div>`
      : `<div class="p-4 bg-slate-50/70 max-h-[740px] overflow-y-auto">${listContent}</div>`;
  }

  if (NetworkTopologyState.isFullscreen) {
    return `
      <div data-topo-fs-shell="true" style="position:fixed; inset:0; z-index:9000; width:100vw; height:100vh; display:flex; flex-direction:column;" class="bg-[#070d19] overflow-hidden">
        ${headerBar}
        ${bodyMarkup}
      </div>
    `;
  }

  return `
    <div class="card-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
      ${headerBar}
      ${bodyMarkup}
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
  const dpr = (typeof window !== "undefined" && window.devicePixelRatio) || 2;
  let scale = Math.max(2, Math.min(3, Math.ceil(dpr)));
  const maxDim = Math.max(width, height);
  if (maxDim * scale > 10500) scale = 2;
  if (maxDim * scale > 12000) scale = Number(Math.max(1.25, 11500 / maxDim).toFixed(2));
  const safeScale = scale;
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
// 4. EXPORTAÇÃO DA ÁRVORE VISUAL GIGANTE (BOUNDING BOX COMPLETO 2x/3x PNG & PDF A4)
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

function buildVisualTreeSvg(options = {}) {
  const root = options.root || buildCompleteCompanyNetworkTree();
  const orientation = options.orientation || (NetworkTopologyState.treeOrientation === "vertical" ? "vertical" : "horizontal");
  const collapsedIds = options.useCurrentCollapse ? (NetworkTopologyState.treeCollapsedIds || {}) : {};
  const includeBanner = options.includeBanner !== false;
  const pad = typeof options.padding === "number" ? options.padding : 42;
  const layout = computeVisualTreeLayout(root, orientation, collapsedIds);

  const bannerH = includeBanner ? 72 : 0;
  const contentMinX = layout.minX;
  const contentMinY = layout.minY;
  const contentW = Math.max(820, layout.maxX - layout.minX);
  const contentH = Math.max(480, layout.maxY - layout.minY);
  const totalW = Math.ceil(contentW + pad * 2);
  const totalH = Math.ceil(bannerH + contentH + pad * 2);
  const offsetX = Math.round(pad - contentMinX);
  const offsetY = Math.round(bannerH + pad - contentMinY);
  const emittedAt = topoFormatTimestampPtBr();
  const orientLabel = orientation === "vertical" ? "Vertical (Cima → Baixo)" : "Horizontal (Esquerda → Direita)";

  const edgesSvg = layout.edges.map(e => {
    const strokeW = (e.strokeColor === "#f59e0b" || e.strokeColor === "#38bdf8") ? 2.4 : 1.8;
    const strokeDash = e.dashed ? 'stroke-dasharray="6 4"' : "";
    const pill = e.viaPorts && e.viaPorts.length <= 24 ? `
      <g transform="translate(${e.mx}, ${e.my - 9})">
        <rect x="${-Math.min(54, Math.round(e.viaPorts.length * 3 + 7))}" y="-7" width="${Math.min(108, Math.round(e.viaPorts.length * 6 + 14))}" height="14" rx="5" fill="#0b1324" stroke="#334155" stroke-width="0.9" />
        <text x="0" y="3" text-anchor="middle" fill="#94a3b8" font-size="8" font-weight="700" font-family="Consolas, monospace">${topoEscapeHtml(e.viaPorts.slice(0, 18))}</text>
      </g>
    ` : "";
    return `
      <g>
        <path d="${e.pathD}" fill="none" stroke="${e.strokeColor}" stroke-width="${strokeW}" stroke-opacity="0.88" stroke-linecap="round" ${strokeDash} />
        ${pill}
      </g>
    `;
  }).join("");

  const nodesSvg = layout.nodes.map(lNode => {
    const item = lNode.item;
    const ledColor = item.status === "Offline" ? "#f43f5e" : item.status === "Alerta" ? "#fbbf24" : "#34d399";
    const fill = item.kind === "company"
      ? "#0f294a"
      : item.kind === "unit"
      ? (item.isMatriz ? "#231a0a" : "#0b2438")
      : item.kind === "subtopology"
      ? "#20133d"
      : "#101a2f";
    const accent = item.accent || "#38bdf8";
    const titleStr = (item.label || "Ativo").slice(0, 26);
    const ipStr = (item.ip || item.subtitle || "—").slice(0, 22);
    const vlanStr = (item.vlan || "").slice(0, 14);
    const collapseBadge = lNode.isCollapsed ? `
      <g transform="translate(${orientation === "vertical" ? Math.round(lNode.x + lNode.w / 2) : (lNode.x + lNode.w)}, ${orientation === "vertical" ? (lNode.y + lNode.h) : Math.round(lNode.y + lNode.h / 2)})">
        <rect x="-15" y="-10" width="30" height="20" rx="10" fill="#06b6d4" stroke="#a5f3fc" stroke-width="1.2" />
        <text x="0" y="3.5" text-anchor="middle" fill="#04101d" font-size="9" font-weight="900" font-family="Consolas, monospace">+${lNode.hiddenCount}</text>
      </g>
    ` : "";

    return `
      <g>
        <rect x="${lNode.x}" y="${lNode.y}" width="${lNode.w}" height="${lNode.h}" rx="10" fill="${fill}" stroke="${accent}" stroke-width="1.6" />
        <rect x="${lNode.x}" y="${lNode.y + 4}" width="4" height="${lNode.h - 8}" rx="2" fill="${accent}" />
        <circle cx="${lNode.x + 15}" cy="${lNode.y + 15}" r="4" fill="${ledColor}" />
        <text x="${lNode.x + 25}" y="${lNode.y + 18}" fill="#94a3b8" font-size="8.2" font-weight="800" font-family="Consolas, monospace">${topoEscapeHtml((item.shortType || "ATIVO").toUpperCase().slice(0, 18))}</text>
        ${item.hasSubTopology ? `<rect x="${lNode.x + lNode.w - 34}" y="${lNode.y + 8}" width="26" height="13" rx="4" fill="#4c1d95" stroke="#a78bfa" stroke-width="0.8" /><text x="${lNode.x + lNode.w - 21}" y="${lNode.y + 17}" text-anchor="middle" fill="#ddd6fe" font-size="7.5" font-weight="800" font-family="Segoe UI, Arial, sans-serif">SUB</text>` : ""}
        <text x="${lNode.x + 12}" y="${lNode.y + 39}" fill="#f8fafc" font-size="11.5" font-weight="800" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml(titleStr)}</text>
        <text x="${lNode.x + 12}" y="${lNode.y + lNode.h - 11}" fill="#cbd5e1" font-size="9" font-family="Consolas, monospace">${topoEscapeHtml(ipStr)}</text>
        ${vlanStr ? `<text x="${lNode.x + lNode.w - 10}" y="${lNode.y + lNode.h - 11}" text-anchor="end" fill="#67e8f9" font-size="8.2" font-weight="700" font-family="Segoe UI, Arial, sans-serif">${topoEscapeHtml(vlanStr)}</text>` : ""}
        ${collapseBadge}
      </g>
    `;
  }).join("");

  const bannerSvg = includeBanner ? `
    <rect x="0" y="0" width="${totalW}" height="${bannerH}" fill="#070d19" />
    <line x1="0" y1="${bannerH}" x2="${totalW}" y2="${bannerH}" stroke="#0891b2" stroke-width="2" />
    <text x="28" y="30" fill="#ffffff" font-size="18" font-weight="900" font-family="Segoe UI, Arial, sans-serif">AC GUARD · ÁRVORE TOPOLÓGICA COMPLETA DA REDE — AC ENGENHARIA</text>
    <text x="28" y="52" fill="#94a3b8" font-size="11" font-family="Segoe UI, Arial, sans-serif">Grafo Hierárquico Completo (${orientLabel}) • ${layout.totalVisibleNodes} nó(s) mapeado(s) • Emitido em ${topoEscapeHtml(emittedAt)}</text>
  ` : "";

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">
      <defs>
        <pattern id="treeExportDots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#38bdf8" fill-opacity="0.18" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#070d19" />
      <rect x="0" y="${bannerH}" width="${totalW}" height="${totalH - bannerH}" fill="url(#treeExportDots)" />
      ${bannerSvg}
      <g transform="translate(${offsetX}, ${offsetY})">
        ${edgesSvg}
        ${nodesSvg}
      </g>
    </svg>
  `;

  return { svg, width: totalW, height: totalH, layout, root };
}

function exportTopologyTreePNG() {
  const root = buildCompleteCompanyNetworkTree();
  const orientation = NetworkTopologyState.treeOrientation === "vertical" ? "vertical" : "horizontal";
  // Captura o bounding box completo da árvore visual (respeitando ramos visíveis atuais se estiver em modo visual, ou toda a árvore expandida)
  const useCurrentCollapse = NetworkTopologyState.treeDisplayMode !== "list" && Object.values(NetworkTopologyState.treeCollapsedIds || {}).some(Boolean);
  const { svg, width, height } = buildVisualTreeSvg({
    root,
    orientation,
    useCurrentCollapse,
    includeBanner: true,
    padding: 44
  });
  const filename = `Topologia_AC-Engenharia_Arvore-Visual_${orientation === "vertical" ? "Vertical" : "Horizontal"}_${topoTodayIsoDate()}.png`;
  downloadSvgAsHighResPng(svg, width, height, filename);
}

async function exportTopologyTreePDF() {
  const root = buildCompleteCompanyNetworkTree();
  const orientation = NetworkTopologyState.treeOrientation === "vertical" ? "vertical" : "horizontal";
  const rows = flattenExpandedTreeForExport(root);
  const emittedAt = topoFormatTimestampPtBr();
  const issuer = topoGetCurrentIssuerName();
  const sha256 = await computeTopologySha256(JSON.stringify(root));

  // Gera SVG vetorial de altíssima nitidez do bounding box completo da árvore visual gigante (sem cortes)
  const { svg: visualTreeSvg } = buildVisualTreeSvg({
    root,
    orientation,
    useCurrentCollapse: false,
    includeBanner: false,
    padding: 34
  });

  const treeHtml = rows.map(({ node, depth }) => {
    const ledColor = node.status === "Offline" ? "#e11d48" : node.status === "Alerta" ? "#f59e0b" : "#10b981";
    const bg = node.kind === "company" ? "#0f172a" : node.kind === "unit" ? (node.isMatriz ? "#fffbeb" : "#ecfeff") : node.kind === "subtopology" ? "#f5f3ff" : "#ffffff";
    const fg = node.kind === "company" ? "#ffffff" : "#0f172a";
    const muted = node.kind === "company" ? "#cbd5e1" : "#475569";
    return `
      <div class="tree-node" style="margin-left:${depth * 16}px; background:${bg}; color:${fg}; border-left:4px solid ${node.accent || '#004b93'};">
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
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; font-size: 8.4pt; background: #ffffff; }
    .toolbar { position: sticky; top: 0; z-index: 20; background: linear-gradient(135deg, #070d19 0%, #0d1b33 70%, #0891b2 100%); color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(56,189,248,0.25); }
    .toolbar button { background: #06b6d4; color: #04101d; border: 0; border-radius: 6px; padding: 7px 14px; font-weight: 800; cursor: pointer; }
    .page-visual { padding: 10px 14px; page-break-after: always; break-after: page; }
    .page-list { padding: 10px 14px; }
    .hdr { border-bottom: 2.5px solid #0891b2; padding-bottom: 6px; margin-bottom: 8px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .hdr-left { display: flex; align-items: center; gap: 10px; }
    .brand { font-size: 13pt; font-weight: 900; color: #070d19; }
    .brand span { color: #0891b2; }
    .sub { font-size: 8.1pt; color: #475569; margin-top: 2px; }
    .meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 5px 8px; margin-bottom: 8px; font-size: 7.7pt; }
    .diagram-frame { background: #070d19; border: 1.5px solid #0e7490; border-radius: 10px; padding: 8px; overflow: hidden; display: flex; align-items: center; justify-content: center; }
    .diagram-frame svg { width: 100%; height: auto; max-height: 138mm; display: block; }
    .sha { background: #070d19; color: #e2e8f0; border-radius: 5px; padding: 5px 8px; font-family: Consolas, monospace; font-size: 6.9pt; margin-top: 8px; display: flex; justify-content: space-between; gap: 10px; }
    .sec-title { font-size: 10.5pt; font-weight: 900; color: #070d19; border-left: 4px solid #0891b2; padding-left: 8px; margin: 4px 0 8px 0; }
    .tree-node { border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px 8px; margin-bottom: 4px; page-break-inside: avoid; break-inside: avoid; }
    .tn-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .tn-left { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .dot { width: 7px; height: 7px; border-radius: 99px; display: inline-block; flex-shrink: 0; }
    .badge { font-size: 6.6pt; font-family: Consolas, monospace; font-weight: 700; padding: 1px 5px; border-radius: 4px; background: rgba(148,163,184,0.22); }
    .mono { font-family: Consolas, monospace; font-size: 7.2pt; }
    .tn-sub { font-size: 7.2pt; margin-top: 2px; padding-left: 13px; }
    @media print { .toolbar { display: none !important; } .page-visual, .page-list { padding: 0; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>AC Guard · ÁRVORE TOPOLÓGICA VISUAL COMPLETA</strong> (${rows.length} nós mapeados • Paisagem A4 + Inventário)</span>
    <button onclick="window.print()">Imprimir / Salvar PDF (A4 Paisagem)</button>
  </div>

  <!-- PÁGINA 1: GRAFO VISUAL GIGANTE COMPLETO (VETORIAL SEM CORTES) -->
  <div class="page-visual">
    <div class="hdr">
      <div class="hdr-left">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="34" height="34" fill="none"><path d="M64 11C83.5 18.8 99.5 22.5 110 23.5V61C110 90 90 111 64 120C38 111 18 90 18 61V23.5C28.5 22.5 44.5 18.8 64 11Z" fill="#070e1c"/><path d="M47 16.5C36.5 20.4 26 22.5 18 23.5V61C18 90 38 111 64 120C90 111 110 90 110 61V23.5C102 22.5 91.5 20.4 81 16.5" stroke="#06b6d4" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="64" cy="14" r="6" fill="#22d3ee"/><path d="M30.5 84L45.8 42H54.8L70 84H60.6L57.4 74.5H43.1L39.9 84H30.5ZM45.6 66.8H54.9L50.25 52.8L45.6 66.8Z" fill="#ffffff"/><path d="M97.2 55.2C94.9 51.2 91.2 49 86.4 49C78.9 49 74 54.8 74 63.2C74 71.7 78.9 77.5 86.6 77.5C91.4 77.5 95 75.3 97.3 71.3L104.7 76.2C100.9 82.4 94.7 85.8 86.3 85.8C73.5 85.8 64.8 76.6 64.8 63.2C64.8 49.9 73.6 40.7 86.4 40.7C94.6 40.7 100.8 44 104.6 50.1L97.2 55.2Z" fill="#22d3ee"/></svg>
        <div>
          <div class="brand">AC <span>Guard</span> · ÁRVORE TOPOLÓGICA COMPLETA DE INFRAESTRUTURA</div>
          <div class="sub">AC Engenharia · SGSI &amp; Governança Cibernética — Grafo Hierárquico Unificado (Matriz, Obras, Links &amp; Sub-Topologias)</div>
        </div>
      </div>
      <div class="mono" style="text-align:right;color:#475569;">Orientação: ${orientation === "vertical" ? "Vertical" : "Horizontal"}<br/>${rows.length} nó(s)</div>
    </div>
    <div class="meta">
      <div><strong>Escopo:</strong> AC Engenharia (Matriz &amp; Todas as Obras)</div>
      <div><strong>Usuário Emissor:</strong> ${topoEscapeHtml(issuer)}</div>
      <div><strong>Emissão:</strong> ${topoEscapeHtml(emittedAt)}</div>
    </div>
    <div class="diagram-frame">
      ${visualTreeSvg}
    </div>
    <div class="sha">
      <span><strong>HASH FORENSE SHA-256:</strong> ${sha256}</span>
      <span>AC GUARD · ISO/IEC 27001 &amp; LGPD</span>
    </div>
  </div>

  <!-- PÁGINA 2+: ANEXO HIERÁRQUICO DETALHADO -->
  <div class="page-list">
    <div class="sec-title">Anexo Estruturado — Inventário Hierárquico Completo (${rows.length} nós)</div>
    ${treeHtml}
    <div class="sha">
      <span><strong>INTEGRIDADE FORENSE (SHA-256):</strong> ${sha256}</span>
      <span>AC ENGENHARIA · SGSI</span>
    </div>
  </div>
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
window.computeVisualTreeLayout = computeVisualTreeLayout;
window.searchTopologyTreeMatches = searchTopologyTreeMatches;
window.getTreeHighlightPathSet = getTreeHighlightPathSet;
window.renderFullTopologyTreeViewMarkup = renderFullTopologyTreeViewMarkup;
window.setTopologyTreeDisplayMode = setTopologyTreeDisplayMode;
window.toggleTopologyTreeOrientation = toggleTopologyTreeOrientation;
window.selectTopologyTreeVisualNode = selectTopologyTreeVisualNode;
window.closeTopologyTreePopover = closeTopologyTreePopover;
window.highlightTopologyTreeNodeTrail = highlightTopologyTreeNodeTrail;
window.clearTopologyTreeHighlight = clearTopologyTreeHighlight;
window.handleTopologyTreeSearchKeydown = handleTopologyTreeSearchKeydown;
window.startTopologyTreePan = startTopologyTreePan;
window.handleTopologyTreeWheel = handleTopologyTreeWheel;
window.zoomTopologyTree = zoomTopologyTree;
window.fitTopologyTreeToScreen = fitTopologyTreeToScreen;
window.focusTopologyTreeNode = focusTopologyTreeNode;
window.applyTopologyTreeTransform = applyTopologyTreeTransform;
window.toggleTopologyTreeNode = toggleTopologyTreeNode;
window.expandAllTopologyTree = expandAllTopologyTree;
window.collapseAllTopologyTree = collapseAllTopologyTree;
window.setTopologyTreeSearch = setTopologyTreeSearch;
window.buildVisualTreeSvg = buildVisualTreeSvg;
window.buildRichUnitDiagramSvg = buildRichUnitDiagramSvg;
window.buildGlobalMacroDiagramSvg = buildGlobalMacroDiagramSvg;
window.computeTopologySha256 = computeTopologySha256;
window.exportTopologyPNG = exportTopologyPNG;
window.exportTopologyAuditPDF = exportTopologyAuditPDF;
window.exportTopologyTreePNG = exportTopologyTreePNG;
window.exportTopologyTreePDF = exportTopologyTreePDF;
