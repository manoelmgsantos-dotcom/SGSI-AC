/**
 * network-topology.js - Mapeador Visual Interativo de Topologia de Rede (Estilo Packet Tracer)
 * AC Engenharia - SGSI & CyberGRC Enterprise Platform
 * Padrão Arquitetural: MikroTik (VPN WireGuard) + Switches Gerenciáveis PoE + 4 VLANs
 * (Corporativa, Visitantes, CFTV, Catracas) + Observabilidade (Zabbix NOC, Wazuh SIEM, Bitdefender GravityZone XDR/EDR)
 */

const TOPOLOGY_STORAGE_KEY = "AC_ENGENHARIA_TOPOLOGY_V1";

const TOPOLOGY_NODE_TYPES = {
  isp: {
    label: "Link WAN / ISP",
    short: "WAN / ISP",
    icon: "globe",
    bg: "#fff7ed",
    border: "#ea580c",
    text: "#9a3412",
    defaultModel: "Fibra Dedicada / Starlink",
    defaultVlan: "WAN / Internet",
    defaultIp: "DHCP / IP Fixo"
  },
  mikrotik: {
    label: "MikroTik (WireGuard)",
    short: "MikroTik WG",
    icon: "router",
    bg: "#ecfeff",
    border: "#0891b2",
    text: "#155e75",
    defaultModel: "MikroTik RouterOS (WireGuard VPN)",
    defaultVlan: "Trunk (Todas as VLANs)",
    defaultIp: "10.10.0.1/24"
  },
  switch_poe: {
    label: "Switch Gerenciável PoE",
    short: "Switch PoE",
    icon: "network",
    bg: "#eff6ff",
    border: "#004b93",
    text: "#00356b",
    defaultModel: "Switch L2/L3 Gerenciável PoE+ 24P",
    defaultVlan: "802.1Q Trunk (Corp/Vis/CFTV/Catracas)",
    defaultIp: "10.10.0.2/24"
  },
  ap: {
    label: "Access Point Wi-Fi",
    short: "AP Wi-Fi",
    icon: "wifi",
    bg: "#fefce8",
    border: "#ca8a04",
    text: "#854d0e",
    defaultModel: "AP Corporativo PoE Dual-Band",
    defaultVlan: "VLAN Corporativa + VLAN Visitantes",
    defaultIp: "10.10.10.10/24"
  },
  server: {
    label: "Servidor / NOC / SIEM",
    short: "Servidor",
    icon: "server",
    bg: "#eef2ff",
    border: "#4f46e5",
    text: "#312e81",
    defaultModel: "Servidor Virtual / Zabbix + Wazuh + AD",
    defaultVlan: "VLAN Corporativa",
    defaultIp: "10.10.10.5/24"
  },
  cftv: {
    label: "CFTV / NVR / Câmera",
    short: "CFTV / NVR",
    icon: "video",
    bg: "#f5f3ff",
    border: "#7c3aed",
    text: "#4c1d95",
    defaultModel: "NVR + Câmeras IP PoE",
    defaultVlan: "VLAN CFTV",
    defaultIp: "10.10.30.10/24"
  },
  catraca: {
    label: "Catraca Facial (NR-18)",
    short: "Catraca",
    icon: "scan-face",
    bg: "#ecfdf5",
    border: "#059669",
    text: "#065f46",
    defaultModel: "Catraca Biométrica Facial PoE/ISAPI",
    defaultVlan: "VLAN Catracas",
    defaultIp: "10.10.40.10/24"
  },
  endpoint: {
    label: "Estação / Notebook",
    short: "Endpoint",
    icon: "laptop",
    bg: "#f8fafc",
    border: "#475569",
    text: "#1e293b",
    defaultModel: "Notebook Engenharia (Bitdefender XDR)",
    defaultVlan: "VLAN Corporativa",
    defaultIp: "10.10.10.50/24"
  }
};

const TOPOLOGY_LINK_TYPES = {
  corp: { label: "VLAN Corporativa", color: "#2563eb", dash: "" },
  visitantes: { label: "VLAN Visitantes", color: "#d97706", dash: "6,4" },
  cftv: { label: "VLAN CFTV", color: "#7c3aed", dash: "" },
  catracas: { label: "VLAN Catracas", color: "#059669", dash: "" },
  wireguard: { label: "Túnel VPN WireGuard", color: "#0891b2", dash: "8,4" },
  trunk_poe: { label: "Trunk 802.1Q / PoE+", color: "#334155", dash: "" },
  wan: { label: "Link WAN / Fibra", color: "#ea580c", dash: "" }
};

const NetworkTopologyState = {
  activeUnitId: "MATRIZ-001",
  selectedNodeId: null,
  linkMode: false,
  linkSourceId: null,
  activeLinkType: "trunk_poe",
  draggingNodeId: null,
  dragOffsetX: 0,
  dragOffsetY: 0,
  maps: {}
};

function topoEscapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getTopologyUnits() {
  if (typeof getStoredObras === "function") {
    const list = getStoredObras();
    if (Array.isArray(list) && list.length > 0) return list;
  }
  return [{ id: "MATRIZ-001", name: "Escritório Central (Matriz)", hierarchy: "principal", isHeadquarters: true }];
}

function createStandardBlueprint(unit) {
  const isMatriz = !unit || unit.hierarchy === "principal" || unit.isHeadquarters || unit.id === "MATRIZ-001";
  const shortName = unit ? (unit.name || unit.id) : "Matriz";

  if (isMatriz) {
    return {
      nodes: [
        { id: "n_isp1", type: "isp", name: "Fibra Dedicada Principal", ip: "WAN 1 (IP Fixo)", model: "Link Corporativo 1 Gbps", vlan: "WAN / Internet", status: "Online", x: 110, y: 55, zabbix: true, wazuh: false, bitdefender: false },
        { id: "n_isp2", type: "isp", name: "Link Redundância / Failover", ip: "WAN 2 (Backup)", model: "Fibra Secundária / Starlink", vlan: "WAN / Internet", status: "Online", x: 460, y: 55, zabbix: true, wazuh: false, bitdefender: false },
        { id: "n_mk", type: "mikrotik", name: "MikroTik Core (WireGuard Hub)", ip: "10.0.0.1/24", model: "MikroTik CCR (RouterOS v7 + WireGuard)", vlan: "Trunk (Corp/Vis/CFTV/Catracas)", status: "Online", x: 285, y: 145, zabbix: true, wazuh: true, bitdefender: false },
        { id: "n_sw", type: "switch_poe", name: "Switch Core Gerenciável PoE+", ip: "10.0.0.2/24", model: "Switch Gerenciável PoE+ 24P 802.1Q", vlan: "Trunk 802.1Q (4 VLANs)", status: "Online", x: 285, y: 255, zabbix: true, wazuh: true, bitdefender: false },
        { id: "n_srv", type: "server", name: "Servidores NOC / SIEM / ERP", ip: "10.0.10.5/24", model: "Zabbix NOC + Wazuh SIEM + AD + Sienge", vlan: "VLAN Corporativa", status: "Online", x: 60, y: 375, zabbix: true, wazuh: true, bitdefender: true },
        { id: "n_ap", type: "ap", name: "APs Wi-Fi Matriz (PoE)", ip: "10.0.10.20/24", model: "Access Points PoE (Corp + Visitantes)", vlan: "VLAN Corporativa + VLAN Visitantes", status: "Online", x: 225, y: 375, zabbix: true, wazuh: false, bitdefender: false },
        { id: "n_cftv", type: "cftv", name: "NVR & Câmeras Matriz (PoE)", ip: "10.0.30.10/24", model: "NVR Dedicado + Câmeras IP PoE", vlan: "VLAN CFTV", status: "Online", x: 390, y: 375, zabbix: true, wazuh: false, bitdefender: false },
        { id: "n_ep", type: "endpoint", name: "Estações Engenharia / BIM", ip: "10.0.10.50/24", model: "Workstations (Bitdefender GravityZone)", vlan: "VLAN Corporativa", status: "Online", x: 555, y: 375, zabbix: false, wazuh: true, bitdefender: true }
      ],
      links: [
        { id: "l1", from: "n_isp1", to: "n_mk", type: "wan" },
        { id: "l2", from: "n_isp2", to: "n_mk", type: "wan" },
        { id: "l3", from: "n_mk", to: "n_sw", type: "trunk_poe" },
        { id: "l4", from: "n_sw", to: "n_srv", type: "corp" },
        { id: "l5", from: "n_sw", to: "n_ap", type: "visitantes" },
        { id: "l6", from: "n_sw", to: "n_cftv", type: "cftv" },
        { id: "l7", from: "n_sw", to: "n_ep", type: "corp" }
      ]
    };
  }

  return {
    nodes: [
      { id: "n_isp", type: "isp", name: `Link Internet Obra (${shortName.slice(0, 14)})`, ip: "WAN Obra", model: "Fibra Local / Starlink Backup", vlan: "WAN / Internet", status: "Online", x: 130, y: 55, zabbix: true, wazuh: false, bitdefender: false },
      { id: "n_wg", type: "server", name: "Túnel WireGuard → Matriz", ip: "10.200.0.1 (Hub)", model: "VPN Site-to-Site Criptografada", vlan: "VPN WireGuard", status: "Online", x: 455, y: 55, zabbix: true, wazuh: true, bitdefender: false },
      { id: "n_mk", type: "mikrotik", name: `MikroTik Borda (${unit.id || "OBRA"})`, ip: "10.20.0.1/24", model: "MikroTik RouterOS v7 (WireGuard Spoke)", vlan: "Trunk (4 VLANs Isoladas)", status: "Online", x: 290, y: 145, zabbix: true, wazuh: true, bitdefender: false },
      { id: "n_sw", type: "switch_poe", name: "Switch Gerenciável PoE Obra", ip: "10.20.0.2/24", model: "Switch Gerenciável PoE+ 802.1Q", vlan: "Trunk (Corp/Vis/CFTV/Catracas)", status: "Online", x: 290, y: 255, zabbix: true, wazuh: true, bitdefender: false },
      { id: "n_ep", type: "endpoint", name: "Notebooks Engenharia", ip: "10.20.10.20/24", model: "Bitdefender GravityZone + Wazuh Agent", vlan: "VLAN Corporativa", status: "Online", x: 60, y: 375, zabbix: false, wazuh: true, bitdefender: true },
      { id: "n_ap", type: "ap", name: "AP Wi-Fi Obra (PoE)", ip: "10.20.20.10/24", model: "AP PoE (SSID Corp + Visitantes)", vlan: "VLAN Corporativa + VLAN Visitantes", status: "Online", x: 220, y: 375, zabbix: true, wazuh: false, bitdefender: false },
      { id: "n_cftv", type: "cftv", name: "Câmeras CFTV / NVR (PoE)", ip: "10.20.30.10/24", model: "CFTV PoE Isolado", vlan: "VLAN CFTV", status: "Online", x: 385, y: 375, zabbix: true, wazuh: false, bitdefender: false },
      { id: "n_cat", type: "catraca", name: "Catraca Facial (NR-18)", ip: "10.20.40.10/24", model: "Catraca Biométrica PoE (VLAN Isolada)", vlan: "VLAN Catracas", status: "Online", x: 550, y: 375, zabbix: true, wazuh: true, bitdefender: false }
    ],
    links: [
      { id: "l1", from: "n_isp", to: "n_mk", type: "wan" },
      { id: "l2", from: "n_mk", to: "n_wg", type: "wireguard" },
      { id: "l3", from: "n_mk", to: "n_sw", type: "trunk_poe" },
      { id: "l4", from: "n_sw", to: "n_ep", type: "corp" },
      { id: "l5", from: "n_sw", to: "n_ap", type: "visitantes" },
      { id: "l6", from: "n_sw", to: "n_cftv", type: "cftv" },
      { id: "l7", from: "n_sw", to: "n_cat", type: "catracas" }
    ]
  };
}

function loadTopologyMaps() {
  try {
    const raw = localStorage.getItem(TOPOLOGY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        NetworkTopologyState.maps = parsed;
        return parsed;
      }
    }
  } catch (e) {
    console.warn("Falha ao carregar topologias salvas:", e);
  }
  NetworkTopologyState.maps = {};
  return NetworkTopologyState.maps;
}

function saveTopologyMaps() {
  try {
    localStorage.setItem(TOPOLOGY_STORAGE_KEY, JSON.stringify(NetworkTopologyState.maps));
    const sm = window.StorageManager || window.EnterpriseStorage;
    if (sm && typeof sm.scheduleSync === "function") sm.scheduleSync();
  } catch (e) {
    console.warn("Falha ao salvar topologia:", e);
  }
}

function getActiveTopologyMap() {
  loadTopologyMaps();
  const units = getTopologyUnits();
  const unit = units.find(u => u.id === NetworkTopologyState.activeUnitId) || units[0];
  NetworkTopologyState.activeUnitId = unit.id;

  if (!NetworkTopologyState.maps[unit.id]) {
    NetworkTopologyState.maps[unit.id] = createStandardBlueprint(unit);
    saveTopologyMaps();
  }
  return { unit, map: NetworkTopologyState.maps[unit.id] };
}

function renderNetworkTopologyWorkspace() {
  const container = document.getElementById("secops-topology-workspace");
  if (!container) return;

  const units = getTopologyUnits();
  const { unit, map } = getActiveTopologyMap();
  const selectedNode = map.nodes.find(n => n.id === NetworkTopologyState.selectedNodeId) || null;

  const zabbixCount = map.nodes.filter(n => n.zabbix).length;
  const wazuhCount = map.nodes.filter(n => n.wazuh).length;
  const bitdefCount = map.nodes.filter(n => n.bitdefender).length;

  const unitOptionsHtml = units.map(u => {
    const isMatriz = u.hierarchy === "principal" || u.isHeadquarters || u.id === "MATRIZ-001";
    const prefix = isMatriz ? "🏢 Matriz — " : "🏗️ Obra — ";
    return `<option value="${topoEscapeHtml(u.id)}" ${u.id === unit.id ? "selected" : ""}>${prefix}${topoEscapeHtml(u.name)} (${topoEscapeHtml(u.id)})</option>`;
  }).join("");

  const paletteHtml = Object.entries(TOPOLOGY_NODE_TYPES).map(([typeKey, def]) => `
    <button type="button" onclick="addTopologyNode('${typeKey}')" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs transition-all hover:border-[#004b93]" title="Adicionar ${topoEscapeHtml(def.label)} ao diagrama">
      <i data-lucide="${def.icon}" class="w-3.5 h-3.5" style="color: ${def.border};"></i>
      <span>+ ${topoEscapeHtml(def.short)}</span>
    </button>
  `).join("");

  const linkTypeOptionsHtml = Object.entries(TOPOLOGY_LINK_TYPES).map(([k, v]) => `
    <option value="${k}" ${NetworkTopologyState.activeLinkType === k ? "selected" : ""}>${topoEscapeHtml(v.label)}</option>
  `).join("");

  const svgLinksHtml = map.links.map(lk => {
    const src = map.nodes.find(n => n.id === lk.from);
    const dst = map.nodes.find(n => n.id === lk.to);
    if (!src || !dst) return "";
    const def = TOPOLOGY_LINK_TYPES[lk.type] || TOPOLOGY_LINK_TYPES.trunk_poe;
    const x1 = src.x + 74;
    const y1 = src.y + 34;
    const x2 = dst.x + 74;
    const y2 = dst.y + 34;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    return `
      <g class="cursor-pointer group" onclick="removeTopologyLink('${lk.id}')">
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${def.color}" stroke-width="2.8" ${def.dash ? `stroke-dasharray="${def.dash}"` : ""} stroke-linecap="round" />
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="14" />
        <rect x="${mx - 48}" y="${my - 9}" width="96" height="18" rx="4" fill="#0f172a" fill-opacity="0.9" stroke="${def.color}" stroke-width="1" />
        <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#f8fafc" font-size="8.5" font-weight="700" font-family="sans-serif">${topoEscapeHtml(def.label.slice(0, 17))}</text>
      </g>
    `;
  }).join("");

  const nodesHtml = map.nodes.map(n => {
    const def = TOPOLOGY_NODE_TYPES[n.type] || TOPOLOGY_NODE_TYPES.endpoint;
    const isSelected = n.id === NetworkTopologyState.selectedNodeId;
    const isLinkSrc = n.id === NetworkTopologyState.linkSourceId;
    const statusDot = n.status === "Offline" ? "bg-rose-500" : n.status === "Alerta" ? "bg-amber-500" : "bg-emerald-500";
    return `
      <div
        id="topo-node-${n.id}"
        data-node-id="${n.id}"
        onmousedown="startTopologyDrag(event, '${n.id}')"
        onclick="handleTopologyNodeClick(event, '${n.id}')"
        style="left:${n.x}px; top:${n.y}px; width:148px; background:${def.bg}; border-color:${isLinkSrc ? '#10b981' : isSelected ? '#004b93' : def.border};"
        class="absolute select-none rounded-xl border-2 p-2 shadow-sm cursor-grab active:cursor-grabbing transition-shadow ${isSelected ? 'ring-2 ring-[#004b93]/40 shadow-md z-20' : 'z-10'} ${isLinkSrc ? 'ring-2 ring-emerald-400' : ''}"
      >
        <div class="flex items-center justify-between gap-1 mb-1">
          <span class="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-tight" style="color:${def.text};">
            <i data-lucide="${def.icon}" class="w-3.5 h-3.5 shrink-0"></i>
            <span class="truncate">${topoEscapeHtml(def.short)}</span>
          </span>
          <span class="w-2 h-2 rounded-full ${statusDot} shrink-0" title="Status: ${topoEscapeHtml(n.status || 'Online')}"></span>
        </div>
        <div class="text-[11px] font-bold text-slate-900 truncate leading-tight" title="${topoEscapeHtml(n.name)}">${topoEscapeHtml(n.name)}</div>
        <div class="text-[9.5px] font-mono text-slate-600 truncate mt-0.5">${topoEscapeHtml(n.ip || "—")}</div>
        <div class="flex items-center gap-1 mt-1.5 flex-wrap">
          ${n.zabbix ? `<span class="px-1 py-0.2 rounded bg-rose-100 text-rose-800 text-[8.5px] font-bold">Zabbix</span>` : ""}
          ${n.wazuh ? `<span class="px-1 py-0.2 rounded bg-blue-100 text-blue-800 text-[8.5px] font-bold">Wazuh</span>` : ""}
          ${n.bitdefender ? `<span class="px-1 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[8.5px] font-bold">Bitdefender</span>` : ""}
        </div>
      </div>
    `;
  }).join("");

  const inspectorHtml = selectedNode ? `
    <div class="space-y-2.5 text-xs">
      <div class="flex items-center justify-between pb-2 border-b border-slate-200">
        <span class="font-bold text-slate-900">Propriedades do Ativo</span>
        <button type="button" onclick="deleteTopologyNode('${selectedNode.id}')" class="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer">
          Excluir Ativo
        </button>
      </div>
      <div>
        <label class="block text-[10.5px] font-semibold text-slate-600 mb-0.5">Nome / Hostname</label>
        <input type="text" value="${topoEscapeHtml(selectedNode.name)}" oninput="updateTopologyNodeProp('${selectedNode.id}', 'name', this.value)" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs" />
      </div>
      <div>
        <label class="block text-[10.5px] font-semibold text-slate-600 mb-0.5">Endereço IP / Sub-rede</label>
        <input type="text" value="${topoEscapeHtml(selectedNode.ip)}" oninput="updateTopologyNodeProp('${selectedNode.id}', 'ip', this.value)" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono" />
      </div>
      <div>
        <label class="block text-[10.5px] font-semibold text-slate-600 mb-0.5">Modelo / Hardware</label>
        <input type="text" value="${topoEscapeHtml(selectedNode.model)}" oninput="updateTopologyNodeProp('${selectedNode.id}', 'model', this.value)" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs" />
      </div>
      <div>
        <label class="block text-[10.5px] font-semibold text-slate-600 mb-0.5">Segmento / VLAN</label>
        <select onchange="updateTopologyNodeProp('${selectedNode.id}', 'vlan', this.value)" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs">
          ${[
            "VLAN Corporativa",
            "VLAN Visitantes",
            "VLAN CFTV",
            "VLAN Catracas",
            "VLAN Corporativa + VLAN Visitantes",
            "Trunk (Corp/Vis/CFTV/Catracas)",
            "VPN WireGuard",
            "WAN / Internet"
          ].map(v => `<option value="${v}" ${selectedNode.vlan === v ? "selected" : ""}>${v}</option>`).join("")}
        </select>
      </div>
      <div>
        <label class="block text-[10.5px] font-semibold text-slate-600 mb-0.5">Status Operacional</label>
        <select onchange="updateTopologyNodeProp('${selectedNode.id}', 'status', this.value)" class="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs">
          <option value="Online" ${selectedNode.status === "Online" ? "selected" : ""}>Online / Operacional</option>
          <option value="Alerta" ${selectedNode.status === "Alerta" ? "selected" : ""}>Alerta (NOC / SIEM)</option>
          <option value="Offline" ${selectedNode.status === "Offline" ? "selected" : ""}>Offline / Manutenção</option>
        </select>
      </div>
      <div class="pt-1 border-t border-slate-200 space-y-1.5">
        <span class="block text-[10.5px] font-bold text-slate-700">Observabilidade & Segurança:</span>
        <label class="flex items-center gap-2 cursor-pointer text-[11px]">
          <input type="checkbox" ${selectedNode.zabbix ? "checked" : ""} onchange="updateTopologyNodeProp('${selectedNode.id}', 'zabbix', this.checked)" />
          <span>Monitorado no <strong>Zabbix NOC</strong></span>
        </label>
        <label class="flex items-center gap-2 cursor-pointer text-[11px]">
          <input type="checkbox" ${selectedNode.wazuh ? "checked" : ""} onchange="updateTopologyNodeProp('${selectedNode.id}', 'wazuh', this.checked)" />
          <span>Logs integrados no <strong>Wazuh SIEM</strong></span>
        </label>
        <label class="flex items-center gap-2 cursor-pointer text-[11px]">
          <input type="checkbox" ${selectedNode.bitdefender ? "checked" : ""} onchange="updateTopologyNodeProp('${selectedNode.id}', 'bitdefender', this.checked)" />
          <span>Protegido por <strong>Bitdefender GravityZone XDR/EDR</strong></span>
        </label>
      </div>
    </div>
  ` : `
    <div class="text-center py-8 px-3 text-slate-500 text-xs space-y-2">
      <i data-lucide="mouse-pointer-click" class="w-7 h-7 mx-auto text-slate-300"></i>
      <p class="font-semibold text-slate-700">Selecione um ativo no diagrama</p>
      <p class="text-[11px] leading-relaxed">Clique em qualquer roteador MikroTik, switch PoE, AP, servidor, câmera ou catraca para editar IP, VLAN e cobertura Zabbix/Wazuh/Bitdefender. Arraste para reposicionar ou clique sobre um cabo para removê-lo.</p>
    </div>
  `;

  container.innerHTML = `
    <!-- Cabeçalho & Seletor Matriz / Obras -->
    <div class="card-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <i data-lucide="network" class="w-4 h-4 text-[#004b93]"></i>
              <span>Topologia Visual de Rede (Packet Tracer SGSI)</span>
            </h3>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">MikroTik WireGuard + PoE + 4 VLANs</span>
          </div>
          <p class="text-[11px] text-slate-500 mt-0.5">Mapeamento visual interativo por <strong>Matriz</strong> e <strong>Obra</strong> com segmentação estrita (Corporativa, Visitantes, CFTV, Catracas) e observabilidade Zabbix + Wazuh + Bitdefender GravityZone.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <select id="topo-unit-selector" onchange="selectTopologyUnit(this.value)" class="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#004b93]">
            ${unitOptionsHtml}
          </select>
          <button type="button" onclick="resetTopologyToStandard()" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <i data-lucide="sparkles" class="w-3.5 h-3.5 text-[#004b93]"></i>
            <span>Gerar Padrão AC</span>
          </button>
          <button type="button" onclick="exportTopologyReport()" class="px-3 py-1.5 rounded-lg bg-[#004b93] hover:bg-[#003d78] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs">
            <i data-lucide="printer" class="w-3.5 h-3.5"></i>
            <span>Relatório A4 / PDF</span>
          </button>
        </div>
      </div>

      <!-- KPIs Rápidos da Topologia -->
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-100 text-[11px]">
        <div class="p-2 rounded-lg bg-slate-50 border border-slate-200/80"><span class="text-slate-500 block">Ativos Mapeados</span><strong class="text-slate-900 text-sm">${map.nodes.length}</strong></div>
        <div class="p-2 rounded-lg bg-slate-50 border border-slate-200/80"><span class="text-slate-500 block">Links / Cabos</span><strong class="text-slate-900 text-sm">${map.links.length}</strong></div>
        <div class="p-2 rounded-lg bg-rose-50/70 border border-rose-200/80"><span class="text-rose-700 block">Zabbix NOC</span><strong class="text-rose-900 text-sm">${zabbixCount} ativo(s)</strong></div>
        <div class="p-2 rounded-lg bg-blue-50/70 border border-blue-200/80"><span class="text-blue-700 block">Wazuh SIEM</span><strong class="text-blue-900 text-sm">${wazuhCount} ativo(s)</strong></div>
        <div class="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200/80"><span class="text-emerald-700 block">Bitdefender XDR</span><strong class="text-emerald-900 text-sm">${bitdefCount} ativo(s)</strong></div>
      </div>

      <!-- Barra de Ferramentas: Paleta de Ativos & Modo Conexão -->
      <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="text-[10.5px] font-bold text-slate-500 uppercase mr-1">Adicionar:</span>
          ${paletteHtml}
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <select onchange="setTopologyLinkType(this.value)" class="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-800">
            ${linkTypeOptionsHtml}
          </select>
          <button type="button" onclick="toggleTopologyLinkMode()" class="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${NetworkTopologyState.linkMode ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'}">
            <i data-lucide="cable" class="w-3.5 h-3.5"></i>
            <span>${NetworkTopologyState.linkMode ? 'Modo Conectar ATIVO (Clique em 2 ativos)' : 'Conectar Cabos / VLAN'}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Área Principal: Canvas Interativo + Inspetor Lateral -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-9 card-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
        <div class="px-3.5 py-2 bg-slate-900 text-slate-200 text-[11px] flex items-center justify-between flex-wrap gap-2">
          <span class="font-mono font-bold">CANVAS TOPOLÓGICO: ${topoEscapeHtml(unit.name)} (${topoEscapeHtml(unit.id)})</span>
          <span class="text-slate-400">Arraste os dispositivos • Clique em um cabo para excluir • Clique em um ativo para inspecionar</span>
        </div>
        <div class="overflow-x-auto bg-slate-950/95">
          <div id="topo-canvas-stage" class="relative min-w-[740px] h-[470px]" style="background-image: radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px); background-size: 20px 20px;">
            <svg id="topo-svg-layer" class="absolute inset-0 w-full h-full pointer-events-auto" xmlns="http://www.w3.org/2000/svg">
              ${svgLinksHtml}
            </svg>
            ${nodesHtml}
          </div>
        </div>
      </div>

      <div class="lg:col-span-3 card-white rounded-xl p-4 border border-slate-200 shadow-2xs">
        ${inspectorHtml}
      </div>
    </div>
  `;

  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
}

function selectTopologyUnit(unitId) {
  NetworkTopologyState.activeUnitId = unitId;
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.linkSourceId = null;
  renderNetworkTopologyWorkspace();
}

function addTopologyNode(typeKey) {
  const def = TOPOLOGY_NODE_TYPES[typeKey] || TOPOLOGY_NODE_TYPES.endpoint;
  const { map } = getActiveTopologyMap();
  const id = `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const offset = (map.nodes.length % 5) * 32;
  map.nodes.push({
    id,
    type: typeKey,
    name: `${def.short} ${map.nodes.length + 1}`,
    ip: def.defaultIp,
    model: def.defaultModel,
    vlan: def.defaultVlan,
    status: "Online",
    x: 90 + offset,
    y: 90 + offset,
    zabbix: typeKey !== "endpoint",
    wazuh: ["mikrotik", "switch_poe", "server", "endpoint", "catraca"].includes(typeKey),
    bitdefender: ["server", "endpoint"].includes(typeKey)
  });
  NetworkTopologyState.selectedNodeId = id;
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
}

function deleteTopologyNode(nodeId) {
  const { map } = getActiveTopologyMap();
  map.nodes = map.nodes.filter(n => n.id !== nodeId);
  map.links = map.links.filter(l => l.from !== nodeId && l.to !== nodeId);
  if (NetworkTopologyState.selectedNodeId === nodeId) NetworkTopologyState.selectedNodeId = null;
  if (NetworkTopologyState.linkSourceId === nodeId) NetworkTopologyState.linkSourceId = null;
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
}

function updateTopologyNodeProp(nodeId, prop, value) {
  const { map } = getActiveTopologyMap();
  const node = map.nodes.find(n => n.id === nodeId);
  if (!node) return;
  node[prop] = value;
  saveTopologyMaps();
  // Atualiza sem perder foco se for campo de texto
  const nodeEl = document.getElementById(`topo-node-${nodeId}`);
  if (prop === "name" && nodeEl) {
    const nameDiv = nodeEl.querySelector(".text-slate-900");
    if (nameDiv) nameDiv.textContent = value;
  } else if (prop === "ip" && nodeEl) {
    const ipDiv = nodeEl.querySelector(".font-mono");
    if (ipDiv) ipDiv.textContent = value || "—";
  } else if (prop !== "model") {
    renderNetworkTopologyWorkspace();
  }
}

function setTopologyLinkType(type) {
  NetworkTopologyState.activeLinkType = type;
}

function toggleTopologyLinkMode() {
  NetworkTopologyState.linkMode = !NetworkTopologyState.linkMode;
  NetworkTopologyState.linkSourceId = null;
  renderNetworkTopologyWorkspace();
}

function handleTopologyNodeClick(event, nodeId) {
  if (event) event.stopPropagation();
  if (NetworkTopologyState.linkMode) {
    if (!NetworkTopologyState.linkSourceId) {
      NetworkTopologyState.linkSourceId = nodeId;
      renderNetworkTopologyWorkspace();
      return;
    }
    if (NetworkTopologyState.linkSourceId !== nodeId) {
      const { map } = getActiveTopologyMap();
      const exists = map.links.some(
        l => (l.from === NetworkTopologyState.linkSourceId && l.to === nodeId) ||
             (l.from === nodeId && l.to === NetworkTopologyState.linkSourceId)
      );
      if (!exists) {
        map.links.push({
          id: `l_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          from: NetworkTopologyState.linkSourceId,
          to: nodeId,
          type: NetworkTopologyState.activeLinkType
        });
        saveTopologyMaps();
      }
      NetworkTopologyState.linkSourceId = null;
      renderNetworkTopologyWorkspace();
    }
    return;
  }
  NetworkTopologyState.selectedNodeId = nodeId;
  renderNetworkTopologyWorkspace();
}

function removeTopologyLink(linkId) {
  const { map } = getActiveTopologyMap();
  map.links = map.links.filter(l => l.id !== linkId);
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
}

function startTopologyDrag(event, nodeId) {
  if (NetworkTopologyState.linkMode || event.button !== 0) return;
  const stage = document.getElementById("topo-canvas-stage");
  const { map } = getActiveTopologyMap();
  const node = map.nodes.find(n => n.id === nodeId);
  if (!stage || !node) return;
  const rect = stage.getBoundingClientRect();
  NetworkTopologyState.draggingNodeId = nodeId;
  NetworkTopologyState.dragOffsetX = event.clientX - rect.left - node.x;
  NetworkTopologyState.dragOffsetY = event.clientY - rect.top - node.y;

  const onMove = (mv) => {
    if (!NetworkTopologyState.draggingNodeId) return;
    const nx = Math.max(8, Math.min(stage.clientWidth - 156, Math.round(mv.clientX - rect.left - NetworkTopologyState.dragOffsetX)));
    const ny = Math.max(8, Math.min(stage.clientHeight - 82, Math.round(mv.clientY - rect.top - NetworkTopologyState.dragOffsetY)));
    node.x = nx;
    node.y = ny;
    const el = document.getElementById(`topo-node-${nodeId}`);
    if (el) {
      el.style.left = `${nx}px`;
      el.style.top = `${ny}px`;
    }
    const svg = document.getElementById("topo-svg-layer");
    if (svg) {
      svg.innerHTML = map.links.map(lk => {
        const s = map.nodes.find(x => x.id === lk.from);
        const d = map.nodes.find(x => x.id === lk.to);
        if (!s || !d) return "";
        const def = TOPOLOGY_LINK_TYPES[lk.type] || TOPOLOGY_LINK_TYPES.trunk_poe;
        const x1 = s.x + 74, y1 = s.y + 34, x2 = d.x + 74, y2 = d.y + 34;
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        return `<g onclick="removeTopologyLink('${lk.id}')"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${def.color}" stroke-width="2.8" ${def.dash ? `stroke-dasharray="${def.dash}"` : ""} /><rect x="${mx - 48}" y="${my - 9}" width="96" height="18" rx="4" fill="#0f172a" fill-opacity="0.9" stroke="${def.color}" stroke-width="1" /><text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#f8fafc" font-size="8.5" font-weight="700">${topoEscapeHtml(def.label.slice(0, 17))}</text></g>`;
      }).join("");
    }
  };

  const onUp = () => {
    NetworkTopologyState.draggingNodeId = null;
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
    saveTopologyMaps();
  };

  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
}

function resetTopologyToStandard() {
  const { unit } = getActiveTopologyMap();
  NetworkTopologyState.maps[unit.id] = createStandardBlueprint(unit);
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.linkSourceId = null;
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
  if (window.showToast) {
    window.showToast(`Topologia padrão AC Engenharia (MikroTik WireGuard + PoE + 4 VLANs) gerada para ${unit.name}.`, "success");
  }
}

function exportTopologyReport() {
  const { unit, map } = getActiveTopologyMap();
  const rowsHtml = map.nodes.map((n, i) => `
    <tr>
      <td style="text-align:center;font-weight:700;">${String(i + 1).padStart(2, "0")}</td>
      <td><strong>${topoEscapeHtml(n.name)}</strong><br/><span style="font-size:7.5pt;color:#64748b;">${topoEscapeHtml(n.model)}</span></td>
      <td style="font-family:monospace;">${topoEscapeHtml(n.ip)}</td>
      <td>${topoEscapeHtml(n.vlan)}</td>
      <td style="text-align:center;">${[n.zabbix ? "Zabbix" : "", n.wazuh ? "Wazuh" : "", n.bitdefender ? "Bitdefender" : ""].filter(Boolean).join(" • ") || "—"}</td>
    </tr>
  `).join("");

  const linksHtml = map.links.map(lk => {
    const s = map.nodes.find(x => x.id === lk.from);
    const d = map.nodes.find(x => x.id === lk.to);
    const def = TOPOLOGY_LINK_TYPES[lk.type] || TOPOLOGY_LINK_TYPES.trunk_poe;
    if (!s || !d) return "";
    return `<li><strong>${topoEscapeHtml(s.name)}</strong> ↔ <strong>${topoEscapeHtml(d.name)}</strong> — <span style="color:${def.color};font-weight:700;">${topoEscapeHtml(def.label)}</span></li>`;
  }).join("");

  const bodyHtml = `
    <h2>1. Escopo da Topologia de Rede (${topoEscapeHtml(unit.name)})</h2>
    <p>Documentação técnica oficial da arquitetura de borda, conectividade e observabilidade da unidade <strong>${topoEscapeHtml(unit.name)} (${topoEscapeHtml(unit.id)})</strong>, padronizada em roteadores <strong>MikroTik (VPN WireGuard)</strong>, <strong>switches gerenciáveis PoE</strong>, segmentação estrita em 4 VLANs (<strong>Corporativa, Visitantes, CFTV e Catracas</strong>) e pilha de monitoramento <strong>Zabbix NOC + Wazuh SIEM + Bitdefender GravityZone XDR/EDR</strong>.</p>
    <h2>2. Inventário de Ativos Mapeados (${map.nodes.length} Dispositivos)</h2>
    <table class="data-table">
      <thead><tr><th width="6%">#</th><th width="34%">Ativo &amp; Modelo</th><th width="16%">IP / Sub-rede</th><th width="22%">VLAN / Segmento</th><th width="22%">Observabilidade</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <h2>3. Matriz de Conexões, Links e Túneis WireGuard (${map.links.length} Enlaces)</h2>
    <ul style="font-size:8.5pt;line-height:1.5;">${linksHtml || "<li>Nenhum enlace registrado.</li>"}</ul>
  `;

  if (typeof buildCorporateDocumentHTML === "function") {
    const html = buildCorporateDocumentHTML({
      code: "MOD-SEC-01",
      module: "secops",
      docType: "Relatório de Topologia de Rede",
      title: `Topologia de Rede, VLANs e Observabilidade — ${unit.name}`,
      normative: "ISO/IEC 27001:2022 A.8.20, A.8.22 & A.8.16"
    }, bodyHtml, { unit: unit.name, showStandaloneToolbar: true });
    const w = window.open("", "_blank");
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      setTimeout(() => w.print(), 400);
    }
  }
}

window.NetworkTopologyState = NetworkTopologyState;
window.renderNetworkTopologyWorkspace = renderNetworkTopologyWorkspace;
window.selectTopologyUnit = selectTopologyUnit;
window.addTopologyNode = addTopologyNode;
window.deleteTopologyNode = deleteTopologyNode;
window.updateTopologyNodeProp = updateTopologyNodeProp;
window.setTopologyLinkType = setTopologyLinkType;
window.toggleTopologyLinkMode = toggleTopologyLinkMode;
window.handleTopologyNodeClick = handleTopologyNodeClick;
window.removeTopologyLink = removeTopologyLink;
window.startTopologyDrag = startTopologyDrag;
window.resetTopologyToStandard = resetTopologyToStandard;
window.exportTopologyReport = exportTopologyReport;
