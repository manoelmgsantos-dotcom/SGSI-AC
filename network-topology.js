/**
 * network-topology.js - Motor Global Multinível de Topologia & Infraestrutura (Estilo Cisco Packet Tracer)
 * AC Engenharia - SGSI & CyberGRC Enterprise Platform
 *
 * 1. Hierarquia Visual & Drill-Down:
 *    - Visão Global AC Engenharia (Macro Hub-and-Spoke: Matriz <-> Todas as Obras ativas com saúde NOC em tempo real)
 *    - Drill-Down interativo por clique para o mapa Packet Tracer detalhado da Matriz ou de cada Obra
 * 2. Hardware & Fluxo Padronizado:
 *    - Links Dedicados (Infotec, Netis), Transporte WireGuard, MikroTiks (ex.: RB3011), Switches Core/PoE,
 *      Switches Periféricos (Impressoras), Servidores Físicos (ex.: Dell PowerEdge R420), Máquinas Virtuais (VMs),
 *      Storage NAS, APs em Modo Bridge Puro, CFTV, Catracas Faciais (NR-18) e Endpoints XDR
 * 3. Camada Física & Observabilidade:
 *    - Gestão por porta física, Tagging 802.1Q (Corporativa, Visitantes, CFTV, Catracas), PoE, Saúde NOC (UP/Saturação/Queda)
 *    - Zabbix NOC + Wazuh SIEM + Bitdefender GravityZone (EDR/XDR) + Vínculo GRC (ISO 27001 / LGPD / Evidências)
 */

const TOPOLOGY_STORAGE_KEY = "AC_ENGENHARIA_TOPOLOGY_V5";

const TOPOLOGY_NODE_TYPES = {
  isp: {
    label: "Link Dedicado (Infotec / Netis)",
    short: "Link Dedicado",
    hardwareClass: "Link Dedicado / ISP",
    icon: "globe",
    bg: "#fff7ed",
    border: "#ea580c",
    text: "#9a3412",
    defaultModel: "Infotec / Netis Fibra Dedicada",
    defaultMode: "Entrada WAN Principal (IP Fixo / BGP)",
    modeOptions: ["Entrada WAN Principal (IP Fixo / BGP)", "WAN Secundária / Failover (Netis)", "Link Dedicado Ponto-a-Ponto", "Internet Banda Larga (DHCP / PPPoE)"],
    defaultVlan: "WAN / Internet",
    defaultIp: "200.140.x.x/30",
    defaultIso: "ISO 27001 A.8.20 (Segurança de Redes)",
    defaultLgpd: "LGPD Art. 46 (Disponibilidade)"
  },
  banda_larga: {
    label: "Internet Banda Larga (Normal)",
    short: "Banda Larga",
    hardwareClass: "Internet Banda Larga / Comercial",
    icon: "cloud",
    bg: "#fef2f2",
    border: "#f97316",
    text: "#9a3412",
    defaultModel: "Internet Banda Larga Fibra / Comercial (PPPoE / DHCP)",
    defaultMode: "Banda Larga Normal (PPPoE / DHCP / IP Dinâmico)",
    modeOptions: [
      "Banda Larga Normal (PPPoE / DHCP / IP Dinâmico)",
      "Banda Larga Comercial (Failover / Backup Obra)",
      "ONU / Modem Provedor em Modo Bridge",
      "Link 4G / 5G / Starlink Comercial"
    ],
    defaultVlan: "WAN / Internet",
    defaultIp: "DHCP / IP Dinâmico",
    defaultIso: "ISO 27001 A.8.20 (Segurança de Redes)",
    defaultLgpd: "LGPD Art. 46 (Conectividade / Continuidade)"
  },
  transporte: {
    label: "Transporte Matriz ↔ Obra",
    short: "Transporte",
    hardwareClass: "Transporte Lan-to-Lan / WireGuard",
    icon: "arrow-left-right",
    bg: "#f0f9ff",
    border: "#0284c7",
    text: "#075985",
    defaultModel: "Transporte de Dados (Lan-to-Lan Infotec)",
    defaultMode: "Transporte de Dados Lan-to-Lan Infotec (Matriz ↔ Obra)",
    modeOptions: [
      "Transporte de Dados Lan-to-Lan Infotec (Matriz ↔ Obra)",
      "Transporte Criptografado WireGuard Site-to-Site",
      "Enlace Dedicado L2 / MPLS",
      "Failover 4G/Starlink + WireGuard"
    ],
    defaultVlan: "Transporte Lan-to-Lan Infotec",
    defaultIp: "10.200.0.0/24",
    defaultIso: "ISO 27001 A.8.24 (Criptografia em Trânsito)",
    defaultLgpd: "LGPD Art. 46 (Sigilo no Transporte)"
  },
  mikrotik: {
    label: "MikroTik (RB3011 / Borda)",
    short: "MikroTik",
    hardwareClass: "Roteador Principal / Borda",
    supportsPorts: true,
    icon: "router",
    bg: "#ecfeff",
    border: "#0891b2",
    text: "#155e75",
    defaultModel: "MikroTik RB3011UiAS / CCR (RouterOS v7)",
    defaultMode: "Roteador Principal de Obra (WireGuard Spoke)",
    modeOptions: [
      "Hub VPN WireGuard + Firewall L3 (Matriz)",
      "Roteador Principal de Obra (WireGuard Spoke)",
      "MikroTik Provedor na Ponta (Hand-off)",
      "Modo Bridge / Switch L2 Gerenciável"
    ],
    defaultVlan: "Trunk 802.1Q (4 VLANs)",
    defaultIp: "10.10.0.1/24",
    defaultIso: "ISO 27001 A.8.20 & A.8.22 (Segregação)",
    defaultLgpd: "LGPD Art. 46 (Controle de Perímetro)"
  },
  switch_poe: {
    label: "Switch Core / Gerenciável PoE",
    short: "Switch PoE",
    hardwareClass: "Switch Gerenciável de Distribuição",
    supportsPorts: true,
    icon: "network",
    bg: "#eff6ff",
    border: "#004b93",
    text: "#00356b",
    defaultModel: "Switch Gerenciável PoE+ 24P 802.1Q",
    defaultMode: "Switch Gerenciável de Distribuição PoE+ (4 VLANs)",
    modeOptions: [
      "Switch Gerenciável de Distribuição PoE+ (4 VLANs)",
      "Switch Core PoE+ (Matriz — LACP + 802.1Q)",
      "Switch Distribuição Obra PoE+ (802.1Q)"
    ],
    defaultVlan: "Trunk 802.1Q (4 VLANs)",
    defaultIp: "10.10.0.2/24",
    defaultIso: "ISO 27001 A.8.22 (Segregação de Redes)",
    defaultLgpd: "LGPD Art. 46 (Isolamento de Segmentos)"
  },
  switch_periferico: {
    label: "Switch Periférico (Local)",
    short: "Sw. Periférico",
    hardwareClass: "Switch Periférico de Acesso",
    supportsPorts: true,
    icon: "git-fork",
    bg: "#f1f5f9",
    border: "#64748b",
    text: "#334155",
    defaultModel: "Switch 8P Gigabit (Impressoras / Apoio)",
    defaultMode: "Switch Periférico Local (VLAN Corporativa)",
    modeOptions: [
      "Switch Periférico Local (VLAN Corporativa)",
      "Switch Periférico Gerenciável (Portas Isoladas)",
      "Extensão de Bancada / Sala Técnica"
    ],
    defaultVlan: "VLAN Corporativa",
    defaultIp: "10.20.10.15/24",
    defaultIso: "ISO 27001 A.8.20 (Controle de Acesso Físico)",
    defaultLgpd: "LGPD Art. 46 (Segurança de Periféricos)"
  },
  server: {
    label: "Servidor Físico (Dell R420)",
    short: "Servidor Físico",
    hardwareClass: "Servidor Físico / Hypervisor",
    icon: "server",
    bg: "#eef2ff",
    border: "#4f46e5",
    text: "#312e81",
    defaultModel: "Dell PowerEdge R420 (Hypervisor Host)",
    defaultMode: "Servidor Físico Dedicado (Virtualização / Host)",
    modeOptions: [
      "Servidor Físico Dedicado (Virtualização / Host)",
      "Servidor Físico ERP / Banco de Dados",
      "Controlador de Domínio Físico (AD)"
    ],
    defaultVlan: "VLAN Corporativa",
    defaultIp: "10.0.10.4/24",
    defaultIso: "ISO 27001 A.8.16 & A.8.14 (Disponibilidade)",
    defaultLgpd: "LGPD Art. 37 & Art. 46 (Infraestrutura Crítica)"
  },
  vm: {
    label: "Máquina Virtual (VM)",
    short: "VM / Serviço",
    hardwareClass: "Máquina Virtual (Workload)",
    icon: "boxes",
    bg: "#f0fdfa",
    border: "#0d9488",
    text: "#115e59",
    defaultModel: "VM Linux / Windows Server (Zabbix / Wazuh / AD)",
    defaultMode: "VM Dedicada — Observabilidade (Zabbix + Wazuh)",
    modeOptions: [
      "VM Dedicada — Observabilidade (Zabbix + Wazuh)",
      "VM Dedicada — Active Directory / DNS / DHCP",
      "VM Dedicada — SGSI / ERP / Aplicações",
      "VM Dedicada — Backup / Proxy / Segurança"
    ],
    defaultVlan: "VLAN Corporativa",
    defaultIp: "10.0.10.10/24",
    defaultIso: "ISO 27001 A.8.16 (Monitoramento & Logs)",
    defaultLgpd: "LGPD Art. 46 (Segregação de Workloads)"
  },
  nas: {
    label: "Storage NAS / Backup",
    short: "Storage NAS",
    hardwareClass: "Armazenamento / Backup",
    icon: "hard-drive",
    bg: "#fdf4ff",
    border: "#a21caf",
    text: "#701a75",
    defaultModel: "Storage NAS RAID-6 (Projetos BIM & Backup)",
    defaultMode: "Porta Dedicada LACP — Backup Imutável",
    modeOptions: ["Porta Dedicada LACP — Backup Imutável", "Repositório BIM / DWG (SMB Criptografado)", "Destino Replicação Offsite"],
    defaultVlan: "VLAN Corporativa",
    defaultIp: "10.0.10.8/24",
    defaultIso: "ISO 27001 A.8.13 (Backup de Informações)",
    defaultLgpd: "LGPD Art. 46 (Integridade e Disponibilidade)"
  },
  ap: {
    label: "Access Point (Bridge Puro)",
    short: "AP Bridge",
    hardwareClass: "AP em Modo Bridge Puro",
    icon: "wifi",
    bg: "#fefce8",
    border: "#ca8a04",
    text: "#854d0e",
    defaultModel: "Access Point PoE Dual-Band",
    defaultMode: "Modo Bridge Puro (Sem NAT / Sem DHCP)",
    modeOptions: [
      "Modo Bridge Puro (Sem NAT / Sem DHCP)",
      "Modo Bridge + Multi-SSID (Corp + Visitantes)",
      "AP Externo PoE (Modo Bridge Puro)"
    ],
    defaultVlan: "VLAN Corporativa + VLAN Visitantes",
    defaultIp: "10.10.10.20/24",
    defaultIso: "ISO 27001 A.8.20 & A.8.22 (Wi-Fi Isolado)",
    defaultLgpd: "LGPD Art. 46 (Segregação Visitantes)"
  },
  cftv: {
    label: "CFTV / NVR / Câmera PoE",
    short: "CFTV / NVR",
    hardwareClass: "Segurança Física / IoT",
    icon: "video",
    bg: "#f5f3ff",
    border: "#7c3aed",
    text: "#4c1d95",
    defaultModel: "NVR Dedicado + Câmeras IP PoE",
    defaultMode: "Monitoramento Físico Isolado (PoE)",
    modeOptions: ["Monitoramento Físico Isolado (PoE)", "NVR Local + Gravação Contínua"],
    defaultVlan: "VLAN CFTV",
    defaultIp: "10.10.30.10/24",
    defaultIso: "ISO 27001 A.7.4 (Monitoramento Físico)",
    defaultLgpd: "LGPD Art. 7º (Segurança Patrimonial)"
  },
  catraca: {
    label: "Catraca Facial (NR-18)",
    short: "Catraca",
    hardwareClass: "Biometria / Controle Físico",
    icon: "scan-face",
    bg: "#ecfdf5",
    border: "#059669",
    text: "#065f46",
    defaultModel: "Catraca Biométrica Facial PoE/ISAPI",
    defaultMode: "Controle Biométrico Isolado (Expurgo Habite-se)",
    modeOptions: ["Controle Biométrico Isolado (Expurgo Habite-se)", "Leitor Facial Integrado NR-18"],
    defaultVlan: "VLAN Catracas",
    defaultIp: "10.10.40.10/24",
    defaultIso: "ISO 27001 A.7.2 (Entrada Física)",
    defaultLgpd: "LGPD Art. 11 (Dado Biométrico Sensível)"
  },
  printer: {
    label: "Impressora / Periférico",
    short: "Impressora",
    hardwareClass: "Periférico Local",
    icon: "printer",
    bg: "#f8fafc",
    border: "#0f766e",
    text: "#115e59",
    defaultModel: "Multifuncional Laser / Plotter de Obra",
    defaultMode: "Impressão Local em Rede (Switch Periférico)",
    modeOptions: ["Impressão Local em Rede (Switch Periférico)", "Impressão Segura com PIN / Fila AD"],
    defaultVlan: "VLAN Corporativa",
    defaultIp: "10.20.10.40/24",
    defaultIso: "ISO 27001 A.7.7 (Mesa Limpa / Impressão Segura)",
    defaultLgpd: "LGPD Art. 46 (Documentos Físicos)"
  },
  endpoint: {
    label: "Estação / Notebook (XDR)",
    short: "Endpoint",
    hardwareClass: "Endpoint Gerenciado (EDR/XDR)",
    icon: "laptop",
    bg: "#f8fafc",
    border: "#475569",
    text: "#1e293b",
    defaultModel: "Notebook Engenharia (Bitdefender GravityZone)",
    defaultMode: "Endpoint Gerenciado (BitLocker + GravityZone XDR)",
    modeOptions: ["Endpoint Gerenciado (BitLocker + GravityZone XDR)", "Workstation BIM / CAD (Matriz)", "Estação Administrativa / Obra"],
    defaultVlan: "VLAN Corporativa",
    defaultIp: "10.10.10.50/24",
    defaultIso: "ISO 27001 A.8.1 & A.8.7 (Anti-Malware)",
    defaultLgpd: "LGPD Art. 46 (Proteção de Estações)"
  }
};

const TOPOLOGY_PORT_ROLES = [
  "Entroncamento — Link Dedicado (Infotec / Netis)",
  "Entroncamento — Internet Banda Larga (PPPoE / DHCP)",
  "Transporte — Lan-to-Lan Infotec (Matriz ↔ Obras)",
  "Transporte — Túnel VPN WireGuard",
  "Distribuição Local (Trunk 802.1Q — 4 VLANs)",
  "Entrega Pontual — Servidor Físico (Dell R420)",
  "Entrega Pontual — Storage NAS",
  "Entrega Pontual — Access Point (Modo Bridge Puro)",
  "Entrega Pontual — Switch Periférico / Impressora",
  "Entrega Pontual — CFTV / NVR (PoE)",
  "Entrega Pontual — Catraca Facial (PoE)",
  "Entrega Pontual — Estação Corporativa",
  "Quarentena / Desabilitada (Segurança)"
];

const TOPOLOGY_PORT_HEALTH = {
  UP: { label: "UP (Saudável)", dot: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-800 border-emerald-200", hex: "#10b981" },
  DEGRADED: { label: "SATURAÇÃO / ALERTA", dot: "bg-amber-500 animate-pulse", badge: "bg-amber-100 text-amber-800 border-amber-200", hex: "#f59e0b" },
  DOWN: { label: "DOWN (Queda / Falha)", dot: "bg-rose-600 animate-pulse", badge: "bg-rose-100 text-rose-800 border-rose-200", hex: "#e11d48" },
  ADMIN_DOWN: { label: "Desativada (Admin)", dot: "bg-slate-400", badge: "bg-slate-100 text-slate-600 border-slate-200", hex: "#94a3b8" }
};

const TOPOLOGY_LINK_TYPES = {
  wan: { label: "Link Dedicado / ISP", color: "#ea580c", dash: "", defaultMedia: "Fibra Óptica Monomodo" },
  banda_larga: { label: "Internet Banda Larga", color: "#f97316", dash: "4,3", defaultMedia: "Fibra / Cabo Banda Larga (PPPoE/DHCP)" },
  lantolan: { label: "Lan-to-Lan Infotec", color: "#0284c7", dash: "8,4", defaultMedia: "Transporte Lan-to-Lan Infotec" },
  wireguard: { label: "Transporte WireGuard", color: "#0891b2", dash: "8,4", defaultMedia: "Túnel VPN WireGuard (Criptografado)" },
  trunk_poe: { label: "Trunk 802.1Q / PoE+", color: "#334155", dash: "", defaultMedia: "CAT6 (Gigabit PoE+)" },
  corp: { label: "VLAN Corporativa", color: "#2563eb", dash: "", defaultMedia: "CAT6 (Gigabit)" },
  visitantes: { label: "VLAN Visitantes (Bridge)", color: "#d97706", dash: "6,4", defaultMedia: "CAT6 (Gigabit PoE+)" },
  cftv: { label: "VLAN CFTV (PoE)", color: "#7c3aed", dash: "", defaultMedia: "CAT5e/CAT6 (PoE)" },
  catracas: { label: "VLAN Catracas (PoE)", color: "#059669", dash: "", defaultMedia: "CAT6 (PoE Isolado)" },
  virtual: { label: "vSwitch / Hypervisor", color: "#0d9488", dash: "4,3", defaultMedia: "vSwitch Interno (10 Gbps)" }
};

const TOPOLOGY_MEDIA_OPTIONS = [
  "CAT6 (Gigabit PoE+)",
  "CAT5e (Fast/Gigabit)",
  "Fibra Óptica Monomodo",
  "Transporte Lan-to-Lan Infotec",
  "Fibra / Cabo Banda Larga (PPPoE/DHCP)",
  "Túnel VPN WireGuard (Criptografado)",
  "vSwitch Interno (10 Gbps)",
  "Rádio / Enlace Ponto-a-Ponto",
  "Wi-Fi Corporativo (802.1X)"
];

const TOPOLOGY_GROUP_COLORS = {
  indigo: { label: "Roxo / Índigo", stroke: "#6366f1", fill: "rgba(99, 102, 241, 0.09)" },
  cyan: { label: "Ciano / Rede", stroke: "#06b6d4", fill: "rgba(6, 182, 212, 0.09)" },
  emerald: { label: "Verde / Seguro", stroke: "#10b981", fill: "rgba(16, 185, 129, 0.09)" },
  amber: { label: "Âmbar / Wi-Fi", stroke: "#f59e0b", fill: "rgba(245, 158, 11, 0.09)" },
  rose: { label: "Vermelho / Crítico", stroke: "#f43f5e", fill: "rgba(244, 63, 94, 0.09)" },
  slate: { label: "Grafite / Rack", stroke: "#94a3b8", fill: "rgba(148, 163, 184, 0.10)" }
};

const TOPOLOGY_PRIMARY_ROLES = [
  "Link WAN / Redundância",
  "Transporte Lan-to-Lan / VPN",
  "Roteamento & Firewall de Borda",
  "Distribuição de Rede (Core)",
  "Distribuição de Rede (Acesso)",
  "Fornece Wi-Fi (Modo Bridge)",
  "Acesso a Setores / Paredes",
  "Armazenamento / Backup",
  "Servidor / Virtualização / ERP",
  "Monitoramento CFTV / Câmeras",
  "Controle Biométrico (NR-18)",
  "Impressão / Periférico Local",
  "Estação de Trabalho / Endpoint"
];

function getDefaultPrimaryRoleForType(type) {
  const map = {
    isp: "Link WAN / Redundância",
    banda_larga: "Link WAN / Redundância",
    transporte: "Transporte Lan-to-Lan / VPN",
    mikrotik: "Roteamento & Firewall de Borda",
    switch_poe: "Distribuição de Rede (Core)",
    switch_periferico: "Acesso a Setores / Paredes",
    server: "Servidor / Virtualização / ERP",
    vm: "Servidor / Virtualização / ERP",
    nas: "Armazenamento / Backup",
    ap: "Fornece Wi-Fi (Modo Bridge)",
    cftv: "Monitoramento CFTV / Câmeras",
    catraca: "Controle Biométrico (NR-18)",
    printer: "Impressão / Periférico Local",
    endpoint: "Estação de Trabalho / Endpoint"
  };
  return map[type] || "Distribuição de Rede";
}

function getNodePrimaryRole(node) {
  return (node && node.primaryRole) ? node.primaryRole : getDefaultPrimaryRoleForType(node && node.type);
}

function getNodeFeedsSummary(node) {
  if (!node) return "";
  if (node.feedsDownstream) return node.feedsDownstream;
  if (node.notes) return node.notes.replace(/^Obs:\s*/i, "");
  return "";
}

function countSubTopologyNodes(subTopo) {
  if (!subTopo || !Array.isArray(subTopo.nodes)) return 0;
  return subTopo.nodes.length;
}

const NetworkTopologyState = {
  viewMode: "global", // 'global' | 'unit' | 'tree'
  previousViewMode: "global",
  activeUnitId: "MATRIZ-001",
  subPath: [], // [{ nodeId, nodeName }] para sub-topologias aninhadas em qualquer profundidade
  selectedNodeId: null,
  selectedLinkId: null,
  selectedGroupId: null,
  linkMode: false,
  linkSourceId: null,
  activeLinkType: "trunk_poe",
  activeMediaType: "CAT6 (Gigabit PoE+)",
  draggingNodeId: null,
  justDragged: false,
  dragOffsetX: 0,
  dragOffsetY: 0,
  isFullscreen: false,
  toolbarCollapsed: false,
  inspectorOpen: false,
  exportMenuOpen: false,
  labelVisibility: "always", // 'always' (Sempre Visíveis) | 'hover' (Apenas no Hover)
  hoveredLinkId: null,
  treeCollapsedIds: {},
  treeSearch: "",
  zoom: 1,
  panX: 0,
  panY: 0,
  isPanning: false,
  telemetry: {
    enabled: (() => {
      try { return localStorage.getItem("AC_ENGENHARIA_TELEMETRY_ENABLED_V1") === "true"; } catch { return false; }
    })(),
    available: false,
    online: false,
    ageSeconds: null,
    receivedAt: null,
    polledAtMs: 0,
    snapshot: null,
    nodesByIp: {},
    rogueDevices: [],
    rogueModalOpen: false,
    pollTimer: null,
    tickTimer: null,
    lastRenderedKey: ""
  },
  maps: {}
};

// ============================================================================
// TELEMETRIA EM TEMPO REAL (PUSH-ONLY / POLLING 30s / LEDS / INTRUSOS)
// ============================================================================
function topoStripCidr(ip) {
  return String(ip || "").split("/")[0].trim();
}

function topoNormalizeMac(mac) {
  const hex = String(mac || "").toUpperCase().replace(/[^0-9A-F]/g, "");
  if (hex.length !== 12) return String(mac || "").trim().toUpperCase();
  return hex.match(/.{2}/g).join(":");
}

function collectRegisteredTopologyMacs() {
  const known = new Set();
  function walkMap(m) {
    if (!m || !Array.isArray(m.nodes)) return;
    m.nodes.forEach(n => {
      if (n.mac) {
        const norm = topoNormalizeMac(n.mac);
        if (norm && norm !== "00:00:00:00:00:00") known.add(norm);
      }
      if (n.subTopology) walkMap(n.subTopology);
    });
  }
  const units = getTopologyUnits();
  units.forEach(u => walkMap(getTopologyMapForUnit(u)));
  return known;
}

function getTelemetryLiveAgeSeconds() {
  const t = NetworkTopologyState.telemetry;
  if (!t || !t.available || t.ageSeconds === null || t.ageSeconds === undefined) return null;
  const elapsed = t.polledAtMs ? Math.max(0, Math.floor((Date.now() - t.polledAtMs) / 1000)) : 0;
  return t.ageSeconds + elapsed;
}

function isTopologyTelemetryOnline() {
  if (!NetworkTopologyState.telemetry || !NetworkTopologyState.telemetry.enabled) return false;
  const age = getTelemetryLiveAgeSeconds();
  return age !== null && age <= 180; // Offline após 3 minutos sem receber dados
}

function formatTelemetryAgeLabel(ageSec) {
  if (ageSec === null || ageSec === undefined) return "Offline";
  if (ageSec < 60) return `há ${ageSec}s`;
  const mins = Math.floor(ageSec / 60);
  const rem = ageSec % 60;
  return rem > 0 ? `há ${mins}m ${rem}s` : `há ${mins}m`;
}

function getNodeLiveTelemetry(node) {
  if (!node || !isTopologyTelemetryOnline()) return null;
  const bareIp = topoStripCidr(node.ip);
  if (!bareIp) return null;
  const entry = NetworkTopologyState.telemetry.nodesByIp[bareIp];
  if (!entry) return null;

  const isDown = entry.status === "down";
  const latency = typeof entry.latency_ms === "number" && Number.isFinite(entry.latency_ms) ? entry.latency_ms : null;
  const isHighLatency = !isDown && latency !== null && latency >= 100;

  let ledClass = "bg-emerald-500";
  let badgeText = latency !== null ? `${latency}ms` : "UP";
  let badgeClass = "bg-emerald-100 text-emerald-800 border border-emerald-300";
  if (isDown) {
    ledClass = "bg-rose-600 animate-pulse";
    badgeText = "OFFLINE";
    badgeClass = "bg-rose-100 text-rose-800 border border-rose-300 animate-pulse";
  } else if (isHighLatency) {
    ledClass = "bg-amber-400 animate-pulse";
    badgeText = `${latency}ms • Alta`;
    badgeClass = "bg-amber-100 text-amber-900 border border-amber-300";
  }

  return {
    matched: true,
    ip: bareIp,
    status: entry.status,
    latency_ms: latency,
    isDown,
    isHighLatency,
    ledClass,
    badgeText,
    badgeClass,
    ports: Array.isArray(entry.ports) ? entry.ports : []
  };
}

function getPortLiveTelemetry(node, iface) {
  const tNode = getNodeLiveTelemetry(node);
  if (!tNode || !tNode.ports || tNode.ports.length === 0 || !iface || !iface.port) return null;
  const ifaceName = String(iface.port).toLowerCase().trim();
  const tokens = ifaceName.split(/[\s/,()–-]+/).filter(Boolean);
  const match = tNode.ports.find(p => {
    const pName = String(p.name || "").toLowerCase().trim();
    if (!pName) return false;
    return pName === ifaceName || tokens.includes(pName) || ifaceName.includes(pName);
  });
  if (!match) return null;
  return {
    matched: true,
    name: match.name,
    running: Boolean(match.running),
    health: match.running ? "UP" : "DOWN"
  };
}

function isLinkTelemetryDown(map, lk) {
  if (!isTopologyTelemetryOnline() || !map || !lk) return false;
  const src = (map.nodes || []).find(n => n.id === lk.from);
  const dst = (map.nodes || []).find(n => n.id === lk.to);
  const srcT = getNodeLiveTelemetry(src);
  const dstT = getNodeLiveTelemetry(dst);
  return Boolean((srcT && srcT.isDown) || (dstT && dstT.isDown));
}

function applyTopologyTelemetryResponse(data) {
  const t = NetworkTopologyState.telemetry;
  if (!data || !data.available || !data.snapshot) {
    const changed = t.online || t.available;
    t.available = false;
    t.online = false;
    t.ageSeconds = null;
    t.receivedAt = null;
    t.polledAtMs = Date.now();
    t.snapshot = null;
    t.nodesByIp = {};
    t.rogueDevices = [];
    if (changed) safeRefreshTelemetryView();
    return;
  }

  const snap = data.snapshot;
  const nodesByIp = {};
  (Array.isArray(snap.nodes) ? snap.nodes : []).forEach(n => {
    const bare = topoStripCidr(n.ip);
    if (bare) nodesByIp[bare] = n;
  });

  const knownMacs = collectRegisteredTopologyMacs();
  const rogueDevices = (Array.isArray(snap.rogue_devices) ? snap.rogue_devices : [])
    .filter(r => {
      const norm = topoNormalizeMac(r.mac);
      return !norm || !knownMacs.has(norm);
    });

  t.available = true;
  t.ageSeconds = typeof data.age_seconds === "number" ? data.age_seconds : 0;
  t.receivedAt = data.received_at || snap.received_at || null;
  t.polledAtMs = Date.now();
  t.online = t.ageSeconds <= 180;
  t.snapshot = snap;
  t.nodesByIp = nodesByIp;
  t.rogueDevices = rogueDevices;

  const renderKey = JSON.stringify({ online: t.online, receivedAt: t.receivedAt, nodesByIp, rogueCount: rogueDevices.length });
  if (renderKey !== t.lastRenderedKey) {
    t.lastRenderedKey = renderKey;
    safeRefreshTelemetryView();
  } else {
    updateTopologyTelemetryBadgeDom();
  }
}

function safeRefreshTelemetryView() {
  if (NetworkTopologyState.draggingNodeId || NetworkTopologyState.isPanning) return;
  const activeTag = document.activeElement && document.activeElement.tagName;
  if (activeTag && ["INPUT", "TEXTAREA", "SELECT"].includes(activeTag)) {
    updateTopologyTelemetryBadgeDom();
    return;
  }
  if (isTopologyWorkspaceVisible()) {
    renderNetworkTopologyWorkspace();
  }
}

function isTopologyWorkspaceVisible() {
  if (NetworkTopologyState.isFullscreen) return true;
  const ws = getVisibleTopologyWorkspace();
  return Boolean(ws && ws.offsetParent !== null && !ws.closest(".hidden"));
}

function updateTopologyTelemetryBadgeDom() {
  const online = isTopologyTelemetryOnline();
  const age = getTelemetryLiveAgeSeconds();
  document.querySelectorAll('[data-topo-telemetry-age="true"]').forEach(el => {
    el.textContent = online ? `Online (${formatTelemetryAgeLabel(age)})` : "Offline";
  });
  document.querySelectorAll('[data-topo-telemetry-dot="true"]').forEach(el => {
    el.className = online
      ? "w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"
      : "w-2 h-2 rounded-full bg-slate-400 shrink-0";
  });
}

async function pollTopologyTelemetry(force = false) {
  if (!NetworkTopologyState.telemetry.enabled) return;
  if (!force && !isTopologyWorkspaceVisible()) return;
  if (typeof window.fetchTopologyTelemetrySnapshot !== "function") return;
  const res = await window.fetchTopologyTelemetrySnapshot();
  if (res && res.ok) {
    applyTopologyTelemetryResponse(res);
  }
}

function stopTopologyTelemetryPolling() {
  const t = NetworkTopologyState.telemetry;
  if (t.pollTimer) {
    clearInterval(t.pollTimer);
    t.pollTimer = null;
  }
  if (t.tickTimer) {
    clearInterval(t.tickTimer);
    t.tickTimer = null;
  }
}

function toggleTopologyTelemetryEnabled(forceState = null) {
  const t = NetworkTopologyState.telemetry;
  const next = forceState !== null ? Boolean(forceState) : !t.enabled;
  t.enabled = next;
  try {
    localStorage.setItem("AC_ENGENHARIA_TELEMETRY_ENABLED_V1", next ? "true" : "false");
  } catch {}
  if (next) {
    ensureTopologyTelemetryPolling();
    pollTopologyTelemetry(true);
    if (window.showToast) window.showToast("Telemetria em Tempo Real ativada (polling 30s).", "info");
  } else {
    stopTopologyTelemetryPolling();
    t.online = false;
    t.rogueModalOpen = false;
    if (window.showToast) window.showToast("Telemetria pausada em Standby (zero requisições em segundo plano).", "info");
  }
  renderNetworkTopologyWorkspace();
}

function ensureTopologyTelemetryPolling() {
  const t = NetworkTopologyState.telemetry;
  if (!t.enabled) {
    stopTopologyTelemetryPolling();
    return;
  }
  if (!t.pollTimer && typeof setInterval === "function") {
    pollTopologyTelemetry(true);
    t.pollTimer = setInterval(() => {
      if (t.enabled && isTopologyWorkspaceVisible()) pollTopologyTelemetry(false);
    }, 30000);
  }
  if (!t.tickTimer && typeof setInterval === "function") {
    t.tickTimer = setInterval(() => {
      if (!t.enabled || !isTopologyWorkspaceVisible()) return;
      const wasOnline = t.online;
      const nowOnline = isTopologyTelemetryOnline();
      if (wasOnline !== nowOnline) {
        t.online = nowOnline;
        safeRefreshTelemetryView();
      } else {
        updateTopologyTelemetryBadgeDom();
      }
    }, 5000);
  }
}

function toggleTopologyRogueModal(event) {
  if (event) event.stopPropagation();
  NetworkTopologyState.telemetry.rogueModalOpen = !NetworkTopologyState.telemetry.rogueModalOpen;
  renderNetworkTopologyWorkspace();
}

function closeTopologyRogueModal() {
  if (NetworkTopologyState.telemetry.rogueModalOpen) {
    NetworkTopologyState.telemetry.rogueModalOpen = false;
    renderNetworkTopologyWorkspace();
  }
}

function copyRogueMacToClipboard(mac) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(mac).catch(() => {});
  }
  if (window.showToast) {
    window.showToast(`MAC ${mac} copiado para bloqueio/auditoria no MikroTik.`, "info");
  }
}

function renderTopologyTelemetryHeaderControlsHtml(dark = false) {
  const enabled = Boolean(NetworkTopologyState.telemetry && NetworkTopologyState.telemetry.enabled);
  const online = isTopologyTelemetryOnline();
  const age = getTelemetryLiveAgeSeconds();
  const rogues = NetworkTopologyState.telemetry.rogueDevices || [];
  const pillCls = dark
    ? (online
      ? "px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
      : "px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[10.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors")
    : (online
      ? "px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
      : "px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-600 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors");

  const statusText = !enabled
    ? "Standby"
    : online
    ? `Online (${formatTelemetryAgeLabel(age)})`
    : "Offline";

  const tooltipText = !enabled
    ? "Telemetria Push-Only em Standby (nenhuma requisição em segundo plano). Clique para ativar quando o agente coletor estiver rodando."
    : "Telemetria ativa (polling 30s). Clique para pausar em Standby.";

  const rogueBtnHtml = (enabled && online && rogues.length > 0) ? `
    <button
      type="button"
      onclick="toggleTopologyRogueModal(event)"
      class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs animate-pulse"
      title="Dispositivos não cadastrados detectados na rede (clique para inspecionar)"
    >
      <i data-lucide="shield-alert" class="w-3.5 h-3.5"></i>
      <span>${rogues.length} Intruso(s)</span>
    </button>
  ` : "";

  return `
    <button type="button" onclick="toggleTopologyTelemetryEnabled()" class="${pillCls}" title="${tooltipText}">
      <span data-topo-telemetry-dot="true" class="w-2 h-2 rounded-full ${online ? 'bg-emerald-400 animate-pulse' : enabled ? 'bg-amber-400' : 'bg-slate-400'} shrink-0"></span>
      <span>Telemetria: <strong data-topo-telemetry-age="true">${statusText}</strong></span>
    </button>
    ${rogueBtnHtml}
  `;
}

function renderTopologyRogueModalHtml() {
  const t = NetworkTopologyState.telemetry;
  if (!t.rogueModalOpen) return "";
  const rogues = t.rogueDevices || [];
  return `
    <div
      style="position:fixed; inset:0; z-index:9650; background:rgba(2,6,23,0.65); display:flex; align-items:center; justify-content:center; padding:16px;"
      onclick="closeTopologyRogueModal()"
      onmousedown="event.stopPropagation()"
    >
      <div
        class="bg-white rounded-2xl border border-rose-300 shadow-2xl w-full max-w-xl overflow-hidden"
        onclick="event.stopPropagation()"
      >
        <div class="px-4 py-3 bg-rose-700 text-white flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <i data-lucide="shield-alert" class="w-5 h-5 text-rose-200"></i>
            <div>
              <div class="text-sm font-extrabold">Dispositivos Desconhecidos Detectados (Rogue Devices)</div>
              <div class="text-[11px] text-rose-100">MACs ativos na rede não cadastrados na topologia SGSI • Coletor: ${topoEscapeHtml(t.snapshot?.source || "matriz-collector")}</div>
            </div>
          </div>
          <button type="button" onclick="closeTopologyRogueModal()" class="w-7 h-7 rounded-lg bg-rose-800 hover:bg-rose-900 text-white font-bold text-xs cursor-pointer">✕</button>
        </div>
        <div class="p-4 max-h-[65vh] overflow-y-auto space-y-2">
          ${rogues.length === 0 ? `<p class="text-xs text-slate-500 text-center py-4">Nenhum dispositivo desconhecido ativo no último snapshot.</p>` : `
            <table class="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
              <thead class="bg-slate-100 text-slate-700">
                <tr>
                  <th class="py-2 px-3">IP Detectado</th>
                  <th class="py-2 px-3">MAC Address</th>
                  <th class="py-2 px-3">Interface / Bridge</th>
                  <th class="py-2 px-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                ${rogues.map(r => `
                  <tr class="hover:bg-rose-50/40">
                    <td class="py-2 px-3 font-mono font-bold text-slate-900">${topoEscapeHtml(r.ip || "—")}</td>
                    <td class="py-2 px-3 font-mono text-rose-700 font-bold">${topoEscapeHtml(topoNormalizeMac(r.mac) || "—")}</td>
                    <td class="py-2 px-3 font-mono text-slate-600">${topoEscapeHtml(r.interface || "—")}</td>
                    <td class="py-2 px-3 text-right">
                      <button type="button" onclick="copyRogueMacToClipboard('${topoEscapeHtml(topoNormalizeMac(r.mac))}')" class="px-2 py-1 rounded bg-slate-900 hover:bg-slate-700 text-white text-[10px] font-bold cursor-pointer">Copiar MAC</button>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          `}
        </div>
        <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>Ação recomendada: cadastrar ativo legítimo ou isolar na VLAN Quarentena (ISO 27001 A.8.20).</span>
          <button type="button" onclick="closeTopologyRogueModal()" class="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer">Fechar</button>
        </div>
      </div>
    </div>
  `;
}

function ensureTopologyInteractiveStyles() {
  if (typeof document === "undefined" || !document.head) return;
  if (document.getElementById("topo-interactive-styles")) return;
  const style = document.createElement("style");
  style.id = "topo-interactive-styles";
  style.textContent = `
    #topo-canvas-stage .topo-link-group,
    #topo-canvas-stage .topo-label-group {
      transition: opacity 130ms ease;
    }
    #topo-canvas-stage.topo-hovering-link .topo-link-group:not(.topo-link-active) {
      opacity: 0.24;
    }
    #topo-canvas-stage.topo-hovering-link .topo-label-group:not(.topo-link-active) {
      opacity: 0.22;
    }
    #topo-canvas-stage.topo-labels-hover .topo-label-group:not(.topo-link-active):not(.topo-link-selected) {
      opacity: 0;
      pointer-events: none !important;
    }
    #topo-canvas-stage .topo-link-group.topo-link-active .topo-link-stroke {
      stroke-width: 4.6px !important;
      filter: drop-shadow(0 0 6px rgba(56, 189, 248, 0.85));
    }
    #topo-canvas-stage .topo-label-group.topo-link-active rect {
      stroke-width: 2px !important;
      filter: drop-shadow(0 0 7px rgba(56, 189, 248, 0.75));
    }
  `;
  document.head.appendChild(style);
}

function highlightTopologyLink(linkId) {
  NetworkTopologyState.hoveredLinkId = linkId;
  const stage = getActiveTopologyStage();
  if (!stage) return;
  stage.classList.add("topo-hovering-link");
  stage.querySelectorAll(".topo-link-active").forEach(el => el.classList.remove("topo-link-active"));
  const linkGroup = stage.querySelector(`[data-link-id="${linkId}"]`);
  const labelGroup = stage.querySelector(`[data-link-label-id="${linkId}"]`);
  if (linkGroup) {
    linkGroup.classList.add("topo-link-active");
    if (linkGroup.parentNode) linkGroup.parentNode.appendChild(linkGroup);
  }
  if (labelGroup) {
    labelGroup.classList.add("topo-link-active");
    if (labelGroup.parentNode) labelGroup.parentNode.appendChild(labelGroup);
  }
}

function clearTopologyLinkHighlight() {
  NetworkTopologyState.hoveredLinkId = null;
  const stage = getActiveTopologyStage();
  if (!stage) return;
  stage.classList.remove("topo-hovering-link");
  stage.querySelectorAll(".topo-link-active").forEach(el => el.classList.remove("topo-link-active"));
}

function toggleTopologyLabelMode() {
  NetworkTopologyState.labelVisibility = NetworkTopologyState.labelVisibility === "always" ? "hover" : "always";
  renderNetworkTopologyWorkspace();
}

function toggleTopologyExportMenu(event) {
  if (event) event.stopPropagation();
  NetworkTopologyState.exportMenuOpen = !NetworkTopologyState.exportMenuOpen;
  renderNetworkTopologyWorkspace();
}

function closeTopologyExportMenu() {
  if (NetworkTopologyState.exportMenuOpen) {
    NetworkTopologyState.exportMenuOpen = false;
    renderNetworkTopologyWorkspace();
  }
}

function renderTopologyExportDropdownHtml(dark = false) {
  const btnCls = dark
    ? "px-2.5 py-1 rounded-lg bg-[#004b93] hover:bg-[#0284c7] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
    : "px-3 py-1.5 rounded-lg bg-[#004b93] hover:bg-[#003d78] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs";
  const menuHtml = NetworkTopologyState.exportMenuOpen ? `
    <div
      style="position:absolute; right:0; top:calc(100% + 6px); min-width:255px; z-index:9650;"
      class="rounded-xl bg-white border border-slate-200 shadow-2xl py-1.5 text-left text-xs text-slate-800"
      onmousedown="event.stopPropagation()"
      onclick="event.stopPropagation()"
    >
      <div class="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-100">Exportação Alta Resolução</div>
      <button type="button" onclick="NetworkTopologyState.exportMenuOpen=false; renderNetworkTopologyWorkspace(); exportTopologyPNG();" class="w-full px-3 py-2 hover:bg-blue-50 text-left flex items-center gap-2 cursor-pointer">
        <i data-lucide="image" class="w-4 h-4 text-cyan-600 shrink-0"></i>
        <div>
          <div class="font-bold text-slate-900">Exportar Imagem (PNG 2x/3x)</div>
          <div class="text-[10px] text-slate-500">Bounding box completo sem cortes</div>
        </div>
      </button>
      <button type="button" onclick="NetworkTopologyState.exportMenuOpen=false; renderNetworkTopologyWorkspace(); exportTopologyAuditPDF();" class="w-full px-3 py-2 hover:bg-blue-50 text-left flex items-center gap-2 cursor-pointer">
        <i data-lucide="file-check-2" class="w-4 h-4 text-[#004b93] shrink-0"></i>
        <div>
          <div class="font-bold text-slate-900">Exportar Relatório Técnico (PDF A4)</div>
          <div class="text-[10px] text-slate-500">Paisagem + SHA-256 + Inventário</div>
        </div>
      </button>
      ${NetworkTopologyState.viewMode === "unit" ? `
        <div class="border-t border-slate-100 mt-1 pt-1">
          <button type="button" onclick="NetworkTopologyState.exportMenuOpen=false; renderNetworkTopologyWorkspace(); exportTopologyJSON();" class="w-full px-3 py-1.5 hover:bg-slate-50 text-left flex items-center gap-2 cursor-pointer text-[11px] text-slate-600">
            <i data-lucide="code-2" class="w-3.5 h-3.5 text-slate-500 shrink-0"></i>
            <span>Backup Estruturado (JSON)</span>
          </button>
        </div>
      ` : ""}
    </div>
  ` : "";
  return `
    <div class="relative inline-block" onmousedown="event.stopPropagation()">
      <button type="button" onclick="toggleTopologyExportMenu(event)" class="${btnCls}" title="Exportar Topologia em PNG Alta Resolução ou PDF A4">
        <i data-lucide="download" class="w-3.5 h-3.5"></i>
        <span>Exportar</span>
        <i data-lucide="chevron-down" class="w-3 h-3 opacity-80"></i>
      </button>
      ${menuHtml}
    </div>
  `;
}

function getVisibleTopologyWorkspace() {
  const candidates = [
    document.getElementById("module-topology-workspace"),
    document.getElementById("secops-topology-workspace")
  ].filter(Boolean);
  if (document.fullscreenElement && candidates.includes(document.fullscreenElement)) {
    return document.fullscreenElement;
  }
  return candidates.find(el => el.offsetParent !== null && !el.closest(".hidden")) || candidates[0] || null;
}

function getActiveTopologyViewport() {
  const ws = getVisibleTopologyWorkspace();
  if (!ws) return null;
  return ws.querySelector("#topo-canvas-viewport");
}

function getActiveTopologyStage() {
  const ws = getVisibleTopologyWorkspace();
  if (!ws) return null;
  return ws.querySelector("#topo-canvas-stage");
}

function applyTopologyTransform() {
  const ws = getVisibleTopologyWorkspace();
  const stage = ws ? ws.querySelector("#topo-canvas-stage") : null;
  const vp = ws ? ws.querySelector("#topo-canvas-viewport") : null;
  if (stage) {
    stage.style.transform = `translate(${NetworkTopologyState.panX}px, ${NetworkTopologyState.panY}px) scale(${NetworkTopologyState.zoom})`;
  }
  if (vp) {
    vp.style.backgroundPosition = `${NetworkTopologyState.panX}px ${NetworkTopologyState.panY}px`;
  }
  const pct = `${Math.round(NetworkTopologyState.zoom * 100)}%`;
  document.querySelectorAll('[data-topo-zoom-label="true"]').forEach(el => {
    el.textContent = pct;
  });
}

function renderTopologyZoomControlsHtml() {
  const pct = Math.round(NetworkTopologyState.zoom * 100);
  return `
    <div
      class="absolute bottom-3.5 right-3.5 z-40 flex items-center gap-1 rounded-xl bg-slate-900/95 border border-slate-700/90 px-1.5 py-1.5 shadow-xl backdrop-blur-xs"
      onmousedown="event.stopPropagation()"
      onclick="event.stopPropagation()"
    >
      <button type="button" onclick="zoomTopology(-0.15)" class="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 flex items-center justify-center cursor-pointer transition-colors" title="Diminuir Zoom (-)">
        <i data-lucide="zoom-out" class="w-3.5 h-3.5"></i>
      </button>
      <button type="button" onclick="resetTopologyZoom()" data-topo-zoom-label="true" class="min-w-[46px] px-1.5 h-7 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-cyan-300 font-mono text-[11px] font-bold cursor-pointer transition-colors" title="Resetar Zoom para 100%">
        ${pct}%
      </button>
      <button type="button" onclick="zoomTopology(0.15)" class="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 flex items-center justify-center cursor-pointer transition-colors" title="Aumentar Zoom (+)">
        <i data-lucide="zoom-in" class="w-3.5 h-3.5"></i>
      </button>
      <div class="w-px h-5 bg-slate-700 mx-0.5"></div>
      <button type="button" onclick="fitTopologyToScreen()" class="px-2.5 h-7 rounded-lg bg-[#004b93] hover:bg-[#0284c7] text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors" title="Ajustar Topologia à Tela (Fit to Screen)">
        <i data-lucide="scan" class="w-3.5 h-3.5"></i>
        <span>Ajustar</span>
      </button>
    </div>
  `;
}

function zoomTopology(delta, anchorX = null, anchorY = null) {
  const prevZoom = NetworkTopologyState.zoom || 1;
  const nextZoom = Math.max(0.4, Math.min(2.2, Number((prevZoom + delta).toFixed(2))));
  if (nextZoom === prevZoom) return;

  const vp = getActiveTopologyViewport();
  if (vp) {
    const rect = vp.getBoundingClientRect();
    const cx = anchorX !== null ? anchorX : rect.width / 2;
    const cy = anchorY !== null ? anchorY : rect.height / 2;
    const worldX = (cx - NetworkTopologyState.panX) / prevZoom;
    const worldY = (cy - NetworkTopologyState.panY) / prevZoom;
    NetworkTopologyState.panX = Math.round(cx - worldX * nextZoom);
    NetworkTopologyState.panY = Math.round(cy - worldY * nextZoom);
  }
  NetworkTopologyState.zoom = nextZoom;
  applyTopologyTransform();
}

function resetTopologyZoom() {
  NetworkTopologyState.zoom = 1;
  NetworkTopologyState.panX = 0;
  NetworkTopologyState.panY = 0;
  applyTopologyTransform();
}

function fitTopologyToScreen() {
  const vp = getActiveTopologyViewport();
  const stage = getActiveTopologyStage();
  if (!vp || !stage) return;

  const vpW = vp.clientWidth;
  const vpH = vp.clientHeight;
  if (!vpW || !vpH) return;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  if (NetworkTopologyState.viewMode === "unit") {
    const { map } = getActiveTopologyMap();
    if (map && Array.isArray(map.nodes) && map.nodes.length > 0) {
      map.nodes.forEach(n => {
        const el = stage.querySelector(`[data-node-id="${n.id}"]`);
        const w = el ? el.offsetWidth : 158;
        const h = el ? el.offsetHeight : 108;
        if (n.x < minX) minX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.x + w > maxX) maxX = n.x + w;
        if (n.y + h > maxY) maxY = n.y + h;
      });
      if (Array.isArray(map.groups)) {
        map.groups.forEach(g => {
          if (g.x < minX) minX = g.x;
          if (g.y - 14 < minY) minY = g.y - 14;
          if (g.x + g.w > maxX) maxX = g.x + g.w;
          if (g.y + g.h > maxY) maxY = g.y + g.h;
        });
      }
    }
  } else {
    const globalCards = stage.querySelectorAll("[data-global-unit-id]");
    if (globalCards.length > 0) {
      globalCards.forEach(el => {
        const x = parseFloat(el.style.left) || 0;
        const y = parseFloat(el.style.top) || 0;
        const w = el.offsetWidth || 220;
        const h = el.offsetHeight || 180;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x + w > maxX) maxX = x + w;
        if (y + h > maxY) maxY = y + h;
      });
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
    minX = 0;
    minY = 0;
    maxX = 1160;
    maxY = 700;
  }

  const contentPad = 24;
  minX -= contentPad;
  minY -= contentPad;
  maxX += contentPad;
  maxY += contentPad;

  const contentW = Math.max(260, maxX - minX);
  const contentH = Math.max(200, maxY - minY);
  const vpPad = 32;
  const scaleX = (vpW - vpPad * 2) / contentW;
  const scaleY = (vpH - vpPad * 2) / contentH;
  const fitZoom = Math.max(0.35, Math.min(1.25, Number(Math.min(scaleX, scaleY).toFixed(2))));

  NetworkTopologyState.zoom = fitZoom;
  NetworkTopologyState.panX = Math.round((vpW - contentW * fitZoom) / 2 - minX * fitZoom);
  NetworkTopologyState.panY = Math.round((vpH - contentH * fitZoom) / 2 - minY * fitZoom);
  applyTopologyTransform();
}

function handleTopologyWheel(event) {
  event.preventDefault();
  const vp = event.currentTarget;
  const rect = vp.getBoundingClientRect();
  const anchorX = event.clientX - rect.left;
  const anchorY = event.clientY - rect.top;
  const delta = event.deltaY < 0 ? 0.1 : -0.1;
  zoomTopology(delta, anchorX, anchorY);
}

function startTopologyPan(event) {
  if (event.button !== 0) return;
  if (event.target.closest("[data-node-id], [data-global-unit-id], [data-group-header], [data-group-resize], button, select, input, textarea, a, svg g.cursor-pointer")) return;
  if (NetworkTopologyState.exportMenuOpen) {
    NetworkTopologyState.exportMenuOpen = false;
    renderNetworkTopologyWorkspace();
    return;
  }
  const vp = event.currentTarget;
  NetworkTopologyState.isPanning = true;
  const startX = event.clientX;
  const startY = event.clientY;
  const originPanX = NetworkTopologyState.panX;
  const originPanY = NetworkTopologyState.panY;
  vp.classList.add("cursor-grabbing");

  const onMove = (mv) => {
    if (!NetworkTopologyState.isPanning) return;
    NetworkTopologyState.panX = Math.round(originPanX + (mv.clientX - startX));
    NetworkTopologyState.panY = Math.round(originPanY + (mv.clientY - startY));
    applyTopologyTransform();
  };

  const onUp = () => {
    NetworkTopologyState.isPanning = false;
    vp.classList.remove("cursor-grabbing");
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
  };

  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
}

function toggleTopologyFullscreen(forceState = null) {
  const next = forceState !== null ? Boolean(forceState) : !NetworkTopologyState.isFullscreen;
  if (next === NetworkTopologyState.isFullscreen) return;

  NetworkTopologyState.isFullscreen = next;
  if (next) {
    document.body.style.overflow = "hidden";
    const ws = getVisibleTopologyWorkspace();
    renderNetworkTopologyWorkspace();
    if (ws && typeof ws.requestFullscreen === "function" && !document.fullscreenElement) {
      ws.requestFullscreen().catch(() => {
        // Fallback CSS fixed (100vw x 100vh, z-index 9000) já ativo
      });
    }
    requestAnimationFrame(() => {
      setTimeout(() => fitTopologyToScreen(), 60);
    });
  } else {
    document.body.style.overflow = "";
    NetworkTopologyState.inspectorOpen = false;
    if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
      document.exitFullscreen().catch(() => {});
    }
    NetworkTopologyState.zoom = 1;
    NetworkTopologyState.panX = 0;
    NetworkTopologyState.panY = 0;
    renderNetworkTopologyWorkspace();
  }
}

function toggleTopologyToolbar() {
  NetworkTopologyState.toolbarCollapsed = !NetworkTopologyState.toolbarCollapsed;
  renderNetworkTopologyWorkspace();
}

function openTopologyInspector() {
  NetworkTopologyState.inspectorOpen = true;
  renderNetworkTopologyWorkspace();
}

function closeTopologyInspector() {
  NetworkTopologyState.inspectorOpen = false;
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.selectedGroupId = null;
  renderNetworkTopologyWorkspace();
}

function saveTopologyInspector() {
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
  if (window.showToast) {
    window.showToast("Alterações do ativo/conexão salvas na topologia.", "success");
  }
}

if (typeof document !== "undefined" && !window.__topoFullscreenListenersBound) {
  window.__topoFullscreenListenersBound = true;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && NetworkTopologyState.isFullscreen) {
      if (!document.fullscreenElement) {
        toggleTopologyFullscreen(false);
      }
    }
  });
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && NetworkTopologyState.isFullscreen) {
      NetworkTopologyState.isFullscreen = false;
      NetworkTopologyState.inspectorOpen = false;
      document.body.style.overflow = "";
      NetworkTopologyState.zoom = 1;
      NetworkTopologyState.panX = 0;
      NetworkTopologyState.panY = 0;
      renderNetworkTopologyWorkspace();
    } else if (document.fullscreenElement && NetworkTopologyState.isFullscreen) {
      setTimeout(() => fitTopologyToScreen(), 80);
    }
  });
}

function topoEscapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function topoNormalizeName(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const DEFAULT_AC_OBRAS_TOPOLOGY = [
  {
    id: "OBRA-SLU",
    name: "Obra: Santa Lúcia",
    hierarchy: "adjacente",
    isHeadquarters: false,
    residentEngineer: "Transporte Lan-to-Lan Infotec • Matriz ↔ Santa Lúcia"
  },
  {
    id: "OBRA-GVW",
    name: "Obra: Grand View",
    hierarchy: "adjacente",
    isHeadquarters: false,
    residentEngineer: "Transporte Lan-to-Lan Infotec • Matriz ↔ Grand View"
  },
  {
    id: "OBRA-PDM",
    name: "Obra: Pérolas do Mar",
    hierarchy: "adjacente",
    isHeadquarters: false,
    residentEngineer: "Transporte Lan-to-Lan Infotec • Matriz ↔ Pérolas do Mar"
  }
];

function getTopologyUnits() {
  let list = [];
  if (typeof getStoredObras === "function") {
    const stored = getStoredObras();
    if (Array.isArray(stored) && stored.length > 0) {
      list = stored.slice();
    }
  }
  if (list.length === 0) {
    list = [{ id: "MATRIZ-001", name: "Escritório Central (Matriz)", hierarchy: "principal", isHeadquarters: true }];
  }

  // Garante que as 3 Obras reais da AC Engenharia (Santa Lúcia, Grand View e Pérolas do Mar)
  // sempre apareçam na Visão Global, reutilizando o registro já existente caso estejam cadastradas no SGSI
  const hasMatch = (matcher) => list.some(u => matcher(topoNormalizeName(u.name || u.id)));
  if (!hasMatch(n => n.includes("santa") && n.includes("lucia"))) {
    list.push({ ...DEFAULT_AC_OBRAS_TOPOLOGY[0] });
  }
  if (!hasMatch(n => n.includes("grand") || n.includes("granvile"))) {
    list.push({ ...DEFAULT_AC_OBRAS_TOPOLOGY[1] });
  }
  if (!hasMatch(n => n.includes("perola"))) {
    list.push({ ...DEFAULT_AC_OBRAS_TOPOLOGY[2] });
  }

  return list;
}

function createStandardBlueprint(unit) {
  const isMatriz = !unit || unit.hierarchy === "principal" || unit.isHeadquarters || unit.id === "MATRIZ-001";
  const unitName = unit ? (unit.name || unit.id) : "Matriz";
  const normName = topoNormalizeName(unitName);
  const unitCode = (unit && unit.id) ? unit.id : "OBRA";

  // ==========================================================================
  // 1. MATRIZ (ESCRITÓRIO CENTRAL) — FLUXO HIERÁRQUICO ESQUERDA → DIREITA
  // ==========================================================================
  if (isMatriz) {
    return {
      groups: [
        {
          id: "grp_servidores_disp",
          label: "GRUPO: SERVIDORES / DISPOSITIVOS (CONECTADOS DIRETAMENTE AO SWITCH 01)",
          x: 734,
          y: 192,
          w: 384,
          h: 484,
          stroke: "#6366f1",
          fill: "rgba(99, 102, 241, 0.08)"
        }
      ],
      nodes: [
        // Camada de Borda (WAN / Redundância)
        {
          id: "n_infotec",
          type: "isp",
          name: "Link de Internet 1 (Infotec)",
          ip: "200.140.10.1/30",
          mac: "00:1B:44:11:3A:B7",
          model: "Infotec Dedicado / MikroTik Provedor",
          hardwareClass: "Link Dedicado / MikroTik Provedor",
          operationMode: "Entrada WAN Principal (IP Fixo / BGP)",
          notes: "Link Dedicado Principal Infotec + Saída Transporte Lan-to-Lan para Obras",
          vlan: "WAN / Internet",
          poePort: "ether1 (MIKROTIK Principal)",
          serialNumber: "INF-MTZ-001",
          licenseExpiry: "2027-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 24,
          y: 145,
          zabbix: true,
          wazuh: false,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.20 (Segurança de Redes)",
          lgpdClause: "LGPD Art. 46 (Disponibilidade)",
          evidenceRef: "MOD-SEC-01 / Contrato Infotec"
        },
        {
          id: "n_netis",
          type: "isp",
          name: "Link de Internet 2 (Netis)",
          ip: "189.45.20.1/30",
          mac: "00:1B:44:22:9C:10",
          model: "Netis — Link Secundário (Redundância)",
          hardwareClass: "Link Secundário / Failover WAN",
          operationMode: "WAN Secundária / Failover (Netis)",
          notes: "Link Secundário Netis para contingência e failover automático no RB3011",
          vlan: "WAN / Internet",
          poePort: "ether2 (MIKROTIK Principal)",
          serialNumber: "NET-MTZ-002",
          licenseExpiry: "2027-10-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 24,
          y: 365,
          zabbix: true,
          wazuh: false,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.14 (Redundância)",
          lgpdClause: "LGPD Art. 46 (Continuidade)",
          evidenceRef: "MOD-SEC-07 (DRP / Failover)"
        },

        // Roteamento Core
        {
          id: "n_mk",
          type: "mikrotik",
          name: "MIKROTIK Principal (RB3011)",
          ip: "10.0.0.1/24",
          mac: "D4:CA:6D:A1:30:11",
          model: "RouterBoard RB3011UiAS-RM (RouterOS v7)",
          hardwareClass: "Roteador Core Principal (Matriz)",
          operationMode: "Hub VPN WireGuard + Firewall L3 (Matriz)",
          notes: "Concentrador WAN (Infotec + Netis), Firewall L3 e Transporte Lan-to-Lan para Obras",
          vlan: "Trunk 802.1Q (4 VLANs)",
          poePort: "ether1–ether10 / sfp1",
          serialNumber: "MK-RB3011-MTZ-01",
          licenseExpiry: "RouterOS L5 Perpétua",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 255,
          y: 255,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.20 & A.8.24 (Perímetro)",
          lgpdClause: "LGPD Art. 46 (Segurança de Rede)",
          evidenceRef: "MOD-SEC-01 (Hardening RB3011)",
          interfaces: [
            { id: "rb_e1", port: "ether1", role: "Entroncamento — Link Dedicado (Infotec / Netis)", vlanTag: "WAN 1 (Infotec)", poe: "Sem PoE", target: "Link de Internet 1 (Infotec Provedor)", health: "UP", utilization: "28% • Dedicado" },
            { id: "rb_e2", port: "ether2", role: "Entroncamento — Link Dedicado (Infotec / Netis)", vlanTag: "WAN 2 (Netis)", poe: "Sem PoE", target: "Link de Internet 2 (Netis Secundário)", health: "UP", utilization: "5% • Failover" },
            { id: "rb_e3", port: "ether3", role: "Transporte — Lan-to-Lan Infotec (Matriz ↔ Obras)", vlanTag: "Lan-to-Lan Infotec", poe: "Sem PoE", target: "Obras: Santa Lúcia / Grand View / Pérolas", health: "UP", utilization: "32% • Lan-to-Lan" },
            { id: "rb_sfp1", port: "sfp1 / ether6", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "Switch 01 (Core) — Porta 24", health: "UP", utilization: "41% • 1 Gbps" }
          ]
        },

        // Switch 01 (Core)
        {
          id: "n_sw01",
          type: "switch_poe",
          name: "Switch 01 (Core)",
          ip: "10.0.0.2/24",
          mac: "74:4D:28:B2:00:01",
          model: "Switch Core Gerenciável 24P 802.1Q",
          hardwareClass: "Switch Core de Distribuição (Matriz)",
          operationMode: "Switch Core PoE+ (Matriz — LACP + 802.1Q)",
          notes: "Núcleo de distribuição para Switch 02, Switch 03 e Grupo Servidores / Dispositivos",
          vlan: "Trunk 802.1Q (4 VLANs)",
          poePort: "Portas 01–24 (Core)",
          serialNumber: "SW01-MTZ-CORE",
          licenseExpiry: "2028-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 490,
          y: 255,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.22 (Segregação de Redes)",
          lgpdClause: "LGPD Art. 46 (Isolamento VLAN)",
          evidenceRef: "MOD-SEC-01 (Matriz de Portas Switch 01)",
          interfaces: [
            { id: "sw1_p24", port: "Porta 24 (Uplink)", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "MIKROTIK Principal (RB3011UiAS-RM)", health: "UP", utilization: "41% • Gigabit" },
            { id: "sw1_p22", port: "Porta 22", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis)", poe: "Sem PoE", target: "Switch 02 (Pontos Andar Superior)", health: "UP", utilization: "24% • CAT6" },
            { id: "sw1_p23", port: "Porta 23", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis)", poe: "Sem PoE", target: "Switch 03 (Paredes e RTDs/Roteadores)", health: "UP", utilization: "27% • CAT6" },
            { id: "sw1_p01", port: "Porta 01", role: "Entrega Pontual — Storage NAS", vlanTag: "Untagged VLAN Corporativa", poe: "Sem PoE", target: "NAS (Storage)", health: "UP", utilization: "48% • Gigabit" },
            { id: "sw1_p02", port: "Porta 02", role: "Entrega Pontual — Servidor Físico (Dell R420)", vlanTag: "Untagged VLAN Corporativa", poe: "Sem PoE", target: "SRV002esc (Servidor)", health: "UP", utilization: "36% • Gigabit" },
            { id: "sw1_p03", port: "Porta 03", role: "Entrega Pontual — Access Point (Modo Bridge Puro)", vlanTag: "Trunk (Corp + Visitantes)", poe: "Sem PoE", target: "RTD013ESC (Roteador/Dispositivo)", health: "UP", utilization: "18% • Gigabit" },
            { id: "sw1_p04", port: "Porta 04", role: "Entrega Pontual — Servidor Físico (Dell R420)", vlanTag: "Untagged VLAN Corporativa", poe: "Sem PoE", target: "SRV020ESC (Servidor)", health: "UP", utilization: "31% • Gigabit" },
            { id: "sw1_p05", port: "Porta 05", role: "Entrega Pontual — Servidor Físico (Dell R420)", vlanTag: "Untagged VLAN Corporativa", poe: "Sem PoE", target: "SRV046esc (Servidor)", health: "UP", utilization: "29% • Gigabit" },
            { id: "sw1_p06", port: "Porta 06", role: "Entrega Pontual — CFTV / NVR (PoE)", vlanTag: "Untagged VLAN CFTV", poe: "Sem PoE", target: "DVR013ESC (DVR de Câmeras)", health: "UP", utilization: "35% • CAT6" },
            { id: "sw1_p07", port: "Porta 07", role: "Entrega Pontual — CFTV / NVR (PoE)", vlanTag: "Untagged VLAN CFTV", poe: "Sem PoE", target: "DVR014ESC (DVR de Câmeras)", health: "UP", utilization: "33% • CAT6" }
          ]
        },

        // Distribuição: Switch 02 e Switch 03
        {
          id: "n_sw02",
          type: "switch_poe",
          name: "Switch 02",
          ip: "10.0.0.3/24",
          mac: "74:4D:28:B2:00:02",
          model: "Switch Gerenciável 24P — Andar Superior",
          hardwareClass: "Switch de Distribuição (Andar Superior)",
          operationMode: "Alimentando os pontos de internet nas paredes do andar superior",
          notes: "Obs: Alimentando os pontos de internet nas paredes do andar superior",
          vlan: "VLAN Corporativa",
          poePort: "Uplink Porta 24 ← Switch 01 (P22)",
          serialNumber: "SW02-MTZ-SUP",
          licenseExpiry: "2028-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 750,
          y: 14,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.22 (Segregação de Redes)",
          lgpdClause: "LGPD Art. 46 (Controle de Acesso)",
          evidenceRef: "MOD-SEC-01 (Mapeamento Switch 02)",
          interfaces: [
            { id: "sw2_p24", port: "Porta 24 (Uplink)", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis)", poe: "Sem PoE", target: "Switch 01 (Core) — Porta 22", health: "UP", utilization: "24% • CAT6" },
            { id: "sw2_p01", port: "Portas 01–20", role: "Entrega Pontual — Estação Corporativa", vlanTag: "Untagged VLAN Corporativa", poe: "Sem PoE", target: "Pontos de internet nas paredes (Andar Superior)", health: "UP", utilization: "21% • CAT6" }
          ]
        },
        {
          id: "n_sw03",
          type: "switch_periferico",
          name: "Switch 03",
          ip: "10.0.0.4/24",
          mac: "74:4D:28:B2:00:03",
          model: "Switch Gerenciável 24P — Paredes & RTDs",
          hardwareClass: "Switch de Distribuição (Paredes & RTDs)",
          operationMode: "Alimentando os pontos de internet nas paredes e os RTDs / Roteadores",
          notes: "Obs: Alimentando os pontos de internet nas paredes e os RTDs / Roteadores",
          vlan: "Trunk 802.1Q (4 VLANs)",
          poePort: "Uplink Porta 24 ← Switch 01 (P23)",
          serialNumber: "SW03-MTZ-RTD",
          licenseExpiry: "2028-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 945,
          y: 14,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.20 & A.8.22",
          lgpdClause: "LGPD Art. 46 (Segregação de Rede)",
          evidenceRef: "MOD-SEC-01 (Mapeamento Switch 03)",
          interfaces: [
            { id: "sw3_p24", port: "Porta 24 (Uplink)", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis)", poe: "Sem PoE", target: "Switch 01 (Core) — Porta 23", health: "UP", utilization: "27% • CAT6" },
            { id: "sw3_p01", port: "Portas 01–16", role: "Entrega Pontual — Estação Corporativa", vlanTag: "Untagged VLAN Corporativa", poe: "Sem PoE", target: "Pontos de internet nas paredes", health: "UP", utilization: "19% • CAT6" },
            { id: "sw3_p17", port: "Portas 17–22", role: "Entrega Pontual — Access Point (Modo Bridge Puro)", vlanTag: "Trunk (Corp + Visitantes)", poe: "Sem PoE", target: "RTDs / Roteadores (Modo Bridge)", health: "UP", utilization: "16% • CAT6" }
          ]
        },

        // Grupo "Servidores / Dispositivos" (7 ativos conectados diretamente ao Switch 01)
        {
          id: "n_nas",
          type: "nas",
          name: "NAS",
          ip: "10.0.10.8/24",
          mac: "00:11:32:AA:08:08",
          model: "Storage NAS (Backup & Arquivos Corporativos)",
          hardwareClass: "Storage NAS",
          operationMode: "Porta Dedicada LACP — Backup Imutável",
          notes: "Grupo Servidores / Dispositivos — Conectado diretamente ao Switch 01 (Porta 01)",
          vlan: "VLAN Corporativa",
          poePort: "Porta 01 (Switch 01 Core)",
          serialNumber: "NAS-ESC-001",
          licenseExpiry: "2028-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 750,
          y: 222,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.13 (Backup de Informações)",
          lgpdClause: "LGPD Art. 46 (Integridade e Disponibilidade)",
          evidenceRef: "MOD-SEC-08 (Restore Test)"
        },
        {
          id: "n_srv002",
          type: "server",
          name: "SRV002esc",
          ip: "10.0.10.2/24",
          mac: "3C:EC:EF:00:02:02",
          model: "Servidor Corporativo (SRV002esc)",
          hardwareClass: "Servidor (Matriz)",
          operationMode: "Servidor Físico Dedicado (Virtualização / Host)",
          notes: "Grupo Servidores / Dispositivos — Conectado diretamente ao Switch 01 (Porta 02)",
          vlan: "VLAN Corporativa",
          poePort: "Porta 02 (Switch 01 Core)",
          serialNumber: "SRV002ESC-AC",
          licenseExpiry: "2027-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 945,
          y: 222,
          zabbix: true,
          wazuh: true,
          bitdefender: true,
          isoClause: "ISO 27001 A.8.14 & A.8.16",
          lgpdClause: "LGPD Art. 46 (Infraestrutura Crítica)",
          evidenceRef: "MOD-SEC-05 (Inventário Servidores)"
        },
        {
          id: "n_rtd013",
          type: "ap",
          name: "RTD013ESC",
          ip: "10.0.10.13/24",
          mac: "F4:92:BF:13:00:13",
          model: "Roteador / Dispositivo (RTD013ESC)",
          hardwareClass: "Roteador / Dispositivo (Modo Bridge)",
          operationMode: "Modo Bridge Puro (Sem NAT / Sem DHCP)",
          notes: "Grupo Servidores / Dispositivos — Conectado diretamente ao Switch 01 (Porta 03)",
          vlan: "VLAN Corporativa + VLAN Visitantes",
          poePort: "Porta 03 (Switch 01 Core)",
          serialNumber: "RTD013ESC-AC",
          licenseExpiry: "2027-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 750,
          y: 334,
          zabbix: true,
          wazuh: false,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.20 & A.8.22 (Wi-Fi Isolado)",
          lgpdClause: "LGPD Art. 46 (Segregação Wireless)",
          evidenceRef: "MOD-SEC-01 (RTD013ESC)"
        },
        {
          id: "n_srv020",
          type: "server",
          name: "SRV020ESC",
          ip: "10.0.10.20/24",
          mac: "3C:EC:EF:00:20:20",
          model: "Servidor Corporativo (SRV020ESC)",
          hardwareClass: "Servidor (Matriz)",
          operationMode: "Servidor Físico ERP / Banco de Dados",
          notes: "Grupo Servidores / Dispositivos — Conectado diretamente ao Switch 01 (Porta 04)",
          vlan: "VLAN Corporativa",
          poePort: "Porta 04 (Switch 01 Core)",
          serialNumber: "SRV020ESC-AC",
          licenseExpiry: "2027-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 945,
          y: 334,
          zabbix: true,
          wazuh: true,
          bitdefender: true,
          isoClause: "ISO 27001 A.8.14 & A.8.16",
          lgpdClause: "LGPD Art. 37 & Art. 46 (Infraestrutura Crítica)",
          evidenceRef: "MOD-SEC-05 (Inventário Servidores)"
        },
        {
          id: "n_srv046",
          type: "server",
          name: "SRV046esc",
          ip: "10.0.10.46/24",
          mac: "3C:EC:EF:00:46:46",
          model: "Servidor Corporativo (SRV046esc)",
          hardwareClass: "Servidor (Matriz)",
          operationMode: "Controlador de Domínio Físico (AD)",
          notes: "Grupo Servidores / Dispositivos — Conectado diretamente ao Switch 01 (Porta 05)",
          vlan: "VLAN Corporativa",
          poePort: "Porta 05 (Switch 01 Core)",
          serialNumber: "SRV046ESC-AC",
          licenseExpiry: "2027-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 750,
          y: 446,
          zabbix: true,
          wazuh: true,
          bitdefender: true,
          isoClause: "ISO 27001 A.8.14 & A.8.16",
          lgpdClause: "LGPD Art. 46 (Segurança de Servidores)",
          evidenceRef: "MOD-SEC-05 (Inventário Servidores)"
        },
        {
          id: "n_dvr013",
          type: "cftv",
          name: "DVR013ESC",
          ip: "10.0.30.13/24",
          mac: "C0:56:E3:30:00:13",
          model: "DVR de Câmeras — Matriz (DVR013ESC)",
          hardwareClass: "DVR de Câmeras / CFTV",
          operationMode: "NVR Local + Gravação Contínua",
          notes: "Grupo Servidores / Dispositivos — Conectado diretamente ao Switch 01 (Porta 06)",
          vlan: "VLAN CFTV",
          poePort: "Porta 06 (Switch 01 Core)",
          serialNumber: "DVR013ESC-AC",
          licenseExpiry: "2028-01-15",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 945,
          y: 446,
          zabbix: true,
          wazuh: false,
          bitdefender: false,
          isoClause: "ISO 27001 A.7.4 (Monitoramento Físico)",
          lgpdClause: "LGPD Art. 7º (Segurança Patrimonial)",
          evidenceRef: "MOD-SEC-01 (CFTV Matriz)"
        },
        {
          id: "n_dvr014",
          type: "cftv",
          name: "DVR014ESC",
          ip: "10.0.30.14/24",
          mac: "C0:56:E3:30:00:14",
          model: "DVR de Câmeras — Matriz (DVR014ESC)",
          hardwareClass: "DVR de Câmeras / CFTV",
          operationMode: "NVR Local + Gravação Contínua",
          notes: "Grupo Servidores / Dispositivos — Conectado diretamente ao Switch 01 (Porta 07)",
          vlan: "VLAN CFTV",
          poePort: "Porta 07 (Switch 01 Core)",
          serialNumber: "DVR014ESC-AC",
          licenseExpiry: "2028-01-15",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 848,
          y: 558,
          zabbix: true,
          wazuh: false,
          bitdefender: false,
          isoClause: "ISO 27001 A.7.4 (Monitoramento Físico)",
          lgpdClause: "LGPD Art. 7º (Segurança Patrimonial)",
          evidenceRef: "MOD-SEC-01 (CFTV Matriz)"
        }
      ],
      links: [
        { id: "l_wan1", from: "n_infotec", to: "n_mk", type: "wan", media: "Fibra Óptica Monomodo", ports: "Infotec Provedor → ether1 RB3011", badgeLabel: "WAN1 • ether1", health: "UP", utilization: "28%", isoClause: "ISO 27001 A.8.20", evidenceRef: "Contrato Infotec" },
        { id: "l_wan2", from: "n_netis", to: "n_mk", type: "wan", media: "Fibra Óptica Monomodo", ports: "Netis Secundário → ether2 RB3011", badgeLabel: "WAN2 • ether2", health: "UP", utilization: "5%", isoClause: "ISO 27001 A.8.14", evidenceRef: "Failover Netis" },
        { id: "l_core", from: "n_mk", to: "n_sw01", type: "trunk_poe", media: "CAT6 (Gigabit PoE+)", ports: "sfp1/ether6 RB3011 → Porta 24 Switch 01", badgeLabel: "Trunk • P24", health: "UP", utilization: "41%", isoClause: "ISO 27001 A.8.22", evidenceRef: "Uplink Core" },
        { id: "l_sw02", from: "n_sw01", to: "n_sw02", type: "trunk_poe", media: "CAT6 (Gigabit PoE+)", ports: "Porta 22 Switch 01 → Uplink Switch 02 (Andar Superior)", badgeLabel: "P22 → Sw02", labelT: 0.48, health: "UP", utilization: "24%", isoClause: "ISO 27001 A.8.22", evidenceRef: "Distribuição Superior" },
        { id: "l_sw03", from: "n_sw01", to: "n_sw03", type: "trunk_poe", media: "CAT6 (Gigabit PoE+)", ports: "Porta 23 Switch 01 → Uplink Switch 03 (Paredes e RTDs)", badgeLabel: "P23 → Sw03", labelT: 0.62, health: "UP", utilization: "27%", isoClause: "ISO 27001 A.8.22", evidenceRef: "Distribuição Paredes/RTDs" },
        { id: "l_nas", from: "n_sw01", to: "n_nas", type: "corp", media: "CAT6 (Gigabit)", ports: "Porta 01 Switch 01 → NAS (Storage)", badgeLabel: "P01 • NAS", labelT: 0.44, health: "UP", utilization: "48%", isoClause: "ISO 27001 A.8.13", evidenceRef: "Backup NAS" },
        { id: "l_srv002", from: "n_sw01", to: "n_srv002", type: "corp", media: "CAT6 (Gigabit)", ports: "Porta 02 Switch 01 → SRV002esc", badgeLabel: "P02 • SRV002", labelT: 0.65, health: "UP", utilization: "36%", isoClause: "ISO 27001 A.8.14", evidenceRef: "SRV002esc" },
        { id: "l_rtd013", from: "n_sw01", to: "n_rtd013", type: "visitantes", media: "CAT6 (Gigabit)", ports: "Porta 03 Switch 01 → RTD013ESC", badgeLabel: "P03 • RTD013", labelT: 0.44, health: "UP", utilization: "18%", isoClause: "ISO 27001 A.8.22", evidenceRef: "RTD013ESC" },
        { id: "l_srv020", from: "n_sw01", to: "n_srv020", type: "corp", media: "CAT6 (Gigabit)", ports: "Porta 04 Switch 01 → SRV020ESC", badgeLabel: "P04 • SRV020", labelT: 0.65, health: "UP", utilization: "31%", isoClause: "ISO 27001 A.8.14", evidenceRef: "SRV020ESC" },
        { id: "l_srv046", from: "n_sw01", to: "n_srv046", type: "corp", media: "CAT6 (Gigabit)", ports: "Porta 05 Switch 01 → SRV046esc", badgeLabel: "P05 • SRV046", labelT: 0.44, health: "UP", utilization: "29%", isoClause: "ISO 27001 A.8.14", evidenceRef: "SRV046esc" },
        { id: "l_dvr013", from: "n_sw01", to: "n_dvr013", type: "cftv", media: "CAT6 (Gigabit)", ports: "Porta 06 Switch 01 → DVR013ESC (VLAN CFTV)", badgeLabel: "P06 • CFTV", labelT: 0.65, health: "UP", utilization: "35%", isoClause: "ISO 27001 A.7.4", evidenceRef: "DVR013ESC" },
        { id: "l_dvr014", from: "n_sw01", to: "n_dvr014", type: "cftv", media: "CAT6 (Gigabit)", ports: "Porta 07 Switch 01 → DVR014ESC (VLAN CFTV)", badgeLabel: "P07 • CFTV", labelT: 0.56, health: "UP", utilization: "33%", isoClause: "ISO 27001 A.7.4", evidenceRef: "DVR014ESC" }
      ]
    };
  }

  // ==========================================================================
  // 2. OBRA: SANTA LÚCIA (ESTRUTURA INICIAL PRONTA PARA EXPANSÃO)
  // ==========================================================================
  if (normName.includes("santa") && normName.includes("lucia")) {
    return {
      groups: [
        {
          id: "grp_sl_expansao",
          label: "ESTRUTURA PRONTA PARA EXPANSÃO: ADICIONE SWITCHES, APs E CÂMERAS VIA PALETA ACIMA",
          x: 650,
          y: 165,
          w: 440,
          h: 250,
          stroke: "#0891b2",
          fill: "rgba(8, 145, 178, 0.07)"
        }
      ],
      nodes: [
        {
          id: "n_transp_sl",
          type: "transporte",
          name: "Transporte Matriz (Lan-to-Lan)",
          ip: "10.200.1.1/30",
          mac: "L2L-INFOTEC-SLU",
          model: "Transporte de Dados (Lan-to-Lan Infotec)",
          hardwareClass: "Transporte Lan-to-Lan Matriz ↔ Obra",
          operationMode: "Transporte de Dados Lan-to-Lan Infotec (Matriz ↔ Obra)",
          notes: "Recepção do enlace Lan-to-Lan Infotec proveniente da Matriz (RB3011UiAS-RM)",
          vlan: "Transporte Lan-to-Lan Infotec",
          poePort: "ether3 Matriz → ether1 Santa Lúcia",
          serialNumber: "L2L-SLU-001",
          licenseExpiry: "Contínuo (Infotec)",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 70,
          y: 245,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.24 (Segurança em Trânsito)",
          lgpdClause: "LGPD Art. 46 (Sigilo no Transporte)",
          evidenceRef: "MOD-OBR-01 / Lan-to-Lan Infotec"
        },
        {
          id: "n_mk_sl",
          type: "mikrotik",
          name: "MikroTik Provedor (Santa Lúcia)",
          ip: "10.21.0.1/24",
          mac: "D4:CA:6D:21:00:01",
          model: "MikroTik Provedor na Ponta (RouterOS)",
          hardwareClass: "Roteador de Borda / Provedor na Ponta",
          operationMode: "MikroTik Provedor na Ponta (Hand-off)",
          notes: "Estrutura inicial cadastrada — pronta para adição de Switches, APs e Câmeras",
          vlan: "Trunk 802.1Q (4 VLANs)",
          poePort: "ether1 Recepção / ether2–5 Livres",
          serialNumber: `MK-${unitCode}-01`,
          licenseExpiry: "RouterOS Perpétua",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 375,
          y: 245,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.20 & A.8.22",
          lgpdClause: "LGPD Art. 46 (Perímetro Obra)",
          evidenceRef: "MOD-OBR-01 (Mobilização Santa Lúcia)",
          interfaces: [
            { id: "sl_e1", port: "ether1", role: "Transporte — Lan-to-Lan Infotec (Matriz ↔ Obras)", vlanTag: "Lan-to-Lan Infotec", poe: "Sem PoE", target: "Transporte Matriz (Infotec)", health: "UP", utilization: "12% • Online" },
            { id: "sl_e2", port: "ether2", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (4 VLANs)", poe: "Sem PoE", target: "Disponível — Switch Principal da Obra", health: "ADMIN_DOWN", utilization: "Livre" },
            { id: "sl_e3", port: "ether3", role: "Entrega Pontual — Access Point (Modo Bridge Puro)", vlanTag: "Corp + Visitantes", poe: "Sem PoE", target: "Disponível — APs Wi-Fi (Bridge)", health: "ADMIN_DOWN", utilization: "Livre" },
            { id: "sl_e4", port: "ether4", role: "Entrega Pontual — CFTV / NVR (PoE)", vlanTag: "VLAN CFTV", poe: "Sem PoE", target: "Disponível — DVR / Câmeras", health: "ADMIN_DOWN", utilization: "Livre" }
          ]
        }
      ],
      links: [
        { id: "l_sl_1", from: "n_transp_sl", to: "n_mk_sl", type: "lantolan", media: "Transporte Lan-to-Lan Infotec", ports: "Matriz (Lan-to-Lan) → ether1 MikroTik Provedor", badgeLabel: "Lan-to-Lan • ether1", health: "UP", utilization: "12%", isoClause: "ISO 27001 A.8.20 / A.8.24", evidenceRef: "Enlace Santa Lúcia" }
      ]
    };
  }

  // ==========================================================================
  // 3. OBRA: GRAND VIEW (TRANSPORTE → MIKROTIK → SWITCH → DVR CFTV + APs BRIDGE)
  // ==========================================================================
  if (normName.includes("grand") || normName.includes("granvile")) {
    return {
      nodes: [
        {
          id: "n_transp_gv",
          type: "transporte",
          name: "Transporte Matriz (Lan-to-Lan)",
          ip: "10.200.2.1/30",
          mac: "L2L-INFOTEC-GVW",
          model: "Transporte de Dados (Lan-to-Lan Infotec)",
          hardwareClass: "Transporte Lan-to-Lan Matriz ↔ Obra",
          operationMode: "Transporte de Dados Lan-to-Lan Infotec (Matriz ↔ Obra)",
          notes: "Enlace Lan-to-Lan Infotec conectando a Matriz à Obra Grand View",
          vlan: "Transporte Lan-to-Lan Infotec",
          poePort: "Matriz RB3011 → Grand View",
          serialNumber: "L2L-GVW-001",
          licenseExpiry: "Contínuo (Infotec)",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 40,
          y: 250,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.24 (Segurança em Trânsito)",
          lgpdClause: "LGPD Art. 46 (Sigilo no Transporte)",
          evidenceRef: "MOD-OBR-01 / Lan-to-Lan Infotec"
        },
        {
          id: "n_mk_gv",
          type: "mikrotik",
          name: "MikroTik Provedor (Grand View)",
          ip: "10.22.0.1/24",
          mac: "D4:CA:6D:22:00:01",
          model: "MikroTik Provedor na Ponta (Recepção Link)",
          hardwareClass: "Roteador de Borda / Provedor na Ponta",
          operationMode: "MikroTik Provedor na Ponta (Hand-off)",
          notes: "Recepção de Link / Transporte de Dados e entrega para o Switch Principal da Obra",
          vlan: "Trunk 802.1Q (4 VLANs)",
          poePort: "ether1 WAN / ether2 Switch Principal",
          serialNumber: `MK-${unitCode}-01`,
          licenseExpiry: "RouterOS Perpétua",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 290,
          y: 250,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.20 & A.8.22",
          lgpdClause: "LGPD Art. 46 (Controle de Perímetro)",
          evidenceRef: "MOD-OBR-01 (Grand View)",
          interfaces: [
            { id: "gv_e1", port: "ether1", role: "Transporte — Lan-to-Lan Infotec (Matriz ↔ Obras)", vlanTag: "Lan-to-Lan Infotec", poe: "Sem PoE", target: "Transporte de Dados Matriz", health: "UP", utilization: "26% • Lan-to-Lan" },
            { id: "gv_e2", port: "ether2", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "Switch Principal da Obra (Uplink)", health: "UP", utilization: "31% • CAT6" },
            { id: "gv_e3", port: "ether3–5", role: "Quarentena / Desabilitada (Segurança)", vlanTag: "Desabilitada", poe: "Sem PoE", target: "Portas bloqueadas fisicamente", health: "ADMIN_DOWN", utilization: "0%" }
          ]
        },
        {
          id: "n_sw_gv",
          type: "switch_poe",
          name: "Switch Principal (Grand View)",
          ip: "10.22.0.2/24",
          mac: "74:4D:28:22:00:02",
          model: "Switch Principal Gerenciável PoE+ 802.1Q",
          hardwareClass: "Switch Principal da Obra",
          operationMode: "Switch Distribuição Obra PoE+ (802.1Q)",
          notes: "Ramificação para DVR de Câmeras (VLAN CFTV) e Roteadores / APs em Modo Bridge",
          vlan: "Trunk 802.1Q (4 VLANs)",
          poePort: "Portas 01–16 (PoE+ / Trunk)",
          serialNumber: `SW-${unitCode}-01`,
          licenseExpiry: "2028-06-30",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 555,
          y: 250,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.22 (Segregação VLAN)",
          lgpdClause: "LGPD Art. 46 (Isolamento Lógico)",
          evidenceRef: "MOD-OBR-01 (Switch Grand View)",
          interfaces: [
            { id: "gvs_p16", port: "Porta 16 (Uplink)", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "MikroTik Provedor (ether2)", health: "UP", utilization: "31% • CAT6" },
            { id: "gvs_p01", port: "Portas 01–04", role: "Entrega Pontual — CFTV / NVR (PoE)", vlanTag: "Untagged VLAN CFTV", poe: "PoE+ Ativo", target: "DVR de Câmeras (VLAN CFTV)", health: "UP", utilization: "38% • CAT6" },
            { id: "gvs_p05", port: "Portas 05–10", role: "Entrega Pontual — Access Point (Modo Bridge Puro)", vlanTag: "Trunk (Corp + Visitantes)", poe: "PoE+ Ativo", target: "Roteadores / APs em Modo Bridge", health: "UP", utilization: "22% • CAT6" }
          ]
        },
        {
          id: "n_dvr_gv",
          type: "cftv",
          name: "DVR de Câmeras (Grand View)",
          ip: "10.22.30.10/24",
          mac: "C0:56:E3:22:30:10",
          model: "DVR / NVR CFTV — Grand View",
          hardwareClass: "DVR de Câmeras / Segurança Física",
          operationMode: "Monitoramento Físico Isolado (PoE)",
          notes: "Segregado exclusivamente na VLAN CFTV da Obra Grand View",
          vlan: "VLAN CFTV",
          poePort: "Portas 01–04 (Switch Principal)",
          serialNumber: `DVR-${unitCode}-01`,
          licenseExpiry: "2028-01-15",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 855,
          y: 140,
          zabbix: true,
          wazuh: false,
          bitdefender: false,
          isoClause: "ISO 27001 A.7.4 (Monitoramento Físico)",
          lgpdClause: "LGPD Art. 7º (Segurança Patrimonial)",
          evidenceRef: "MOD-OBR-01 (CFTV Grand View)"
        },
        {
          id: "n_ap_gv",
          type: "ap",
          name: "Roteadores / APs (Modo Bridge)",
          ip: "10.22.10.20/24",
          mac: "F4:92:BF:22:10:20",
          model: "Roteadores / Access Points Wi-Fi (Modo Bridge)",
          hardwareClass: "AP em Modo Bridge Puro",
          operationMode: "Modo Bridge Puro (Sem NAT / Sem DHCP)",
          notes: "Distribuição Wi-Fi em Modo Bridge (VLAN Corporativa + VLAN Visitantes)",
          vlan: "VLAN Corporativa + VLAN Visitantes",
          poePort: "Portas 05–10 (Switch Principal)",
          serialNumber: `AP-${unitCode}-01`,
          licenseExpiry: "2027-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 855,
          y: 360,
          zabbix: true,
          wazuh: false,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.20 & A.8.22 (Wi-Fi Bridge)",
          lgpdClause: "LGPD Art. 46 (Visitantes Isolados)",
          evidenceRef: "MOD-OBR-01 (APs Grand View)"
        }
      ],
      links: [
        { id: "l_gv_1", from: "n_transp_gv", to: "n_mk_gv", type: "lantolan", media: "Transporte Lan-to-Lan Infotec", ports: "Matriz → ether1 MikroTik Provedor", badgeLabel: "Lan-to-Lan • e1", health: "UP", utilization: "26%", isoClause: "ISO 27001 A.8.24", evidenceRef: "Lan-to-Lan Grand View" },
        { id: "l_gv_2", from: "n_mk_gv", to: "n_sw_gv", type: "trunk_poe", media: "CAT6 (Gigabit PoE+)", ports: "ether2 MikroTik → Porta 16 Switch Principal", badgeLabel: "Trunk • P16", health: "UP", utilization: "31%", isoClause: "ISO 27001 A.8.22", evidenceRef: "Uplink Switch Grand View" },
        { id: "l_gv_3", from: "n_sw_gv", to: "n_dvr_gv", type: "cftv", media: "CAT5e/CAT6 (PoE)", ports: "Portas 01–04 → DVR de Câmeras (VLAN CFTV)", badgeLabel: "VLAN CFTV • P01-04", health: "UP", utilization: "38%", isoClause: "ISO 27001 A.7.4", evidenceRef: "CFTV Grand View" },
        { id: "l_gv_4", from: "n_sw_gv", to: "n_ap_gv", type: "visitantes", media: "CAT6 (Gigabit PoE+)", ports: "Portas 05–10 → Roteadores / APs (Modo Bridge)", badgeLabel: "Wi-Fi Bridge • P05-10", health: "UP", utilization: "22%", isoClause: "ISO 27001 A.8.22", evidenceRef: "AP Bridge Grand View" }
      ]
    };
  }

  // ==========================================================================
  // 4. OBRA: PÉROLAS DO MAR (TRANSPORTE → MIKROTIK → SWITCH → APs MODO BRIDGE)
  // ==========================================================================
  if (normName.includes("perola")) {
    return {
      nodes: [
        {
          id: "n_transp_pm",
          type: "transporte",
          name: "Transporte Matriz (Lan-to-Lan)",
          ip: "10.200.3.1/30",
          mac: "L2L-INFOTEC-PDM",
          model: "Transporte de Dados (Lan-to-Lan Infotec)",
          hardwareClass: "Transporte Lan-to-Lan Matriz ↔ Obra",
          operationMode: "Transporte de Dados Lan-to-Lan Infotec (Matriz ↔ Obra)",
          notes: "Enlace Lan-to-Lan Infotec conectando a Matriz à Obra Pérolas do Mar",
          vlan: "Transporte Lan-to-Lan Infotec",
          poePort: "Matriz RB3011 → Pérolas do Mar",
          serialNumber: "L2L-PDM-001",
          licenseExpiry: "Contínuo (Infotec)",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 40,
          y: 250,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.24 (Segurança em Trânsito)",
          lgpdClause: "LGPD Art. 46 (Sigilo no Transporte)",
          evidenceRef: "MOD-OBR-01 / Lan-to-Lan Infotec"
        },
        {
          id: "n_mk_pm",
          type: "mikrotik",
          name: "MikroTik Provedor (Pérolas)",
          ip: "10.23.0.1/24",
          mac: "D4:CA:6D:23:00:01",
          model: "MikroTik Provedor na Ponta (Recepção Link)",
          hardwareClass: "Roteador de Borda / Provedor na Ponta",
          operationMode: "MikroTik Provedor na Ponta (Hand-off)",
          notes: "Recepção de Link / Transporte de Dados e entrega para o Switch Principal da Obra",
          vlan: "Trunk 802.1Q (4 VLANs)",
          poePort: "ether1 WAN / ether2 Switch Principal",
          serialNumber: `MK-${unitCode}-01`,
          licenseExpiry: "RouterOS Perpétua",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 290,
          y: 250,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.20 & A.8.22",
          lgpdClause: "LGPD Art. 46 (Controle de Perímetro)",
          evidenceRef: "MOD-OBR-01 (Pérolas do Mar)",
          interfaces: [
            { id: "pm_e1", port: "ether1", role: "Transporte — Lan-to-Lan Infotec (Matriz ↔ Obras)", vlanTag: "Lan-to-Lan Infotec", poe: "Sem PoE", target: "Transporte de Dados Matriz", health: "UP", utilization: "21% • Lan-to-Lan" },
            { id: "pm_e2", port: "ether2", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "Switch Principal da Obra (Uplink)", health: "UP", utilization: "25% • CAT6" },
            { id: "pm_e3", port: "ether3–5", role: "Quarentena / Desabilitada (Segurança)", vlanTag: "Desabilitada", poe: "Sem PoE", target: "Portas bloqueadas fisicamente", health: "ADMIN_DOWN", utilization: "0%" }
          ]
        },
        {
          id: "n_sw_pm",
          type: "switch_poe",
          name: "Switch Principal (Pérolas)",
          ip: "10.23.0.2/24",
          mac: "74:4D:28:23:00:02",
          model: "Switch Principal Gerenciável PoE+ 802.1Q",
          hardwareClass: "Switch Principal da Obra",
          operationMode: "Switch Distribuição Obra PoE+ (802.1Q)",
          notes: "Distribuição para Roteadores / APs em Modo Bridge (Wi-Fi Corporativo e Visitantes)",
          vlan: "Trunk 802.1Q (4 VLANs)",
          poePort: "Portas 01–16 (PoE+ / Trunk)",
          serialNumber: `SW-${unitCode}-01`,
          licenseExpiry: "2028-06-30",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 555,
          y: 250,
          zabbix: true,
          wazuh: true,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.22 (Segregação VLAN)",
          lgpdClause: "LGPD Art. 46 (Isolamento Lógico)",
          evidenceRef: "MOD-OBR-01 (Switch Pérolas do Mar)",
          interfaces: [
            { id: "pms_p16", port: "Porta 16 (Uplink)", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "MikroTik Provedor (ether2)", health: "UP", utilization: "25% • CAT6" },
            { id: "pms_p01", port: "Portas 01–08", role: "Entrega Pontual — Access Point (Modo Bridge Puro)", vlanTag: "Trunk (Corp + Visitantes)", poe: "PoE+ Ativo", target: "Roteadores / APs em Modo Bridge (Wi-Fi)", health: "UP", utilization: "19% • CAT6" }
          ]
        },
        {
          id: "n_ap_pm",
          type: "ap",
          name: "Roteadores / APs (Modo Bridge)",
          ip: "10.23.10.20/24",
          mac: "F4:92:BF:23:10:20",
          model: "Roteadores / Access Points Wi-Fi (Modo Bridge)",
          hardwareClass: "AP em Modo Bridge Puro",
          operationMode: "Modo Bridge Puro (Sem NAT / Sem DHCP)",
          notes: "Distribuição Wi-Fi em Modo Bridge (VLAN Corporativa + VLAN Visitantes)",
          vlan: "VLAN Corporativa + VLAN Visitantes",
          poePort: "Portas 01–08 (Switch Principal)",
          serialNumber: `AP-${unitCode}-01`,
          licenseExpiry: "2027-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 855,
          y: 250,
          zabbix: true,
          wazuh: false,
          bitdefender: false,
          isoClause: "ISO 27001 A.8.20 & A.8.22 (Wi-Fi Bridge)",
          lgpdClause: "LGPD Art. 46 (Visitantes Isolados)",
          evidenceRef: "MOD-OBR-01 (APs Pérolas do Mar)"
        }
      ],
      links: [
        { id: "l_pm_1", from: "n_transp_pm", to: "n_mk_pm", type: "lantolan", media: "Transporte Lan-to-Lan Infotec", ports: "Matriz → ether1 MikroTik Provedor", badgeLabel: "Lan-to-Lan • e1", health: "UP", utilization: "21%", isoClause: "ISO 27001 A.8.24", evidenceRef: "Lan-to-Lan Pérolas" },
        { id: "l_pm_2", from: "n_mk_pm", to: "n_sw_pm", type: "trunk_poe", media: "CAT6 (Gigabit PoE+)", ports: "ether2 MikroTik → Porta 16 Switch Principal", badgeLabel: "Trunk • P16", health: "UP", utilization: "25%", isoClause: "ISO 27001 A.8.22", evidenceRef: "Uplink Switch Pérolas" },
        { id: "l_pm_3", from: "n_sw_pm", to: "n_ap_pm", type: "visitantes", media: "CAT6 (Gigabit PoE+)", ports: "Portas 01–08 → Roteadores / APs (Modo Bridge)", badgeLabel: "Wi-Fi Bridge • P01-08", health: "UP", utilization: "19%", isoClause: "ISO 27001 A.8.22", evidenceRef: "AP Bridge Pérolas" }
      ]
    };
  }

  // ==========================================================================
  // 5. PADRÃO PARA NOVAS OBRAS FUTURAS CADASTRADAS NO SGSI
  // ==========================================================================
  return {
    nodes: [
      { id: "n_transp", type: "transporte", name: `Transporte Matriz → ${unitName.slice(0, 13)}`, ip: "10.200.9.1/30", mac: "L2L-INFOTEC-OBR", model: "Transporte de Dados (Lan-to-Lan Infotec)", hardwareClass: "Transporte Lan-to-Lan / WireGuard", operationMode: "Transporte de Dados Lan-to-Lan Infotec (Matriz ↔ Obra)", notes: "Recepção do enlace da Matriz", vlan: "Transporte Lan-to-Lan Infotec", poePort: "Interface Lan-to-Lan", serialNumber: `L2L-${unitCode}`, licenseExpiry: "Contínuo", techOwner: "Manoel Martins", status: "Online", x: 45, y: 245, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.24 (Criptografia)", lgpdClause: "LGPD Art. 46 (Sigilo em Trânsito)", evidenceRef: "MOD-SEC-01 (Lan-to-Lan)" },
      {
        id: "n_mk_prov", type: "mikrotik", name: `MikroTik Provedor (${unitCode})`, ip: "10.25.0.1/24", mac: "D4:CA:6D:88:25:01", model: "MikroTik Provedor na Ponta (RouterOS)", hardwareClass: "Roteador Principal de Obra", operationMode: "MikroTik Provedor na Ponta (Hand-off)", notes: "Roteador de borda da Obra", vlan: "Trunk 802.1Q (4 VLANs)", poePort: "ether1 WAN / ether2 Trunk", serialNumber: `MK-${unitCode}-01`, licenseExpiry: "RouterOS Perpétua", techOwner: "Manoel Martins", status: "Online", x: 295, y: 245, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.20 & A.8.22", lgpdClause: "LGPD Art. 46 (Firewall de Borda)", evidenceRef: "MOD-OBR-01 (Mobilização TI)",
        interfaces: [
          { id: "m1", port: "ether1", role: "Transporte — Lan-to-Lan Infotec (Matriz ↔ Obras)", vlanTag: "Lan-to-Lan Infotec", poe: "Sem PoE", target: "Transporte Matriz ↔ Obra", health: "UP", utilization: "20% • Online" },
          { id: "m2", port: "ether2", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "Switch Principal da Obra (Porta 16)", health: "UP", utilization: "24% • CAT6" }
        ]
      },
      {
        id: "n_sw", type: "switch_poe", name: "Switch Principal da Obra", ip: "10.25.0.2/24", mac: "74:4D:28:99:25:02", model: "Switch Gerenciável PoE+ 16P 802.1Q", hardwareClass: "Switch Gerenciável de Distribuição", operationMode: "Switch Distribuição Obra PoE+ (802.1Q)", notes: "Switch Principal de distribuição da Obra", vlan: "Trunk 802.1Q (4 VLANs)", poePort: "Portas 01–16 PoE+", serialNumber: `SW-${unitCode}-01`, licenseExpiry: "2028-06-30", techOwner: "Manoel Martins", status: "Online", x: 560, y: 245, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.22 (Segmentação VLAN)", lgpdClause: "LGPD Art. 46 (Isolamento Lógico)", evidenceRef: "MOD-OBR-01 (Switch PoE)",
        interfaces: [
          { id: "sp1", port: "Porta 16 (Uplink)", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "MikroTik Obra (ether2)", health: "UP", utilization: "24% • CAT6" },
          { id: "sp2", port: "Portas 01–04", role: "Entrega Pontual — Access Point (Modo Bridge Puro)", vlanTag: "Trunk (Corp + Visitantes)", poe: "PoE+ Ativo", target: "Roteadores / APs (Modo Bridge)", health: "UP", utilization: "18% • CAT6" },
          { id: "sp3", port: "Portas 05–08", role: "Entrega Pontual — CFTV / NVR (PoE)", vlanTag: "Untagged VLAN CFTV", poe: "PoE+ Ativo", target: "DVR / Câmeras CFTV", health: "UP", utilization: "30% • CAT6" }
        ]
      },
      { id: "n_ap", type: "ap", name: "Roteadores / APs (Modo Bridge)", ip: "10.25.10.20/24", mac: "F4:92:BF:77:25:20", model: "Access Point PoE Dual-Band", hardwareClass: "AP em Modo Bridge Puro", operationMode: "Modo Bridge Puro (Sem NAT / Sem DHCP)", notes: "Distribuição Wi-Fi em Modo Bridge", vlan: "VLAN Corporativa + VLAN Visitantes", poePort: "Portas 01–04 PoE+", serialNumber: `AP-${unitCode}-01`, licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 855, y: 150, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.20 & A.8.22", lgpdClause: "LGPD Art. 46 (Visitantes Isolados)", evidenceRef: "Config AP Bridge Puro" },
      { id: "n_cftv", type: "cftv", name: "DVR / Câmeras CFTV (PoE)", ip: "10.25.30.10/24", mac: "C0:56:E3:25:30:10", model: "DVR / NVR Obra + Câmeras IP", hardwareClass: "Segurança Física / IoT", operationMode: "Monitoramento Físico Isolado (PoE)", notes: "Isolado em VLAN CFTV", vlan: "VLAN CFTV", poePort: "Portas 05–08 PoE+", serialNumber: `CFTV-${unitCode}`, licenseExpiry: "2028-01-15", techOwner: "Manoel Martins", status: "Online", x: 855, y: 340, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.7.4 (Monitoramento Físico)", lgpdClause: "LGPD Art. 7º (Segurança Obra)", evidenceRef: "MOD-OBR-01 (CFTV)" }
    ],
    links: [
      { id: "l1", from: "n_transp", to: "n_mk_prov", type: "lantolan", media: "Transporte Lan-to-Lan Infotec", ports: "Matriz → ether1 MikroTik Obra", badgeLabel: "Lan-to-Lan • e1", health: "UP", utilization: "20%", isoClause: "ISO 27001 A.8.24", evidenceRef: "Lan-to-Lan Infotec" },
      { id: "l2", from: "n_mk_prov", to: "n_sw", type: "trunk_poe", media: "CAT6 (Gigabit PoE+)", ports: "ether2 → Porta 16 Uplink", badgeLabel: "Trunk • P16", health: "UP", utilization: "24%", isoClause: "ISO 27001 A.8.22", evidenceRef: "Trunk 4 VLANs" },
      { id: "l3", from: "n_sw", to: "n_ap", type: "visitantes", media: "CAT6 (Gigabit PoE+)", ports: "Portas 01–04 → APs Modo Bridge", badgeLabel: "Wi-Fi Bridge", health: "UP", utilization: "18%", isoClause: "ISO 27001 A.8.22", evidenceRef: "AP Modo Bridge" },
      { id: "l4", from: "n_sw", to: "n_cftv", type: "cftv", media: "CAT5e/CAT6 (PoE)", ports: "Portas 05–08 → DVR/CFTV", badgeLabel: "VLAN CFTV", health: "UP", utilization: "30%", isoClause: "ISO 27001 A.7.4", evidenceRef: "VLAN CFTV" }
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

function hydrateDefaultRolesAndFeeds(map) {
  if (!map || !Array.isArray(map.nodes)) return;
  const defaultFeedsById = {
    n_infotec: "MIKROTIK Principal (WAN 1) e Lan-to-Lan Obras",
    n_netis: "MIKROTIK Principal (WAN 2 / Failover)",
    n_mk: "Switch 01 (Core) e Obras (Lan-to-Lan Infotec)",
    n_sw01: "Switch 02, Switch 03 e Grupo Servidores / Dispositivos",
    n_sw02: "Pontos de parede do Andar Superior",
    n_sw03: "Pontos de parede e RTDs / Roteadores",
    n_nas: "Backup Imutável e Projetos BIM / Engenharia",
    n_srv002: "Serviços Corporativos e Aplicações (Matriz)",
    n_rtd013: "Distribuição Wi-Fi (Corporativa + Visitantes)",
    n_srv020: "ERP e Banco de Dados Corporativo",
    n_srv046: "Active Directory / Autenticação / DNS",
    n_dvr013: "Câmeras de Segurança Patrimonial (VLAN CFTV)",
    n_dvr014: "Câmeras de Segurança Patrimonial (VLAN CFTV)",
    n_sw_gv: "DVR de Câmeras (CFTV) e APs Modo Bridge (Wi-Fi)",
    n_dvr_gv: "Monitoramento CFTV Obra Grand View",
    n_ap_gv: "Wi-Fi Obra Grand View (Corporativa + Visitantes)",
    n_sw_pm: "Roteadores / APs em Modo Bridge (Wi-Fi)",
    n_ap_pm: "Wi-Fi Obra Pérolas do Mar (Corporativa + Visitantes)",
    n_mk_sl: "Recepção Lan-to-Lan (Pronta p/ Switches, APs e CFTV)"
  };
  let changed = false;
  map.nodes.forEach(n => {
    if (!n.primaryRole) {
      n.primaryRole = getDefaultPrimaryRoleForType(n.type);
      changed = true;
    }
    if (typeof n.feedsDownstream === "undefined" && defaultFeedsById[n.id]) {
      n.feedsDownstream = defaultFeedsById[n.id];
      changed = true;
    }
    if (n.subTopology) hydrateDefaultRolesAndFeeds(n.subTopology);
  });
  return changed;
}

function getTopologyMapForUnit(unit) {
  loadTopologyMaps();
  if (!NetworkTopologyState.maps[unit.id]) {
    NetworkTopologyState.maps[unit.id] = createStandardBlueprint(unit);
    hydrateDefaultRolesAndFeeds(NetworkTopologyState.maps[unit.id]);
    saveTopologyMaps();
  } else {
    const m = NetworkTopologyState.maps[unit.id];
    let dirty = false;
    const grp = Array.isArray(m.groups) ? m.groups.find(g => g.id === "grp_servidores_disp") : null;
    if (grp && grp.y === 162) {
      grp.y = 192;
      grp.h = 484;
      const shiftMap = { n_sw02: 14, n_sw03: 14, n_nas: 222, n_srv002: 222, n_rtd013: 334, n_srv020: 334, n_srv046: 446, n_dvr013: 446, n_dvr014: 558 };
      (m.nodes || []).forEach(n => {
        if (Object.prototype.hasOwnProperty.call(shiftMap, n.id)) n.y = shiftMap[n.id];
      });
      dirty = true;
    }
    if (hydrateDefaultRolesAndFeeds(m)) dirty = true;
    if (dirty) saveTopologyMaps();
  }
  return NetworkTopologyState.maps[unit.id];
}

function getActiveTopologyMap() {
  const units = getTopologyUnits();
  const unit = units.find(u => u.id === NetworkTopologyState.activeUnitId) || units[0];
  NetworkTopologyState.activeUnitId = unit.id;
  const rootMap = getTopologyMapForUnit(unit);

  let currentMap = rootMap;
  let parentNode = null;
  const validSubPath = [];
  const breadcrumb = [
    { type: "global", label: "AC Engenharia" },
    { type: "unit", unitId: unit.id, label: unit.name }
  ];

  if (Array.isArray(NetworkTopologyState.subPath) && NetworkTopologyState.subPath.length > 0) {
    for (const step of NetworkTopologyState.subPath) {
      const found = (currentMap.nodes || []).find(n => n.id === step.nodeId);
      if (found && found.subTopology) {
        parentNode = found;
        currentMap = found.subTopology;
        validSubPath.push({ nodeId: found.id, nodeName: found.name });
        breadcrumb.push({ type: "sub", nodeId: found.id, label: found.name, depth: validSubPath.length });
      } else {
        break;
      }
    }
  }
  NetworkTopologyState.subPath = validSubPath;
  if (!Array.isArray(currentMap.nodes)) currentMap.nodes = [];
  if (!Array.isArray(currentMap.links)) currentMap.links = [];
  if (!Array.isArray(currentMap.groups)) currentMap.groups = [];
  return { unit, rootMap, map: currentMap, parentNode, breadcrumb };
}

// ============================================================================
// CONTAINERS DE GRUPO EDITÁVEIS (CRIAR, MOVER, REDIMENSIONAR, COLORIR, EXCLUIR)
// ============================================================================
function renderTopologyGroupsHtml(map) {
  if (!Array.isArray(map.groups) || map.groups.length === 0) return "";
  return map.groups.map(g => {
    const isSel = g.id === NetworkTopologyState.selectedGroupId;
    const stroke = g.stroke || "#6366f1";
    const fill = g.fill || "rgba(99, 102, 241, 0.09)";
    const isLockedWithNodes = g.dragWithNodes === true;
    const handles = isSel ? `
      <div data-group-resize="se" onmousedown="startTopologyGroupResize(event, '${g.id}', 'se')" style="position:absolute; right:-6px; bottom:-6px; width:13px; height:13px; background:${stroke}; border:2px solid #0f172a; border-radius:3px; cursor:nwse-resize; z-index:4;" title="Redimensionar"></div>
      <div data-group-resize="sw" onmousedown="startTopologyGroupResize(event, '${g.id}', 'sw')" style="position:absolute; left:-6px; bottom:-6px; width:13px; height:13px; background:${stroke}; border:2px solid #0f172a; border-radius:3px; cursor:nesw-resize; z-index:4;" title="Redimensionar"></div>
      <div data-group-resize="ne" onmousedown="startTopologyGroupResize(event, '${g.id}', 'ne')" style="position:absolute; right:-6px; top:-6px; width:13px; height:13px; background:${stroke}; border:2px solid #0f172a; border-radius:3px; cursor:nesw-resize; z-index:4;" title="Redimensionar"></div>
      <div data-group-resize="nw" onmousedown="startTopologyGroupResize(event, '${g.id}', 'nw')" style="position:absolute; left:-6px; top:-6px; width:13px; height:13px; background:${stroke}; border:2px solid #0f172a; border-radius:3px; cursor:nwse-resize; z-index:4;" title="Redimensionar"></div>
      <div data-group-resize="e" onmousedown="startTopologyGroupResize(event, '${g.id}', 'e')" style="position:absolute; right:-4px; top:18px; bottom:18px; width:8px; cursor:ew-resize; z-index:3;"></div>
      <div data-group-resize="w" onmousedown="startTopologyGroupResize(event, '${g.id}', 'w')" style="position:absolute; left:-4px; top:18px; bottom:18px; width:8px; cursor:ew-resize; z-index:3;"></div>
      <div data-group-resize="n" onmousedown="startTopologyGroupResize(event, '${g.id}', 'n')" style="position:absolute; top:-4px; left:18px; right:18px; height:8px; cursor:ns-resize; z-index:3;"></div>
      <div data-group-resize="s" onmousedown="startTopologyGroupResize(event, '${g.id}', 's')" style="position:absolute; bottom:-4px; left:18px; right:18px; height:8px; cursor:ns-resize; z-index:3;"></div>
    ` : `
      <div data-group-resize="se" onmousedown="startTopologyGroupResize(event, '${g.id}', 'se')" style="position:absolute; right:-5px; bottom:-5px; width:12px; height:12px; background:${stroke}; border:1.5px solid #0f172a; border-radius:3px; cursor:nwse-resize; opacity:0.9; z-index:4;" title="Arrastar para redimensionar"></div>
    `;
    return `
      <div
        data-group-id="${g.id}"
        style="position:absolute; left:${g.x}px; top:${g.y}px; width:${g.w}px; height:${g.h}px; z-index:3; border:2px dashed ${stroke}; background:${fill}; border-radius:14px; pointer-events:none; ${isSel ? `box-shadow: 0 0 0 2px ${stroke}, 0 0 18px rgba(99,102,241,0.35);` : ''}"
      >
        <div
          data-group-header="${g.id}"
          onmousedown="startTopologyGroupDrag(event, '${g.id}')"
          onclick="selectTopologyGroup(event, '${g.id}', false)"
          ondblclick="selectTopologyGroup(event, '${g.id}', true)"
          style="position:absolute; left:10px; top:-14px; max-width:calc(100% - 20px); background:#0f172a; border:1.5px solid ${stroke}; color:#e0e7ff; pointer-events:auto;"
          class="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold tracking-tight cursor-grab active:cursor-grabbing select-none shadow-md hover:brightness-110"
          title="${isLockedWithNodes ? 'Arraste para mover grupo + cards internos • Duplo clique para renomear' : 'Arraste para mover SOMENTE a moldura (segure Shift para levar cards juntos) • Duplo clique para renomear'}"
        >
          <i data-lucide="grip-horizontal" class="w-3 h-3 opacity-80 shrink-0" style="color:${stroke};"></i>
          <span class="truncate max-w-[260px]" data-group-title="${g.id}">${topoEscapeHtml(g.label || "NOVO GRUPO")}</span>
          <span class="inline-flex items-center gap-0.5 pl-1 ml-0.5 border-l border-slate-700/80 shrink-0" onmousedown="event.stopPropagation()">
            <button
              type="button"
              onclick="selectTopologyGroup(event, '${g.id}', true)"
              class="p-0.5 rounded hover:bg-slate-700/90 text-cyan-300 hover:text-white cursor-pointer"
              title="Editar título, cor e tamanho do grupo"
            >
              <i data-lucide="pencil" class="w-3 h-3"></i>
            </button>
            <button
              type="button"
              onclick="toggleTopologyGroupDragMode(event, '${g.id}')"
              class="p-0.5 rounded ${isLockedWithNodes ? 'bg-amber-500/25 text-amber-300' : 'hover:bg-slate-700/90 text-slate-400 hover:text-white'} cursor-pointer"
              title="${isLockedWithNodes ? 'Modo atual: Move CARDS juntos (clique para mover só a moldura)' : 'Modo atual: Move SÓ A MOLDURA (clique para mover cards juntos)'}"
            >
              <i data-lucide="${isLockedWithNodes ? 'lock' : 'unlock'}" class="w-3 h-3"></i>
            </button>
            <button
              type="button"
              onclick="event.stopPropagation(); if(confirm('Excluir apenas esta moldura de grupo? (Os dispositivos dentro dela serão mantidos.)')) deleteTopologyGroup('${g.id}', false)"
              class="p-0.5 rounded hover:bg-rose-500/30 text-slate-400 hover:text-rose-300 cursor-pointer"
              title="Excluir apenas a moldura (mantém os dispositivos)"
            >
              <i data-lucide="trash-2" class="w-3 h-3"></i>
            </button>
          </span>
        </div>
        <div style="pointer-events:auto;">${handles}</div>
      </div>
    `;
  }).join("");
}

function addTopologyGroup() {
  const { map } = getActiveTopologyMap();
  if (!Array.isArray(map.groups)) map.groups = [];
  const vp = getActiveTopologyViewport();
  let gx = 160;
  let gy = 140;
  if (vp && vp.clientWidth > 0 && vp.clientHeight > 0) {
    const z = NetworkTopologyState.zoom || 1;
    gx = Math.round((vp.clientWidth / 2 - NetworkTopologyState.panX) / z - 190);
    gy = Math.round((vp.clientHeight / 2 - NetworkTopologyState.panY) / z - 130);
  }
  const paletteKeys = Object.keys(TOPOLOGY_GROUP_COLORS);
  const cKey = paletteKeys[map.groups.length % paletteKeys.length];
  const color = TOPOLOGY_GROUP_COLORS[cKey];
  const id = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  map.groups.push({
    id,
    label: `ZONA / GRUPO ${map.groups.length + 1}`,
    x: gx,
    y: gy,
    w: 380,
    h: 260,
    colorKey: cKey,
    stroke: color.stroke,
    fill: color.fill,
    dragWithNodes: false
  });
  NetworkTopologyState.selectedGroupId = id;
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = null;
  if (NetworkTopologyState.isFullscreen) NetworkTopologyState.inspectorOpen = true;
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
  setTimeout(() => {
    const inp = document.getElementById("topo-group-label-input");
    if (inp) { inp.focus(); inp.select(); }
  }, 40);
}

function duplicateTopologyGroup(groupId) {
  const { map } = getActiveTopologyMap();
  const src = (map.groups || []).find(item => item.id === groupId);
  if (!src) return;
  const id = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  map.groups.push({
    ...src,
    id,
    label: `${src.label || "GRUPO"} (Cópia)`,
    x: (src.x || 120) + 40,
    y: (src.y || 120) + 40,
    dragWithNodes: false
  });
  NetworkTopologyState.selectedGroupId = id;
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = null;
  if (NetworkTopologyState.isFullscreen) NetworkTopologyState.inspectorOpen = true;
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
}

function toggleTopologyGroupDragMode(event, groupId) {
  if (event) event.stopPropagation();
  const { map } = getActiveTopologyMap();
  const g = (map.groups || []).find(item => item.id === groupId);
  if (!g) return;
  g.dragWithNodes = g.dragWithNodes === true ? false : true;
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
  if (typeof showToast === "function") {
    showToast(
      g.dragWithNodes
        ? "Grupo travado com os cards internos (arrastar leva tudo junto)."
        : "Moldura liberada (arrastar move somente o quadrado do grupo).",
      "info"
    );
  }
}

function selectTopologyGroup(event, groupId, focusTitle = false) {
  if (event) event.stopPropagation();
  if (!focusTitle && NetworkTopologyState.justDragged) {
    NetworkTopologyState.justDragged = false;
    return;
  }
  NetworkTopologyState.justDragged = false;
  NetworkTopologyState.selectedGroupId = groupId;
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = null;
  if (NetworkTopologyState.isFullscreen) NetworkTopologyState.inspectorOpen = true;
  renderNetworkTopologyWorkspace();
  if (focusTitle) {
    setTimeout(() => {
      const inp = document.getElementById("topo-group-label-input");
      if (inp) {
        inp.focus();
        inp.select();
      }
    }, 40);
  }
}

function updateTopologyGroupProp(groupId, prop, value) {
  const { map } = getActiveTopologyMap();
  const g = (map.groups || []).find(item => item.id === groupId);
  if (!g) return;
  if (prop === "w" || prop === "h") {
    const parsed = parseInt(value, 10);
    if (Number.isNaN(parsed)) return;
    const minVal = prop === "w" ? 180 : 120;
    g[prop] = Math.max(minVal, Math.min(4000, parsed));
    saveTopologyMaps();
    document.querySelectorAll(`[data-group-id="${groupId}"]`).forEach(el => {
      el.style[prop === "w" ? "width" : "height"] = `${g[prop]}px`;
    });
    return;
  }
  g[prop] = value;
  saveTopologyMaps();
  if (prop === "label") {
    document.querySelectorAll(`[data-group-title="${groupId}"]`).forEach(el => {
      el.textContent = value || "GRUPO";
    });
  } else {
    renderNetworkTopologyWorkspace();
  }
}

function setTopologyGroupColor(groupId, colorKey) {
  const def = TOPOLOGY_GROUP_COLORS[colorKey];
  if (!def) return;
  const { map } = getActiveTopologyMap();
  const g = (map.groups || []).find(item => item.id === groupId);
  if (!g) return;
  g.colorKey = colorKey;
  g.stroke = def.stroke;
  g.fill = def.fill;
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
}

function deleteTopologyGroup(groupId, deleteContainedNodes = false) {
  const { map } = getActiveTopologyMap();
  const g = (map.groups || []).find(item => item.id === groupId);
  if (g && deleteContainedNodes) {
    const insideIds = new Set(
      (map.nodes || [])
        .filter(n => n.x + 77 >= g.x && n.x + 77 <= g.x + g.w && n.y + 44 >= g.y && n.y + 44 <= g.y + g.h)
        .map(n => n.id)
    );
    map.nodes = (map.nodes || []).filter(n => !insideIds.has(n.id));
    map.links = (map.links || []).filter(l => !insideIds.has(l.from) && !insideIds.has(l.to));
  }
  map.groups = (map.groups || []).filter(item => item.id !== groupId);
  if (NetworkTopologyState.selectedGroupId === groupId) NetworkTopologyState.selectedGroupId = null;
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
}

function startTopologyGroupDrag(event, groupId) {
  if (event) event.stopPropagation();
  if (event.button !== 0) return;
  const stage = event.currentTarget.closest("#topo-canvas-stage");
  const { map } = getActiveTopologyMap();
  const g = (map.groups || []).find(item => item.id === groupId);
  if (!stage || !g) return;

  NetworkTopologyState.justDragged = false;
  const startClientX = event.clientX;
  const startClientY = event.clientY;
  const origX = g.x;
  const origY = g.y;
  const zoom = NetworkTopologyState.zoom || 1;
  const groupEl = stage.querySelector(`[data-group-id="${groupId}"]`);

  // Por padrão move SOMENTE a moldura; move os cards internos juntos apenas quando dragWithNodes === true ou Shift pressionado
  const moveNodes = Boolean(g.dragWithNodes === true || event.shiftKey);
  const contained = moveNodes
    ? (map.nodes || [])
        .filter(n => n.x + 77 >= origX && n.x + 77 <= origX + g.w && n.y + 44 >= origY && n.y + 44 <= origY + g.h)
        .map(n => ({ node: n, origX: n.x, origY: n.y, el: stage.querySelector(`[data-node-id="${n.id}"]`) }))
    : [];

  const onMove = (mv) => {
    const rawDx = mv.clientX - startClientX;
    const rawDy = mv.clientY - startClientY;
    if (Math.abs(rawDx) > 3 || Math.abs(rawDy) > 3) NetworkTopologyState.justDragged = true;
    const dx = Math.round(rawDx / zoom);
    const dy = Math.round(rawDy / zoom);
    g.x = Math.max(-4000, Math.min(8000, origX + dx));
    g.y = Math.max(-3000, Math.min(6000, origY + dy));
    if (groupEl) {
      groupEl.style.left = `${g.x}px`;
      groupEl.style.top = `${g.y}px`;
    }
    if (contained.length > 0) {
      contained.forEach(item => {
        item.node.x = Math.max(-4000, Math.min(8000, item.origX + dx));
        item.node.y = Math.max(-3000, Math.min(6000, item.origY + dy));
        if (item.el) {
          item.el.style.left = `${item.node.x}px`;
          item.el.style.top = `${item.node.y}px`;
        }
      });
      const svg = stage.querySelector("#topo-svg-layer");
      if (svg) svg.innerHTML = buildTopologySvgMarkup(map, true);
      const labelsSvg = stage.querySelector("#topo-labels-layer");
      if (labelsSvg) labelsSvg.innerHTML = buildTopologyLabelsSvgMarkup(map, true);
    }
  };

  const onUp = () => {
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
    saveTopologyMaps();
  };

  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
}

function startTopologyGroupResize(event, groupId, dir) {
  if (event) event.stopPropagation();
  if (event.button !== 0) return;
  const stage = event.currentTarget.closest("#topo-canvas-stage");
  const { map } = getActiveTopologyMap();
  const g = (map.groups || []).find(item => item.id === groupId);
  if (!stage || !g) return;

  const startClientX = event.clientX;
  const startClientY = event.clientY;
  const origX = g.x;
  const origY = g.y;
  const origW = g.w;
  const origH = g.h;
  const zoom = NetworkTopologyState.zoom || 1;
  const groupEl = stage.querySelector(`[data-group-id="${groupId}"]`);

  const onMove = (mv) => {
    const dx = Math.round((mv.clientX - startClientX) / zoom);
    const dy = Math.round((mv.clientY - startClientY) / zoom);
    let nx = origX;
    let ny = origY;
    let nw = origW;
    let nh = origH;

    if (dir.includes("e")) nw = Math.max(180, origW + dx);
    if (dir.includes("s")) nh = Math.max(120, origH + dy);
    if (dir.includes("w")) {
      const clampedDx = Math.min(dx, origW - 180);
      nx = origX + clampedDx;
      nw = origW - clampedDx;
    }
    if (dir.includes("n")) {
      const clampedDy = Math.min(dy, origH - 120);
      ny = origY + clampedDy;
      nh = origH - clampedDy;
    }

    g.x = nx;
    g.y = ny;
    g.w = nw;
    g.h = nh;
    if (groupEl) {
      groupEl.style.left = `${nx}px`;
      groupEl.style.top = `${ny}px`;
      groupEl.style.width = `${nw}px`;
      groupEl.style.height = `${nh}px`;
    }
  };

  const onUp = () => {
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
    saveTopologyMaps();
  };

  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
}

// ============================================================================
// SUB-TOPOLOGIAS ANINHADAS (TOPOLOGIA DENTRO DE TOPOLOGIA) & BREADCRUMB
// ============================================================================
function openNodeSubTopology(nodeId, event) {
  if (event) event.stopPropagation();
  const { map } = getActiveTopologyMap();
  const node = (map.nodes || []).find(n => n.id === nodeId);
  if (!node) return;
  if (!node.subTopology) {
    createAndOpenNodeSubTopology(nodeId);
    return;
  }
  NetworkTopologyState.subPath.push({ nodeId: node.id, nodeName: node.name });
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.selectedGroupId = null;
  NetworkTopologyState.inspectorOpen = false;
  NetworkTopologyState.linkMode = false;
  NetworkTopologyState.linkSourceId = null;
  NetworkTopologyState.zoom = 1;
  NetworkTopologyState.panX = 0;
  NetworkTopologyState.panY = 0;
  renderNetworkTopologyWorkspace();
  if (NetworkTopologyState.isFullscreen) {
    requestAnimationFrame(() => fitTopologyToScreen());
  }
}

function createAndOpenNodeSubTopology(nodeId) {
  const { map } = getActiveTopologyMap();
  const node = (map.nodes || []).find(n => n.id === nodeId);
  if (!node) return;
  if (!node.subTopology) {
    const uplinkId = `n_up_${Date.now()}`;
    const childId = `n_ch_${Date.now() + 1}`;
    const isSwitch = node.type === "switch_poe" || node.type === "switch_periferico";
    const childType = isSwitch ? "ap" : node.type === "server" ? "vm" : "endpoint";
    const childDef = TOPOLOGY_NODE_TYPES[childType] || TOPOLOGY_NODE_TYPES.endpoint;
    node.subTopology = {
      groups: [
        {
          id: `grp_sub_${Date.now()}`,
          label: `SETORES / DISPOSITIVOS ATENDIDOS POR ${String(node.name || "ATIVO").toUpperCase()}`,
          x: 340,
          y: 100,
          w: 440,
          h: 270,
          colorKey: "cyan",
          stroke: "#06b6d4",
          fill: "rgba(6, 182, 212, 0.09)",
          dragWithNodes: false
        }
      ],
      nodes: [
        {
          id: uplinkId,
          type: node.type,
          name: `Uplink ← ${node.name}`,
          ip: node.ip || "10.0.0.1/24",
          mac: node.mac || "",
          model: node.model || "Equipamento Pai",
          hardwareClass: node.hardwareClass || "Uplink Pai",
          operationMode: node.operationMode || "Uplink Principal",
          primaryRole: getNodePrimaryRole(node),
          feedsDownstream: getNodeFeedsSummary(node) || "Distribuição interna desta sub-topologia",
          notes: `Ponto de entrada proveniente de ${node.name}`,
          vlan: node.vlan || "Trunk 802.1Q (4 VLANs)",
          poePort: "Uplink Pai",
          serialNumber: node.serialNumber || "",
          licenseExpiry: node.licenseExpiry || "",
          techOwner: node.techOwner || "Manoel Martins",
          status: node.status || "Online",
          x: 60,
          y: 190,
          zabbix: Boolean(node.zabbix),
          wazuh: Boolean(node.wazuh),
          bitdefender: Boolean(node.bitdefender),
          isoClause: node.isoClause || "ISO 27001 A.8.20",
          lgpdClause: node.lgpdClause || "LGPD Art. 46",
          evidenceRef: node.evidenceRef || "MOD-SEC-01"
        },
        {
          id: childId,
          type: childType,
          name: isSwitch ? `AP / Setor (${node.name})` : node.type === "server" ? `VM 01 (${node.name})` : `Dispositivo 01`,
          ip: childDef.defaultIp,
          mac: "00:00:00:00:00:00",
          model: childDef.defaultModel,
          hardwareClass: childDef.hardwareClass,
          operationMode: childDef.defaultMode,
          primaryRole: getDefaultPrimaryRoleForType(childType),
          feedsDownstream: isSwitch ? "Setores atendidos pelo Wi-Fi / Ponto de Parede" : "Serviço / Usuário Final",
          notes: "Clique para editar ou adicione mais ativos pela barra superior",
          vlan: childDef.defaultVlan,
          poePort: isSwitch ? "Porta PoE+" : "",
          serialNumber: "",
          licenseExpiry: "2027-12-31",
          techOwner: "Manoel Martins",
          status: "Online",
          x: 410,
          y: 190,
          zabbix: true,
          wazuh: childType === "vm" || childType === "endpoint",
          bitdefender: childType === "vm" || childType === "endpoint",
          isoClause: childDef.defaultIso,
          lgpdClause: childDef.defaultLgpd,
          evidenceRef: "MOD-SEC-01"
        }
      ],
      links: [
        {
          id: `l_sub_${Date.now()}`,
          from: uplinkId,
          to: childId,
          type: isSwitch ? "visitantes" : childType === "vm" ? "virtual" : "corp",
          media: childType === "vm" ? "vSwitch Interno (10 Gbps)" : "CAT6 (Gigabit PoE+)",
          ports: `${node.name} → Dispositivo Interno`,
          health: "UP",
          utilization: "15%",
          isoClause: "ISO 27001 A.8.22",
          evidenceRef: "Sub-Topologia SGSI"
        }
      ]
    };
    saveTopologyMaps();
  }
  openNodeSubTopology(nodeId);
}

function navigateTopologyBreadcrumb(depth) {
  if (depth < 0) {
    openGlobalTopologyView();
    return;
  }
  NetworkTopologyState.viewMode = "unit";
  NetworkTopologyState.subPath = NetworkTopologyState.subPath.slice(0, depth);
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.selectedGroupId = null;
  NetworkTopologyState.inspectorOpen = false;
  NetworkTopologyState.linkMode = false;
  NetworkTopologyState.linkSourceId = null;
  NetworkTopologyState.zoom = 1;
  NetworkTopologyState.panX = 0;
  NetworkTopologyState.panY = 0;
  renderNetworkTopologyWorkspace();
  if (NetworkTopologyState.isFullscreen) {
    requestAnimationFrame(() => fitTopologyToScreen());
  }
}

function openFullTopologyTreeView() {
  if (NetworkTopologyState.viewMode !== "tree") {
    NetworkTopologyState.previousViewMode = NetworkTopologyState.viewMode;
  }
  NetworkTopologyState.viewMode = "tree";
  NetworkTopologyState.exportMenuOpen = false;
  renderNetworkTopologyWorkspace();
}

function closeFullTopologyTreeView() {
  NetworkTopologyState.viewMode = NetworkTopologyState.previousViewMode === "unit" ? "unit" : "global";
  renderNetworkTopologyWorkspace();
  if (NetworkTopologyState.isFullscreen) {
    requestAnimationFrame(() => fitTopologyToScreen());
  }
}

function jumpToTopologyNode(unitId, subPathJson, nodeId) {
  let parsedPath = [];
  try {
    parsedPath = Array.isArray(subPathJson) ? subPathJson : JSON.parse(subPathJson || "[]");
  } catch (e) {
    parsedPath = [];
  }
  NetworkTopologyState.viewMode = "unit";
  NetworkTopologyState.activeUnitId = unitId;
  NetworkTopologyState.subPath = parsedPath;
  NetworkTopologyState.selectedNodeId = nodeId || null;
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.selectedGroupId = null;
  NetworkTopologyState.inspectorOpen = Boolean(nodeId);
  NetworkTopologyState.linkMode = false;
  NetworkTopologyState.linkSourceId = null;
  NetworkTopologyState.zoom = 1;
  NetworkTopologyState.panX = 0;
  NetworkTopologyState.panY = 0;
  renderNetworkTopologyWorkspace();
  requestAnimationFrame(() => fitTopologyToScreen());
}

function collectTopologyHealthAlerts(map) {
  const alerts = [];
  map.nodes.forEach(n => {
    if (n.status === "Offline") {
      alerts.push({ severity: "DOWN", source: n.name, detail: `Ativo OFFLINE (${n.ip || "sem IP"}) — verificar conectividade física / alimentação.` });
    } else if (n.status === "Alerta") {
      alerts.push({ severity: "DEGRADED", source: n.name, detail: `Alerta NOC/SIEM ativo no dispositivo (${n.ip || "sem IP"}).` });
    }
    if (Array.isArray(n.interfaces)) {
      n.interfaces.forEach(p => {
        if (p.health === "DOWN") {
          alerts.push({ severity: "DOWN", source: `${n.name} [${p.port}]`, detail: `QUEDA / FALHA FÍSICA na porta (${p.role} → ${p.target || "destino"}).` });
        } else if (p.health === "DEGRADED") {
          alerts.push({ severity: "DEGRADED", source: `${n.name} [${p.port}]`, detail: `SATURAÇÃO DE BANDA / DEGRADAÇÃO (${p.utilization || "uso elevado"} → ${p.target || "destino"}).` });
        }
      });
    }
  });
  map.links.forEach(lk => {
    const s = map.nodes.find(x => x.id === lk.from);
    const d = map.nodes.find(x => x.id === lk.to);
    if (lk.health === "DOWN") {
      alerts.push({ severity: "DOWN", source: `Enlace ${s?.name || "?"} ↔ ${d?.name || "?"}`, detail: `LINK INDISPONÍVEL (${lk.media || "cabo"} • ${lk.ports || "portas"}).` });
    } else if (lk.health === "DEGRADED") {
      alerts.push({ severity: "DEGRADED", source: `Enlace ${s?.name || "?"} ↔ ${d?.name || "?"}`, detail: `SATURAÇÃO DE BANDA (${lk.utilization || ">80%"} em ${lk.media || "cabo"}).` });
    }
  });
  return alerts;
}

function computeTopologyLinkGeometries(map) {
  const nodesById = new Map((map.nodes || []).map(n => [n.id, n]));
  const fanOutGroups = new Map();

  (map.links || []).forEach(lk => {
    const src = nodesById.get(lk.from);
    const dst = nodesById.get(lk.to);
    if (!src || !dst) return;
    if (!fanOutGroups.has(lk.from)) fanOutGroups.set(lk.from, []);
    fanOutGroups.get(lk.from).push({ lk, src, dst });
  });

  // Alterna t entre 0.35, 0.50 e 0.65 para múltiplos cabos saindo do mesmo ativo (ex.: Switch 01)
  const slotByLinkId = new Map();
  const T_CYCLE = [0.35, 0.50, 0.65];
  fanOutGroups.forEach(group => {
    if (group.length > 1) {
      group.sort((a, b) => (a.dst.y - b.dst.y) || (a.dst.x - b.dst.x));
      group.forEach((entry, idx) => {
        slotByLinkId.set(entry.lk.id, T_CYCLE[idx % T_CYCLE.length]);
      });
    } else if (group.length === 1) {
      slotByLinkId.set(group[0].lk.id, 0.50);
    }
  });

  const nodeRects = (map.nodes || []).map(n => ({
    x: n.x - 4,
    y: n.y - 4,
    w: 162,
    h: 112
  }));
  const placedLabels = [];
  const rectsOverlap = (a, b) =>
    a.x < b.x + b.w + 4 &&
    a.x + a.w + 4 > b.x &&
    a.y < b.y + b.h + 3 &&
    a.y + a.h + 3 > b.y;

  const evalPoint = (leftToRight, x1, y1, cx1, cy1, cx2, cy2, x2, y2, t) => {
    if (leftToRight) {
      const u = 1 - t;
      return {
        x: Math.round(u * u * u * x1 + 3 * u * u * t * cx1 + 3 * u * t * t * cx2 + t * t * t * x2),
        y: Math.round(u * u * u * y1 + 3 * u * u * t * cy1 + 3 * u * t * t * cy2 + t * t * t * y2)
      };
    }
    return {
      x: Math.round(x1 + (x2 - x1) * t),
      y: Math.round(y1 + (y2 - y1) * t)
    };
  };

  return (map.links || []).map(lk => {
    const src = nodesById.get(lk.from);
    const dst = nodesById.get(lk.to);
    if (!src || !dst) return null;
    const def = TOPOLOGY_LINK_TYPES[lk.type] || TOPOLOGY_LINK_TYPES.trunk_poe;

    const leftToRight = dst.x >= src.x + 155;
    const rightToLeft = src.x >= dst.x + 155;
    const x1 = leftToRight ? src.x + 162 : rightToLeft ? src.x : src.x + 81;
    const y1 = src.y + 46;
    const x2 = leftToRight ? dst.x : rightToLeft ? dst.x + 162 : dst.x + 81;
    const y2 = dst.y + 46;

    const curved = leftToRight || rightToLeft;
    const dx = Math.max(44, Math.abs(x2 - x1) * 0.45) * (leftToRight ? 1 : -1);
    const cx1 = x1 + dx;
    const cy1 = y1;
    const cx2 = x2 - dx;
    const cy2 = y2;
    const pathD = curved
      ? `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`
      : `M ${x1} ${y1} L ${x2} ${y2}`;

    const shortMedia = (lk.media || def.defaultMedia || "CAT6").split(" ")[0];
    const healthPrefix = lk.health === "DOWN" ? "✕ " : lk.health === "DEGRADED" ? "⚠ " : "";
    const badgeText = lk.badgeLabel
      ? `${healthPrefix}${lk.badgeLabel}`
      : `${healthPrefix}${def.label.slice(0, 13)} • ${shortMedia}`;
    const badgeW = Math.max(76, Math.min(134, Math.round(badgeText.length * 5.6 + 18)));
    const badgeH = 19;
    const halfW = Math.round(badgeW / 2);

    const baseT = slotByLinkId.has(lk.id)
      ? slotByLinkId.get(lk.id)
      : (typeof lk.labelT === "number" ? lk.labelT : 0.5);
    const tCandidates = [baseT, 0.35, 0.50, 0.65, 0.28, 0.72, 0.42, 0.58];
    const yNudges = [0, -21, 21, -40, 40];

    let chosenPt = evalPoint(curved, x1, y1, cx1, cy1, cx2, cy2, x2, y2, baseT);
    let foundClean = false;

    for (const yOff of yNudges) {
      for (const tc of tCandidates) {
        const pt = evalPoint(curved, x1, y1, cx1, cy1, cx2, cy2, x2, y2, tc);
        const cand = { x: pt.x - halfW, y: pt.y + yOff - Math.round(badgeH / 2), w: badgeW, h: badgeH };
        const hitsLabel = placedLabels.some(r => rectsOverlap(cand, r));
        const hitsNode = nodeRects.some(r => rectsOverlap(cand, r));
        if (!hitsLabel && !hitsNode) {
          chosenPt = { x: pt.x, y: pt.y + yOff };
          placedLabels.push(cand);
          foundClean = true;
          break;
        }
      }
      if (foundClean) break;
    }

    if (!foundClean) {
      // Fallback: ao menos evita colidir com outro rótulo
      for (const yOff of yNudges) {
        const cand = { x: chosenPt.x - halfW, y: chosenPt.y + yOff - Math.round(badgeH / 2), w: badgeW, h: badgeH };
        if (!placedLabels.some(r => rectsOverlap(cand, r))) {
          chosenPt = { x: chosenPt.x, y: chosenPt.y + yOff };
          placedLabels.push(cand);
          break;
        }
      }
    }

    return { lk, def, pathD, mx: chosenPt.x, my: chosenPt.y, badgeText, badgeW, badgeH, halfW };
  }).filter(Boolean);
}

// CAMADA INFERIOR (z-index: 5): Grupos (somente em exportação estática) + Curvas/Linhas dos cabos
function buildTopologySvgMarkup(map, interactive = true) {
  const groupsSvg = (!interactive && Array.isArray(map.groups)) ? map.groups.map(g => `
    <g>
      <rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="14" fill="${g.fill || 'rgba(99,102,241,0.08)'}" stroke="${g.stroke || '#6366f1'}" stroke-width="1.8" stroke-dasharray="6,4" />
      <rect x="${g.x + 10}" y="${g.y - 10}" width="${Math.min(g.w - 20, Math.max(160, (g.label || '').length * 5.6 + 20))}" height="20" rx="5" fill="#0f172a" stroke="${g.stroke || '#6366f1'}" stroke-width="1.3" />
      <text x="${g.x + 18}" y="${g.y + 3}" fill="#e0e7ff" font-size="8.5" font-weight="800" font-family="sans-serif">${topoEscapeHtml(g.label || "")}</text>
    </g>
  `).join("") : "";

  const geoms = computeTopologyLinkGeometries(map);
  const linksSvg = geoms.map(({ lk, def, pathD }) => {
    const isSel = interactive && lk.id === NetworkTopologyState.selectedLinkId;
    const telemetryDown = isLinkTelemetryDown(map, lk);
    const effectiveHealth = telemetryDown ? "DOWN" : lk.health;
    const strokeColor = effectiveHealth === "DOWN" ? "#e11d48" : effectiveHealth === "DEGRADED" ? "#f59e0b" : (isSel ? "#facc15" : def.color);
    const dashAttr = effectiveHealth === "DOWN" ? 'stroke-dasharray="6,4"' : (def.dash ? `stroke-dasharray="${def.dash}"` : "");
    const hoverAttrs = interactive
      ? `class="topo-link-group cursor-pointer ${isSel ? 'topo-link-selected' : ''}" data-link-id="${lk.id}" onclick="selectTopologyLink(event, '${lk.id}')" onmouseenter="highlightTopologyLink('${lk.id}')" onmouseleave="clearTopologyLinkHighlight()"`
      : "";

    return `
      <g ${hoverAttrs}>
        <path class="topo-link-stroke" d="${pathD}" fill="none" stroke="${strokeColor}" stroke-width="${isSel || effectiveHealth === 'DOWN' ? '3.8' : '2.6'}" ${dashAttr} stroke-linecap="round" />
        ${interactive ? `<path d="${pathD}" fill="none" stroke="transparent" stroke-width="16" />` : ""}
      </g>
    `;
  }).join("");

  return groupsSvg + linksSvg;
}

// CAMADA SUPERIOR (z-index: 30): Pílulas de identificação dos cabos (sempre nítidas acima dos fios e cards)
function buildTopologyLabelsSvgMarkup(map, interactive = true) {
  const geoms = computeTopologyLinkGeometries(map);
  return geoms.map(({ lk, def, mx, my, badgeText, badgeW, badgeH, halfW }) => {
    const isSel = interactive && lk.id === NetworkTopologyState.selectedLinkId;
    const telemetryDown = isLinkTelemetryDown(map, lk);
    const effectiveHealth = telemetryDown ? "DOWN" : lk.health;
    const displayLabel = telemetryDown && !badgeText.startsWith("✕") ? `✕ ${badgeText}` : badgeText;
    const adjW = telemetryDown ? Math.max(badgeW, Math.round(displayLabel.length * 5.6 + 18)) : badgeW;
    const adjHalfW = Math.round(adjW / 2);
    const strokeColor = effectiveHealth === "DOWN" ? "#e11d48" : effectiveHealth === "DEGRADED" ? "#f59e0b" : (isSel ? "#facc15" : def.color);
    const textFill = effectiveHealth === "DOWN" ? "#fda4af" : effectiveHealth === "DEGRADED" ? "#fde68a" : "#f8fafc";
    const interactiveAttrs = interactive
      ? `class="topo-label-group cursor-pointer ${isSel ? 'topo-link-selected' : ''}" data-link-label-id="${lk.id}" style="pointer-events:auto;" onclick="selectTopologyLink(event, '${lk.id}')" onmouseenter="highlightTopologyLink('${lk.id}')" onmouseleave="clearTopologyLinkHighlight()"`
      : "";
    return `
      <g ${interactiveAttrs}>
        <rect x="${mx - adjHalfW}" y="${my - Math.round(badgeH / 2)}" width="${adjW}" height="${badgeH}" rx="5" fill="#0f172a" fill-opacity="1" stroke="${strokeColor}" stroke-width="${isSel || telemetryDown ? '2' : '1.35'}" />
        <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="${textFill}" font-size="8" font-weight="700" font-family="sans-serif">${topoEscapeHtml(displayLabel)}</text>
      </g>
    `;
  }).join("");
}

// ============================================================================
// VISÃO GLOBAL MULTINÍVEL (MACRO HUB-AND-SPOKE: MATRIZ <-> TODAS AS OBRAS)
// ============================================================================
function buildGlobalMacroSvgMarkup(hubPos, hubW, obraSummaries, obraPositions) {
  const sx = hubPos.x + Math.round(hubW / 2);
  const sy = hubPos.y + 172;
  const items = obraSummaries.map((os) => {
    const op = obraPositions[os.unit.id] || { x: 0, y: 296 };
    const ox = op.x + 108;
    const oy = op.y;
    const mx = Math.round((sx + ox) / 2);
    const my = Math.round((sy + oy) / 2) + 4;
    const stroke = os.health === "DOWN" ? "#e11d48" : os.health === "DEGRADED" ? "#f59e0b" : "#06b6d4";
    const statusLabel = os.health === "DOWN" ? "✕ QUEDA" : os.health === "DEGRADED" ? "⚠ ALERTA" : "Lan-to-Lan Infotec • UP";
    return { os, ox, oy, mx, my, stroke, statusLabel };
  });
  const lines = items.map(({ os, ox, oy, stroke }) => `
    <g class="cursor-pointer" onclick="drillDownTopologyUnit('${topoEscapeHtml(os.unit.id)}')">
      <line x1="${sx}" y1="${sy}" x2="${ox}" y2="${oy}" stroke="${stroke}" stroke-width="3" stroke-dasharray="8,5" stroke-linecap="round" />
    </g>
  `).join("");
  const pills = items.map(({ os, mx, my, stroke, statusLabel }) => `
    <g class="cursor-pointer" onclick="drillDownTopologyUnit('${topoEscapeHtml(os.unit.id)}')">
      <rect x="${mx - 68}" y="${my - 10}" width="136" height="20" rx="5" fill="#0f172a" fill-opacity="1" stroke="${stroke}" stroke-width="1.3" />
      <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#f8fafc" font-size="8.2" font-weight="700" font-family="sans-serif">${statusLabel}</text>
    </g>
  `).join("");
  return lines + pills;
}

function handleGlobalUnitClick(event, unitId) {
  if (event) event.stopPropagation();
  if (NetworkTopologyState.justDragged) {
    NetworkTopologyState.justDragged = false;
    return;
  }
  drillDownTopologyUnit(unitId);
}

function startGlobalTopologyDrag(event, unitId) {
  if (event) event.stopPropagation();
  if (event.button !== 0) return;
  const stage = event.currentTarget.closest("#topo-canvas-stage");
  const layout = NetworkTopologyState._lastGlobalLayout;
  if (!stage || !layout) return;

  const isMatriz = unitId === layout.matriz.id;
  const posObj = isMatriz ? layout.hubPos : layout.obraPositions[unitId];
  if (!posObj) return;

  NetworkTopologyState.draggingNodeId = unitId;
  NetworkTopologyState.justDragged = false;
  const startClientX = event.clientX;
  const startClientY = event.clientY;
  const startX = posObj.x;
  const startY = posObj.y;
  const zoom = NetworkTopologyState.zoom || 1;
  const el = event.currentTarget;

  const onMove = (mv) => {
    if (!NetworkTopologyState.draggingNodeId) return;
    const rawDx = mv.clientX - startClientX;
    const rawDy = mv.clientY - startClientY;
    if (Math.abs(rawDx) > 3 || Math.abs(rawDy) > 3) {
      NetworkTopologyState.justDragged = true;
    }
    const nx = Math.max(-4000, Math.min(8000, Math.round(startX + rawDx / zoom)));
    const ny = Math.max(-3000, Math.min(6000, Math.round(startY + rawDy / zoom)));
    posObj.x = nx;
    posObj.y = ny;
    el.style.left = `${nx}px`;
    el.style.top = `${ny}px`;
    const svg = stage.querySelector("#topo-global-svg-layer");
    if (svg) {
      svg.innerHTML = buildGlobalMacroSvgMarkup(layout.hubPos, layout.hubW, layout.obraSummaries, layout.obraPositions);
    }
  };

  const onUp = () => {
    NetworkTopologyState.draggingNodeId = null;
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
    if (!NetworkTopologyState.maps.__GLOBAL_POS__) NetworkTopologyState.maps.__GLOBAL_POS__ = {};
    NetworkTopologyState.maps.__GLOBAL_POS__[unitId] = { x: posObj.x, y: posObj.y };
    saveTopologyMaps();
  };

  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
}

function renderGlobalTopologyDashboardMarkup() {
  const units = getTopologyUnits();
  const matriz = units.find(u => u.hierarchy === "principal" || u.isHeadquarters || u.id === "MATRIZ-001") || units[0];
  const obras = units.filter(u => u !== matriz);

  const unitSummaries = units.map(u => {
    const m = getTopologyMapForUnit(u);
    const alerts = collectTopologyHealthAlerts(m);
    const ports = m.nodes.reduce((a, n) => a + (Array.isArray(n.interfaces) ? n.interfaces.length : 0), 0);
    const zabbix = m.nodes.filter(n => n.zabbix).length;
    const wazuh = m.nodes.filter(n => n.wazuh).length;
    const bitdef = m.nodes.filter(n => n.bitdefender).length;
    const grc = m.nodes.filter(n => n.isoClause && n.lgpdClause).length;
    const down = alerts.filter(a => a.severity === "DOWN").length;
    const deg = alerts.filter(a => a.severity === "DEGRADED").length;
    return {
      unit: u,
      isMatriz: u === matriz,
      map: m,
      nodesCount: m.nodes.length,
      linksCount: m.links.length,
      portsCount: ports,
      zabbix,
      wazuh,
      bitdef,
      grc,
      down,
      deg,
      health: down > 0 ? "DOWN" : deg > 0 ? "DEGRADED" : "UP"
    };
  });

  const totals = unitSummaries.reduce((acc, s) => {
    acc.nodes += s.nodesCount;
    acc.ports += s.portsCount;
    acc.links += s.linksCount;
    acc.zabbix += s.zabbix;
    acc.wazuh += s.wazuh;
    acc.bitdef += s.bitdef;
    acc.grc += s.grc;
    acc.down += s.down;
    acc.deg += s.deg;
    return acc;
  }, { nodes: 0, ports: 0, links: 0, zabbix: 0, wazuh: 0, bitdef: 0, grc: 0, down: 0, deg: 0 });

  const globalGrcPct = totals.nodes > 0 ? Math.round((totals.grc / totals.nodes) * 100) : 0;

  // Posicionamento Macro Hub-and-Spoke em Canvas Virtual Livre (4000x3000 + coordenadas livres)
  const obraSummaries = unitSummaries.filter(s => !s.isMatriz);
  const spokeSpacing = 250;
  const baseLayoutW = Math.max(900, Math.max(1, obraSummaries.length) * spokeSpacing + 80);
  const hubW = 280;
  const defaultHubX = Math.round(baseLayoutW / 2 - hubW / 2);
  const defaultHubY = 26;
  const spokeTop = 296;
  const matrizSummary = unitSummaries.find(s => s.isMatriz) || unitSummaries[0];

  const totalSpokesW = obraSummaries.length * spokeSpacing;
  const spokesStartX = Math.round((baseLayoutW - totalSpokesW) / 2);

  loadTopologyMaps();
  const savedGlobalPos = (NetworkTopologyState.maps && NetworkTopologyState.maps.__GLOBAL_POS__) || {};
  const hubPos = savedGlobalPos[matriz.id] || { x: defaultHubX, y: defaultHubY };
  const hubX = hubPos.x;
  const hubY = hubPos.y;

  const obraPositions = {};
  obraSummaries.forEach((os, idx) => {
    const defX = Math.round(spokesStartX + idx * spokeSpacing + (spokeSpacing - 216) / 2);
    obraPositions[os.unit.id] = savedGlobalPos[os.unit.id] || { x: defX, y: spokeTop };
  });

  // Guarda referência para redraw live durante drag na Visão Global
  NetworkTopologyState._lastGlobalLayout = { matriz, hubW, hubPos, obraSummaries, obraPositions };

  const macroSvgLines = buildGlobalMacroSvgMarkup(hubPos, hubW, obraSummaries, obraPositions);

  const matrizHealthBadge = matrizSummary.health === "DOWN"
    ? `<span class="px-2 py-0.5 rounded bg-rose-500 text-white text-[9px] font-bold animate-pulse">QUEDA NOC</span>`
    : matrizSummary.health === "DEGRADED"
    ? `<span class="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-bold animate-pulse">ALERTA NOC</span>`
    : `<span class="px-2 py-0.5 rounded bg-emerald-500 text-white text-[9px] font-bold">ONLINE • HUB</span>`;

  const spokeCardsHtml = obraSummaries.map((os) => {
    const pos = obraPositions[os.unit.id];
    const borderClr = os.health === "DOWN" ? "#e11d48" : os.health === "DEGRADED" ? "#f59e0b" : "#0891b2";
    const dotClr = os.health === "DOWN" ? "bg-rose-500 animate-pulse" : os.health === "DEGRADED" ? "bg-amber-400 animate-pulse" : "bg-emerald-400";
    return `
      <div
        data-global-unit-id="${topoEscapeHtml(os.unit.id)}"
        onmousedown="startGlobalTopologyDrag(event, '${topoEscapeHtml(os.unit.id)}')"
        onclick="handleGlobalUnitClick(event, '${topoEscapeHtml(os.unit.id)}')"
        style="left:${pos.x}px; top:${pos.y}px; width:216px; border-color:${borderClr};"
        class="absolute rounded-2xl bg-slate-900/95 border-2 p-3 text-white shadow-lg cursor-grab active:cursor-grabbing hover:ring-2 hover:ring-cyan-400/60 transition-shadow select-none z-10"
        title="Arraste para reposicionar livremente ou clique para abrir o Packet Tracer de ${topoEscapeHtml(os.unit.name)}"
      >
        <div class="flex items-center justify-between gap-1 mb-1">
          <span class="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono text-[9px] font-bold">${topoEscapeHtml(os.unit.id)}</span>
          <span class="inline-flex items-center gap-1 text-[9px] font-bold text-slate-300">
            <span class="w-2 h-2 rounded-full ${dotClr}"></span>
            ${os.health === "UP" ? "SAUDÁVEL" : os.health}
          </span>
        </div>
        <div class="text-xs font-extrabold text-white truncate">${topoEscapeHtml(os.unit.name)}</div>
        <div class="text-[10px] text-slate-400 truncate mt-0.5">${topoEscapeHtml(os.unit.residentEngineer || "Obra Ativa AC Engenharia")}</div>
        <div class="grid grid-cols-3 gap-1 mt-2 pt-2 border-t border-slate-700/80 text-center text-[9.5px]">
          <div class="bg-slate-800/80 rounded p-1"><span class="text-slate-400 block text-[8px]">Ativos</span><strong>${os.nodesCount}</strong></div>
          <div class="bg-slate-800/80 rounded p-1"><span class="text-slate-400 block text-[8px]">Portas</span><strong>${os.portsCount}</strong></div>
          <div class="bg-slate-800/80 rounded p-1"><span class="text-slate-400 block text-[8px]">Zabbix</span><strong>${os.zabbix}</strong></div>
        </div>
        <div class="mt-2 text-center py-1 rounded-lg bg-[#004b93] hover:bg-[#0284c7] text-[10px] font-bold text-white flex items-center justify-center gap-1">
          <i data-lucide="zoom-in" class="w-3 h-3"></i>
          <span>Abrir Topologia (Drill-Down)</span>
        </div>
      </div>
    `;
  }).join("");

  const stageTransform = `transform: translate(${NetworkTopologyState.panX}px, ${NetworkTopologyState.panY}px) scale(${NetworkTopologyState.zoom}); transform-origin: 0 0;`;
  const unitQuickOptionsHtml = units.map(u => {
    const isM = u.hierarchy === "principal" || u.isHeadquarters || u.id === "MATRIZ-001";
    return `<option value="${topoEscapeHtml(u.id)}">${isM ? "🏢 Matriz — " : "🏗️ Obra — "}${topoEscapeHtml(u.name)}</option>`;
  }).join("");

  const macroCanvasBody = `
    <div
      id="topo-canvas-viewport"
      onwheel="handleTopologyWheel(event)"
      onmousedown="startTopologyPan(event)"
      class="relative ${NetworkTopologyState.isFullscreen ? 'flex-1 h-full' : 'h-[520px]'} w-full overflow-hidden bg-slate-950 cursor-grab select-none"
      style="background-image: radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px); background-size: 22px 22px; background-position: ${NetworkTopologyState.panX}px ${NetworkTopologyState.panY}px;"
    >
      <div id="topo-canvas-stage" class="relative" style="width:4000px; height:3000px; overflow:visible; ${stageTransform}">
        <svg id="topo-global-svg-layer" width="4000" height="3000" class="absolute inset-0 pointer-events-auto" style="overflow:visible;" xmlns="http://www.w3.org/2000/svg">
          ${macroSvgLines}
        </svg>

        <!-- Nó Central: Matriz Principal -->
        <div
          data-global-unit-id="${topoEscapeHtml(matriz.id)}"
          onmousedown="startGlobalTopologyDrag(event, '${topoEscapeHtml(matriz.id)}')"
          onclick="handleGlobalUnitClick(event, '${topoEscapeHtml(matriz.id)}')"
          style="left:${hubX}px; top:${hubY}px; width:${hubW}px;"
          class="absolute rounded-2xl bg-gradient-to-br from-[#0b1a30] to-[#003b75] border-2 border-amber-400 p-3.5 text-white shadow-xl cursor-grab active:cursor-grabbing hover:ring-2 hover:ring-amber-300/70 transition-shadow select-none z-10"
          title="Arraste para reposicionar livremente ou clique para abrir o mapa Packet Tracer da Matriz"
        >
          <div class="flex items-center justify-between gap-2 mb-1">
            <span class="px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono text-[9.5px] font-bold">HUB PRINCIPAL • ${topoEscapeHtml(matriz.id)}</span>
            ${matrizHealthBadge}
          </div>
          <div class="text-sm font-extrabold text-white flex items-center gap-1.5">
            <i data-lucide="building-2" class="w-4 h-4 text-amber-300 shrink-0"></i>
            <span class="truncate">${topoEscapeHtml(matriz.name)}</span>
          </div>
          <div class="text-[10px] text-blue-200 mt-0.5">Infotec + Netis • RB3011UiAS-RM • Lan-to-Lan Obras</div>
          <div class="grid grid-cols-3 gap-1.5 mt-2 pt-2 border-t border-white/15 text-center text-[10px]">
            <div class="bg-white/10 rounded p-1"><span class="text-blue-200 block text-[8.5px]">Ativos</span><strong>${matrizSummary.nodesCount}</strong></div>
            <div class="bg-white/10 rounded p-1"><span class="text-blue-200 block text-[8.5px]">Portas</span><strong>${matrizSummary.portsCount}</strong></div>
            <div class="bg-white/10 rounded p-1"><span class="text-blue-200 block text-[8.5px]">NOC/SIEM</span><strong>${matrizSummary.zabbix}/${matrizSummary.wazuh}</strong></div>
          </div>
        </div>

        ${spokeCardsHtml || `
          <div style="left:${Math.max(40, hubX - 60)}px; top:295px; width:370px;" class="absolute rounded-xl bg-slate-900/90 border border-dashed border-slate-600 p-4 text-center text-slate-300 text-xs">
            Nenhuma Obra adicional cadastrada ainda. Cadastre Obras no módulo <strong>Matriz &amp; Obras</strong> para visualizá-las automaticamente conectadas aqui.
          </div>
        `}
      </div>
      ${renderTopologyZoomControlsHtml()}
    </div>
  `;

  if (NetworkTopologyState.isFullscreen) {
    return `
      <div data-topo-fs-shell="true" style="position:fixed; inset:0; z-index:9000; width:100vw; height:100vh;" class="bg-slate-950 flex flex-col overflow-hidden">
        <div class="px-4 py-2.5 bg-slate-900 border-b border-slate-800 text-slate-100 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div class="flex items-center gap-2.5 flex-wrap">
            <span class="font-mono font-bold text-xs flex items-center gap-2">
              <span class="w-2 h-2 rounded-full ${totals.down > 0 ? 'bg-rose-500 animate-pulse' : totals.deg > 0 ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}"></span>
              MAPA CORPORATIVO GLOBAL — AC ENGENHARIA (MATRIZ &amp; OBRAS)
            </span>
            <span class="px-2 py-0.5 rounded bg-blue-500/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold">TELA CHEIA • 1 Matriz + ${obras.length} Obra(s)</span>
            ${renderTopologyTelemetryHeaderControlsHtml(true)}
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <select onchange="if(this.value) drillDownTopologyUnit(this.value)" class="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-100">
              <option value="">Drill-Down rápido (Ir para unidade...)</option>
              ${unitQuickOptionsHtml}
            </select>
            <button type="button" onclick="openFullTopologyTreeView()" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer" title="Abrir Visão em Árvore Completa da Rede">
              <i data-lucide="git-fork" class="w-3.5 h-3.5"></i>
              <span>Árvore Completa</span>
            </button>
            <button type="button" onclick="drillDownTopologyUnit('${topoEscapeHtml(matriz.id)}')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
              <i data-lucide="building-2" class="w-3.5 h-3.5 text-amber-400"></i>
              <span>Matriz</span>
            </button>
            ${renderTopologyExportDropdownHtml(true)}
            <button type="button" onclick="toggleTopologyFullscreen(false)" class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs" title="Sair da Tela Cheia (ESC)">
              <i data-lucide="minimize-2" class="w-3.5 h-3.5"></i>
              <span>Sair (ESC)</span>
            </button>
          </div>
        </div>
        ${macroCanvasBody}
        ${renderTopologyRogueModalHtml()}
      </div>
    `;
  }

  return `
    ${renderTopologyRogueModalHtml()}
    <!-- Cabeçalho Visão Global Multinível -->
    <div class="card-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-4">
      <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <i data-lucide="globe-2" class="w-5 h-5 text-[#004b93]"></i>
              <span>Módulo Global de Topologia &amp; Infraestrutura — AC Engenharia</span>
            </h3>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-[#004b93] border border-blue-200">Hierarquia Multinível (Global → Local)</span>
            ${renderTopologyTelemetryHeaderControlsHtml(false)}
          </div>
          <p class="text-xs text-slate-500 mt-0.5">Visão macro corporativa interligando a <strong>Matriz (Escritório Central)</strong> às <strong>Obras</strong> ativas (<strong>Santa Lúcia, Grand View e Pérolas do Mar</strong>) via <strong>Transporte de Dados (Lan-to-Lan Infotec)</strong>. Clique em qualquer unidade para fazer <strong>Drill-Down</strong> no mapa Packet Tracer detalhado.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" onclick="openFullTopologyTreeView()" class="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <i data-lucide="git-fork" class="w-3.5 h-3.5 text-indigo-600"></i>
            <span>Árvore Completa</span>
          </button>
          <button type="button" onclick="drillDownTopologyUnit('${topoEscapeHtml(matriz.id)}')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <i data-lucide="building-2" class="w-3.5 h-3.5 text-[#004b93]"></i>
            <span>Inspecionar Matriz</span>
          </button>
          ${renderTopologyExportDropdownHtml(false)}
        </div>
      </div>

      <!-- KPIs Consolidados Corporativos -->
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200"><span class="text-[10.5px] text-slate-500 block">Escopo Corporativo</span><strong class="text-slate-900 text-sm">1 Matriz + ${obras.length} Obra(s)</strong></div>
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200"><span class="text-[10.5px] text-slate-500 block">Ativos / Portas</span><strong class="text-slate-900 text-sm">${totals.nodes} ativos • ${totals.ports}p</strong></div>
        <div class="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200"><span class="text-[10.5px] text-rose-700 block">Zabbix NOC</span><strong class="text-rose-900 text-sm">${totals.zabbix} monitorados</strong></div>
        <div class="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200"><span class="text-[10.5px] text-blue-700 block">Wazuh SIEM</span><strong class="text-blue-900 text-sm">${totals.wazuh} integrados</strong></div>
        <div class="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200"><span class="text-[10.5px] text-emerald-700 block">Bitdefender XDR</span><strong class="text-emerald-900 text-sm">${totals.bitdef} endpoints</strong></div>
        <div class="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200"><span class="text-[10.5px] text-indigo-700 block">GRC ISO / LGPD</span><strong class="text-indigo-900 text-sm">${globalGrcPct}% mapeado</strong></div>
      </div>
    </div>

    <!-- Canvas Macro Interativo (Hub Matriz <-> Spokes Obras) -->
    <div class="card-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
      <div class="px-4 py-2.5 bg-slate-900 text-slate-200 text-xs flex items-center justify-between flex-wrap gap-2">
        <div class="flex items-center gap-2.5 flex-wrap">
          <span class="font-mono font-bold flex items-center gap-2">
            <span class="w-2 h-2 rounded-full ${totals.down > 0 ? 'bg-rose-500 animate-pulse' : totals.deg > 0 ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}"></span>
            MAPA CORPORATIVO GLOBAL — AC ENGENHARIA (MATRIZ &amp; OBRAS)
          </span>
          <button type="button" onclick="toggleTopologyFullscreen(true)" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-[#004b93] text-slate-100 border border-slate-700 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors" title="Abrir em Tela Cheia Interativa">
            <i data-lucide="maximize-2" class="w-3.5 h-3.5 text-cyan-300"></i>
            <span>Tela Cheia</span>
          </button>
        </div>
        <span class="text-[11px] text-cyan-300 font-semibold">Clique na Matriz ou em qualquer Obra para Drill-Down • Arraste o fundo para mover • Scroll para Zoom</span>
      </div>
      ${macroCanvasBody}
    </div>

    <!-- Tabela Resumo de Saúde & Conformidade por Unidade -->
    <div class="card-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
      <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <span class="text-xs font-bold text-slate-800">Painel Consolidado por Unidade (Matriz &amp; Obras)</span>
        <span class="text-[11px] text-slate-500">Zabbix NOC • Wazuh SIEM • Bitdefender GravityZone • ISO 27001 / LGPD</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-slate-50/70 border-b border-slate-200 text-slate-600">
            <tr>
              <th class="py-2.5 px-3">Unidade</th>
              <th class="py-2.5 px-3 text-center">Ativos / Portas</th>
              <th class="py-2.5 px-3 text-center">Zabbix / Wazuh / XDR</th>
              <th class="py-2.5 px-3 text-center">Saúde Interfaces</th>
              <th class="py-2.5 px-3 text-right">Ação</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${unitSummaries.map(s => `
              <tr class="hover:bg-blue-50/40 transition-colors">
                <td class="py-2.5 px-3 font-bold text-slate-900">
                  <span class="px-1.5 py-0.5 rounded font-mono text-[10px] mr-1.5 ${s.isMatriz ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-[#004b93]'}">${topoEscapeHtml(s.unit.id)}</span>
                  ${topoEscapeHtml(s.unit.name)}
                </td>
                <td class="py-2.5 px-3 text-center font-mono">${s.nodesCount} ativos / ${s.portsCount}p</td>
                <td class="py-2.5 px-3 text-center">${s.zabbix} • ${s.wazuh} • ${s.bitdef}</td>
                <td class="py-2.5 px-3 text-center">
                  ${s.health === "DOWN"
                    ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">✕ ${s.down} Queda(s)</span>`
                    : s.health === "DEGRADED"
                    ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">⚠ ${s.deg} Alerta(s)</span>`
                    : `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">✓ 100% Saudável</span>`}
                </td>
                <td class="py-2.5 px-3 text-right">
                  <button type="button" onclick="drillDownTopologyUnit('${topoEscapeHtml(s.unit.id)}')" class="px-2.5 py-1 rounded-lg bg-[#004b93] hover:bg-[#003d78] text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                    <i data-lucide="network" class="w-3 h-3"></i>
                    <span>Abrir Mapa</span>
                  </button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderNetworkTopologyWorkspace() {
  ensureTopologyInteractiveStyles();
  ensureTopologyTelemetryPolling();
  const targets = [
    document.getElementById("module-topology-workspace"),
    document.getElementById("secops-topology-workspace")
  ].filter(Boolean);
  if (targets.length === 0) return;

  if (NetworkTopologyState.viewMode === "tree" && typeof renderFullTopologyTreeViewMarkup === "function") {
    const treeHtml = renderFullTopologyTreeViewMarkup();
    targets.forEach(t => { t.innerHTML = treeHtml; });
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
    return;
  }

  if (NetworkTopologyState.viewMode === "global") {
    const globalHtml = renderGlobalTopologyDashboardMarkup();
    targets.forEach(t => { t.innerHTML = globalHtml; });
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
    return;
  }

  const units = getTopologyUnits();
  const { unit, map, parentNode, breadcrumb } = getActiveTopologyMap();
  const selectedNode = map.nodes.find(n => n.id === NetworkTopologyState.selectedNodeId) || null;
  const selectedLink = map.links.find(l => l.id === NetworkTopologyState.selectedLinkId) || null;
  const selectedGroup = (map.groups || []).find(g => g.id === NetworkTopologyState.selectedGroupId) || null;

  const alerts = collectTopologyHealthAlerts(map);
  const downCount = alerts.filter(a => a.severity === "DOWN").length;
  const degradedCount = alerts.filter(a => a.severity === "DEGRADED").length;
  const totalPorts = map.nodes.reduce((acc, n) => acc + (Array.isArray(n.interfaces) ? n.interfaces.length : 0), 0);

  const zabbixCount = map.nodes.filter(n => n.zabbix).length;
  const wazuhCount = map.nodes.filter(n => n.wazuh).length;
  const bitdefCount = map.nodes.filter(n => n.bitdefender).length;
  const grcMappedCount = map.nodes.filter(n => n.isoClause && n.lgpdClause).length;
  const grcPct = map.nodes.length > 0 ? Math.round((grcMappedCount / map.nodes.length) * 100) : 0;

  const healthBannerHtml = alerts.length > 0 ? `
    <div class="p-3 rounded-xl border ${downCount > 0 ? 'bg-rose-50 border-rose-300 text-rose-950' : 'bg-amber-50 border-amber-300 text-amber-950'} text-xs space-y-1.5">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="font-bold flex items-center gap-1.5">
          <i data-lucide="alert-triangle" class="w-4 h-4 ${downCount > 0 ? 'text-rose-600' : 'text-amber-600'}"></i>
          <span>Saúde &amp; Integridade de Interfaces (NOC Zabbix): ${downCount} queda(s) crítica(s) • ${degradedCount} alerta(s) de saturação/degradação</span>
        </span>
        <span class="px-2 py-0.5 rounded font-mono text-[10px] font-bold ${downCount > 0 ? 'bg-rose-200 text-rose-900' : 'bg-amber-200 text-amber-900'}">AÇÃO NOC REQUERIDA</span>
      </div>
      <ul class="list-disc pl-5 text-[11px] space-y-0.5">
        ${alerts.slice(0, 5).map(a => `<li><strong>${topoEscapeHtml(a.source)}:</strong> ${topoEscapeHtml(a.detail)}</li>`).join("")}
      </ul>
    </div>
  ` : `
    <div class="px-3.5 py-2 rounded-xl bg-emerald-50/90 border border-emerald-200 text-emerald-900 text-[11px] flex items-center justify-between gap-2 flex-wrap">
      <span class="font-semibold flex items-center gap-1.5">
        <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
        <span>Saúde &amp; Integridade (${topoEscapeHtml(unit.name)}): 100% dos links críticos e ${totalPorts} porta(s) em operação normal (sem quedas ou saturação de banda).</span>
      </span>
      <span class="font-mono text-[10px] font-bold text-emerald-700">ZABBIX NOC • OK</span>
    </div>
  `;

  const unitOptionsHtml = units.map(u => {
    const isMatriz = u.hierarchy === "principal" || u.isHeadquarters || u.id === "MATRIZ-001";
    const prefix = isMatriz ? "🏢 Matriz — " : "🏗️ Obra — ";
    return `<option value="${topoEscapeHtml(u.id)}" ${u.id === unit.id ? "selected" : ""}>${prefix}${topoEscapeHtml(u.name)} (${topoEscapeHtml(u.id)})</option>`;
  }).join("");

  const paletteHtml = `
    <button type="button" onclick="addTopologyGroup()" class="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-900 text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-2xs transition-all" title="Criar novo container de grupo / zona arrastável e redimensionável">
      <i data-lucide="square-dashed" class="w-3.5 h-3.5 text-indigo-600"></i>
      <span>+ Novo Grupo</span>
    </button>
  ` + Object.entries(TOPOLOGY_NODE_TYPES).map(([typeKey, def]) => `
    <button type="button" onclick="addTopologyNode('${typeKey}')" class="px-2 py-1 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer shadow-2xs transition-all hover:border-[#004b93]" title="Adicionar ${topoEscapeHtml(def.label)}">
      <i data-lucide="${def.icon}" class="w-3.5 h-3.5" style="color: ${def.border};"></i>
      <span>+ ${topoEscapeHtml(def.short)}</span>
    </button>
  `).join("");

  const linkTypeOptionsHtml = Object.entries(TOPOLOGY_LINK_TYPES).map(([k, v]) => `
    <option value="${k}" ${NetworkTopologyState.activeLinkType === k ? "selected" : ""}>${topoEscapeHtml(v.label)}</option>
  `).join("");

  const mediaOptionsHtml = TOPOLOGY_MEDIA_OPTIONS.map(m => `
    <option value="${topoEscapeHtml(m)}" ${NetworkTopologyState.activeMediaType === m ? "selected" : ""}>${topoEscapeHtml(m)}</option>
  `).join("");

  const groupsDomHtml = renderTopologyGroupsHtml(map);
  const svgLinksHtml = buildTopologySvgMarkup(map, true);
  const svgLabelsHtml = buildTopologyLabelsSvgMarkup(map, true);

  const nodesHtml = map.nodes.map(n => {
    const def = TOPOLOGY_NODE_TYPES[n.type] || TOPOLOGY_NODE_TYPES.endpoint;
    const isSelected = n.id === NetworkTopologyState.selectedNodeId;
    const isLinkSrc = n.id === NetworkTopologyState.linkSourceId;
    const liveT = getNodeLiveTelemetry(n);
    const hasDownPort = Array.isArray(n.interfaces) && n.interfaces.some(p => {
      const pt = getPortLiveTelemetry(n, p);
      return pt ? !pt.running : p.health === "DOWN";
    });
    const hasDegPort = Array.isArray(n.interfaces) && n.interfaces.some(p => p.health === "DEGRADED");
    const isLiveDown = Boolean(liveT && liveT.isDown);
    const statusDot = liveT
      ? liveT.ledClass
      : (n.status === "Offline" || hasDownPort)
      ? "bg-rose-600 animate-pulse"
      : (n.status === "Alerta" || hasDegPort)
      ? "bg-amber-500 animate-pulse"
      : "bg-emerald-500";
    const statusTitle = liveT
      ? `Telemetria ao vivo: ${liveT.status.toUpperCase()}${liveT.latency_ms !== null ? ` (${liveT.latency_ms}ms)` : ""}`
      : `Saúde: ${n.status || "Online"}`;
    const subCount = countSubTopologyNodes(n.subTopology);
    const roleLabel = getNodePrimaryRole(n);
    const feedsText = getNodeFeedsSummary(n);

    const portLedsHtml = Array.isArray(n.interfaces) && n.interfaces.length > 0 ? `
      <div class="flex items-center gap-1 mt-1 pt-1 border-t border-slate-300/60" title="${n.interfaces.length} interface(s) física(s)">
        <span class="text-[8px] font-mono font-bold text-slate-500">PORTAS:</span>
        ${n.interfaces.map(p => {
          const pt = getPortLiveTelemetry(n, p);
          const effHealth = pt ? pt.health : p.health;
          const ph = TOPOLOGY_PORT_HEALTH[effHealth] || TOPOLOGY_PORT_HEALTH.UP;
          const liveHint = pt ? ` [Telemetria: ${pt.running ? "RUNNING" : "NO LINK"}]` : "";
          return `<span class="w-2 h-2 rounded-xs ${ph.dot}" title="${topoEscapeHtml(p.port)} — ${topoEscapeHtml(p.role)} (${ph.label})${liveHint}"></span>`;
        }).join("")}
      </div>
    ` : "";

    return `
      <div
        id="topo-node-${n.id}"
        data-node-id="${n.id}"
        onmousedown="startTopologyDrag(event, '${n.id}')"
        onclick="handleTopologyNodeClick(event, '${n.id}')"
        ondblclick="openNodeSubTopology('${n.id}', event)"
        style="left:${n.x}px; top:${n.y}px; width:162px; z-index:${isSelected ? 20 : 15}; background:${def.bg}; border-color:${(isLiveDown || hasDownPort) ? '#e11d48' : isLinkSrc ? '#10b981' : isSelected ? '#004b93' : def.border};"
        class="absolute select-none rounded-xl border-2 p-2 shadow-sm cursor-grab active:cursor-grabbing transition-shadow ${isSelected ? 'ring-2 ring-[#004b93]/40 shadow-md' : ''} ${isLinkSrc ? 'ring-2 ring-emerald-400' : ''} ${isLiveDown ? 'ring-2 ring-rose-500/70' : ''}"
      >
        <div class="flex items-center justify-between gap-1 mb-0.5">
          <span class="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-tight" style="color:${def.text};">
            <i data-lucide="${def.icon}" class="w-3.5 h-3.5 shrink-0"></i>
            <span class="truncate">${topoEscapeHtml(def.short)}</span>
          </span>
          <div class="inline-flex items-center gap-1 shrink-0">
            ${liveT ? `<span class="px-1 py-0.2 rounded text-[7.5px] font-mono font-bold ${liveT.badgeClass}">${topoEscapeHtml(liveT.badgeText)}</span>` : ""}
            <span class="w-2.5 h-2.5 rounded-full ${statusDot} shrink-0" title="${topoEscapeHtml(statusTitle)}"></span>
          </div>
        </div>
        <div class="text-[11px] font-bold text-slate-900 truncate leading-tight" title="${topoEscapeHtml(n.name)}">${topoEscapeHtml(n.name)}</div>
        <div class="text-[9px] font-mono text-slate-600 truncate mt-0.5">${topoEscapeHtml(n.ip || "—")}</div>
        ${n.type === "ap" ? `<div class="text-[8px] font-bold text-amber-800 bg-amber-100/90 px-1.5 py-0.2 rounded mt-0.5 truncate">Modo Bridge Puro</div>` : ""}
        <div class="mt-1 px-1.5 py-0.5 rounded bg-white/85 border border-slate-300/70 text-[8px] leading-tight">
          <div class="font-bold text-slate-800 truncate" title="Função: ${topoEscapeHtml(roleLabel)}">${topoEscapeHtml(roleLabel)}</div>
          ${feedsText ? `<div class="text-slate-600 truncate" title="Alimenta: ${topoEscapeHtml(feedsText)}">→ ${topoEscapeHtml(feedsText)}</div>` : ""}
        </div>
        ${n.subTopology ? `
          <button
            type="button"
            onclick="openNodeSubTopology('${n.id}', event)"
            onmousedown="event.stopPropagation()"
            class="w-full mt-1 px-1.5 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[8.5px] font-bold flex items-center justify-center gap-1 cursor-pointer shadow-2xs"
            title="Abrir Sub-Topologia Interna de ${topoEscapeHtml(n.name)}"
          >
            <i data-lucide="layers" class="w-2.5 h-2.5"></i>
            <span>Sub-Topologia (${subCount})</span>
          </button>
        ` : ""}
        <div class="flex items-center gap-1 mt-1 flex-wrap">
          ${n.zabbix ? `<span class="px-1 rounded bg-rose-100 text-rose-800 text-[7.5px] font-bold">Zabbix</span>` : ""}
          ${n.wazuh ? `<span class="px-1 rounded bg-blue-100 text-blue-800 text-[7.5px] font-bold">Wazuh</span>` : ""}
          ${n.bitdefender ? `<span class="px-1 rounded bg-emerald-100 text-emerald-800 text-[7.5px] font-bold">Bitdefender</span>` : ""}
          ${n.isoClause ? `<span class="px-1 rounded bg-indigo-100 text-indigo-800 text-[7.5px] font-bold">ISO/LGPD</span>` : ""}
        </div>
        ${portLedsHtml}
      </div>
    `;
  }).join("");

  let inspectorHtml = "";
  if (selectedNode) {
    const def = TOPOLOGY_NODE_TYPES[selectedNode.type] || TOPOLOGY_NODE_TYPES.endpoint;
    const modeOptions = Array.isArray(def.modeOptions) ? [...def.modeOptions] : [selectedNode.operationMode || "Padrão"];
    if (selectedNode.operationMode && !modeOptions.includes(selectedNode.operationMode)) {
      modeOptions.unshift(selectedNode.operationMode);
    }
    const ifaces = Array.isArray(selectedNode.interfaces) ? selectedNode.interfaces : [];

    const portsPanelHtml = (def.supportsPorts || ifaces.length > 0) ? `
      <div class="pt-2 border-t border-slate-200 space-y-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
        <div class="flex items-center justify-between gap-1">
          <span class="text-[10px] font-bold text-slate-800 uppercase flex items-center gap-1">
            <i data-lucide="plug-zap" class="w-3.5 h-3.5 text-[#004b93]"></i>
            Portas &amp; Interfaces (${ifaces.length})
          </span>
          <button type="button" onclick="addTopologyInterface('${selectedNode.id}')" class="px-2 py-0.5 rounded bg-[#004b93] hover:bg-[#003d78] text-white text-[10px] font-bold cursor-pointer">+ Porta</button>
        </div>
        <div class="space-y-2">
          ${ifaces.length === 0 ? `<p class="text-[10.5px] text-slate-400">Clique em + Porta para atribuir interfaces físicas, tagging 802.1Q e saúde NOC.</p>` : ifaces.map(p => {
            const pt = getPortLiveTelemetry(selectedNode, p);
            const effHealth = pt ? pt.health : p.health;
            const ph = TOPOLOGY_PORT_HEALTH[effHealth] || TOPOLOGY_PORT_HEALTH.UP;
            return `
              <div class="p-2 bg-white rounded border ${pt && !pt.running ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'} space-y-1.5 text-[10.5px]">
                <div class="flex items-center justify-between gap-1">
                  <div class="flex items-center gap-1.5 flex-1">
                    <span class="w-2 h-2 rounded-full ${ph.dot} shrink-0"></span>
                    <input type="text" value="${topoEscapeHtml(p.port)}" oninput="updateTopologyInterface('${selectedNode.id}','${p.id}','port',this.value)" placeholder="ether1 / Porta 01" class="w-full font-mono font-bold text-slate-800 border border-slate-200 rounded px-1.5 py-0.5 text-[10.5px]" />
                  </div>
                  ${pt ? `<span class="px-1.5 py-0.5 rounded font-mono text-[8.5px] font-bold ${pt.running ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'} shrink-0">LIVE ${pt.running ? 'UP' : 'DOWN'}</span>` : ""}
                  <button type="button" onclick="removeTopologyInterface('${selectedNode.id}','${p.id}')" class="text-rose-600 hover:text-rose-800 px-1 cursor-pointer" title="Remover interface">✕</button>
                </div>
                <select onchange="updateTopologyInterface('${selectedNode.id}','${p.id}','role',this.value)" class="w-full bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-[10px]">
                  ${TOPOLOGY_PORT_ROLES.map(r => `<option value="${topoEscapeHtml(r)}" ${p.role === r ? "selected" : ""}>${topoEscapeHtml(r)}</option>`).join("")}
                </select>
                <div class="grid grid-cols-2 gap-1">
                  <input type="text" value="${topoEscapeHtml(p.vlanTag || '')}" oninput="updateTopologyInterface('${selectedNode.id}','${p.id}','vlanTag',this.value)" placeholder="Tag VLAN 802.1Q" class="border border-slate-200 rounded px-1.5 py-0.5 text-[10px]" />
                  <select onchange="updateTopologyInterface('${selectedNode.id}','${p.id}','poe',this.value)" class="bg-slate-50 border border-slate-200 rounded px-1 py-0.5 text-[10px]">
                    <option value="Sem PoE" ${p.poe === "Sem PoE" ? "selected" : ""}>Sem PoE</option>
                    <option value="PoE+ Ativo" ${p.poe === "PoE+ Ativo" ? "selected" : ""}>PoE+ Ativo</option>
                    <option value="PoE Passivo" ${p.poe === "PoE Passivo" ? "selected" : ""}>PoE Passivo</option>
                  </select>
                </div>
                <input type="text" value="${topoEscapeHtml(p.target || '')}" oninput="updateTopologyInterface('${selectedNode.id}','${p.id}','target',this.value)" placeholder="Destino (ex.: Dell R420 / NAS / AP Bridge)" class="w-full border border-slate-200 rounded px-1.5 py-0.5 text-[10px]" />
                <div class="grid grid-cols-2 gap-1">
                  <select onchange="updateTopologyInterface('${selectedNode.id}','${p.id}','health',this.value)" class="border rounded px-1 py-0.5 text-[10px] font-bold ${ph.badge}">
                    <option value="UP" ${p.health === "UP" ? "selected" : ""}>UP (Saudável)</option>
                    <option value="DEGRADED" ${p.health === "DEGRADED" ? "selected" : ""}>SATURAÇÃO / ALERTA</option>
                    <option value="DOWN" ${p.health === "DOWN" ? "selected" : ""}>DOWN (Queda)</option>
                    <option value="ADMIN_DOWN" ${p.health === "ADMIN_DOWN" ? "selected" : ""}>Desativada</option>
                  </select>
                  <input type="text" value="${topoEscapeHtml(p.utilization || '')}" oninput="updateTopologyInterface('${selectedNode.id}','${p.id}','utilization',this.value)" placeholder="Uso / Banda" class="border border-slate-200 rounded px-1.5 py-0.5 text-[10px] font-mono" />
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    ` : "";

    inspectorHtml = `
      <div class="space-y-2.5 text-xs">
        <div class="grid grid-cols-1 gap-2">
          <div>
            <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Nome / Hostname *</label>
            <input type="text" value="${topoEscapeHtml(selectedNode.name)}" oninput="updateTopologyNodeProp('${selectedNode.id}', 'name', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs" />
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Classificação Hardware</label>
              <input type="text" value="${topoEscapeHtml(selectedNode.hardwareClass || def.hardwareClass || '')}" oninput="updateTopologyNodeProp('${selectedNode.id}', 'hardwareClass', this.value)" class="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1 text-[10.5px] font-semibold" />
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Status NOC</label>
              <select onchange="updateTopologyNodeProp('${selectedNode.id}', 'status', this.value)" class="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-[11px] font-bold">
                <option value="Online" ${selectedNode.status === "Online" ? "selected" : ""}>Online (Saudável)</option>
                <option value="Alerta" ${selectedNode.status === "Alerta" ? "selected" : ""}>Alerta / Saturação</option>
                <option value="Offline" ${selectedNode.status === "Offline" ? "selected" : ""}>Offline / Queda</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Endereço IP</label>
              <input type="text" value="${topoEscapeHtml(selectedNode.ip)}" oninput="updateTopologyNodeProp('${selectedNode.id}', 'ip', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-[11px] font-mono" />
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">MAC Address</label>
              <input type="text" value="${topoEscapeHtml(selectedNode.mac || '')}" placeholder="D4:CA:6D:..." oninput="updateTopologyNodeProp('${selectedNode.id}', 'mac', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-[11px] font-mono" />
            </div>
          </div>
          <div>
            <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Modelo / Hardware</label>
            <input type="text" value="${topoEscapeHtml(selectedNode.model)}" oninput="updateTopologyNodeProp('${selectedNode.id}', 'model', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs" />
          </div>
          <div>
            <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Modo de Operação Esperado</label>
            <select onchange="updateTopologyNodeProp('${selectedNode.id}', 'operationMode', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-[11px]">
              ${modeOptions.map(m => `<option value="${topoEscapeHtml(m)}" ${selectedNode.operationMode === m ? "selected" : ""}>${topoEscapeHtml(m)}</option>`).join("")}
            </select>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">VLAN de Segmentação</label>
              <select onchange="updateTopologyNodeProp('${selectedNode.id}', 'vlan', this.value)" class="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-[11px]">
                ${["VLAN Corporativa", "VLAN Visitantes", "VLAN CFTV", "VLAN Catracas", "VLAN Corporativa + VLAN Visitantes", "Trunk 802.1Q (4 VLANs)", "Transporte Lan-to-Lan Infotec", "VPN WireGuard", "WAN / Internet"].map(v => `<option value="${v}" ${selectedNode.vlan === v ? "selected" : ""}>${v}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Portas PoE / Uplink</label>
              <input type="text" value="${topoEscapeHtml(selectedNode.poePort || '')}" placeholder="Ex: Porta 04 PoE+" oninput="updateTopologyNodeProp('${selectedNode.id}', 'poePort', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-[11px]" />
            </div>
          </div>
          <div>
            <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Observações Operacionais</label>
            <textarea rows="2" oninput="updateTopologyNodeProp('${selectedNode.id}', 'notes', this.value)" placeholder="Ex: Alimentando pontos de parede / RTDs / Observações técnicas..." class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-[11px] resize-none">${topoEscapeHtml(selectedNode.notes || '')}</textarea>
          </div>

          <!-- Função Operacional / Distribuição (Impacto & Downstream) -->
          <div class="pt-1.5 border-t border-slate-200 space-y-1.5 bg-cyan-50/70 p-2.5 rounded-lg border border-cyan-200">
            <span class="block text-[10px] font-bold text-cyan-950 uppercase flex items-center gap-1">
              <i data-lucide="git-branch" class="w-3.5 h-3.5 text-cyan-700"></i>
              Função Operacional / Distribuição
            </span>
            <div>
              <label class="block text-[10px] font-semibold text-cyan-900 mb-0.5">Função Principal</label>
              <select onchange="updateTopologyNodeProp('${selectedNode.id}', 'primaryRole', this.value)" class="w-full bg-white border border-cyan-200 rounded px-2 py-1 text-[11px] font-semibold">
                ${(() => {
                  const curRole = getNodePrimaryRole(selectedNode);
                  const opts = TOPOLOGY_PRIMARY_ROLES.includes(curRole) ? TOPOLOGY_PRIMARY_ROLES : [curRole, ...TOPOLOGY_PRIMARY_ROLES];
                  return opts.map(r => `<option value="${topoEscapeHtml(r)}" ${curRole === r ? "selected" : ""}>${topoEscapeHtml(r)}</option>`).join("");
                })()}
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-cyan-900 mb-0.5">Alimenta / Atende (Downstream / Setores)</label>
              <textarea rows="2" oninput="updateTopologyNodeProp('${selectedNode.id}', 'feedsDownstream', this.value)" placeholder="Ex.: APs Andar Superior → Setor Engenharia e Financeiro" class="w-full bg-white border border-cyan-200 rounded px-2 py-1 text-[11px] resize-none">${topoEscapeHtml(getNodeFeedsSummary(selectedNode))}</textarea>
            </div>
          </div>

          <!-- Sub-Topologia Aninhada (Topologia dentro de Topologia) -->
          <div class="pt-1.5 border-t border-slate-200 space-y-1.5 bg-violet-50/80 p-2.5 rounded-lg border border-violet-200">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10px] font-bold text-violet-950 uppercase flex items-center gap-1">
                <i data-lucide="layers" class="w-3.5 h-3.5 text-violet-700"></i>
                Sub-Topologia Interna
              </span>
              ${selectedNode.subTopology ? `<span class="px-1.5 py-0.5 rounded bg-violet-200 text-violet-900 font-mono text-[9.5px] font-bold">${countSubTopologyNodes(selectedNode.subTopology)} ativo(s)</span>` : ""}
            </div>
            ${selectedNode.subTopology ? `
              <p class="text-[10.5px] text-violet-900/90 leading-snug">Este equipamento possui uma topologia interna mapeada (APs, setores, VMs ou pontos alimentados).</p>
              <button type="button" onclick="openNodeSubTopology('${selectedNode.id}')" class="w-full px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs">
                <i data-lucide="layers" class="w-3.5 h-3.5"></i>
                <span>Abrir Sub-Topologia (${countSubTopologyNodes(selectedNode.subTopology)} ativos)</span>
              </button>
            ` : `
              <p class="text-[10.5px] text-violet-900/80 leading-snug">Crie um mapa interno exclusivo para detalhar o que este ativo distribui ou hospeda (ex.: APs e setores do andar).</p>
              <button type="button" onclick="createAndOpenNodeSubTopology('${selectedNode.id}')" class="w-full px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs">
                <i data-lucide="plus-circle" class="w-3.5 h-3.5"></i>
                <span>+ Criar Sub-Topologia Interna</span>
              </button>
            `}
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Número de Série</label>
              <input type="text" value="${topoEscapeHtml(selectedNode.serialNumber || '')}" placeholder="S/N" oninput="updateTopologyNodeProp('${selectedNode.id}', 'serialNumber', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-[11px] font-mono" />
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Validade Licenciamento</label>
              <input type="text" value="${topoEscapeHtml(selectedNode.licenseExpiry || '')}" placeholder="2027-12-31" oninput="updateTopologyNodeProp('${selectedNode.id}', 'licenseExpiry', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-[11px]" />
            </div>
          </div>
          <div>
            <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Responsável Técnico</label>
            <input type="text" value="${topoEscapeHtml(selectedNode.techOwner || '')}" placeholder="Manoel Martins" oninput="updateTopologyNodeProp('${selectedNode.id}', 'techOwner', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-[11px]" />
          </div>
          ${portsPanelHtml}
          <div class="pt-1.5 border-t border-slate-200 space-y-1">
            <span class="block text-[10px] font-bold text-slate-700 uppercase">Pilha SecOps &amp; NOC</span>
            <label class="flex items-center gap-1.5 cursor-pointer text-[11px]"><input type="checkbox" ${selectedNode.zabbix ? "checked" : ""} onchange="updateTopologyNodeProp('${selectedNode.id}', 'zabbix', this.checked)" /><span><strong>Zabbix NOC</strong> (Disponibilidade &amp; Tráfego)</span></label>
            <label class="flex items-center gap-1.5 cursor-pointer text-[11px]"><input type="checkbox" ${selectedNode.wazuh ? "checked" : ""} onchange="updateTopologyNodeProp('${selectedNode.id}', 'wazuh', this.checked)" /><span><strong>Wazuh SIEM</strong> (Logs &amp; Detecção)</span></label>
            <label class="flex items-center gap-1.5 cursor-pointer text-[11px]"><input type="checkbox" ${selectedNode.bitdefender ? "checked" : ""} onchange="updateTopologyNodeProp('${selectedNode.id}', 'bitdefender', this.checked)" /><span><strong>Bitdefender GravityZone</strong> (EDR/XDR)</span></label>
          </div>
          <div class="pt-1.5 border-t border-slate-200 space-y-1.5 bg-indigo-50/60 p-2 rounded-lg border border-indigo-100">
            <span class="block text-[10px] font-bold text-indigo-900 uppercase">GRC — Auditoria ISO 27001 &amp; LGPD</span>
            <div>
              <label class="block text-[10px] font-semibold text-indigo-800 mb-0.5">Cláusula ISO/IEC 27001:2022</label>
              <input type="text" value="${topoEscapeHtml(selectedNode.isoClause || '')}" oninput="updateTopologyNodeProp('${selectedNode.id}', 'isoClause', this.value)" class="w-full bg-white border border-indigo-200 rounded px-2 py-1 text-[11px]" />
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-indigo-800 mb-0.5">Cláusula LGPD (Lei 13.709/18)</label>
              <input type="text" value="${topoEscapeHtml(selectedNode.lgpdClause || '')}" oninput="updateTopologyNodeProp('${selectedNode.id}', 'lgpdClause', this.value)" class="w-full bg-white border border-indigo-200 rounded px-2 py-1 text-[11px]" />
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-indigo-800 mb-0.5">Evidência Probatória Vinculada</label>
              <input type="text" value="${topoEscapeHtml(selectedNode.evidenceRef || '')}" placeholder="Ex: MOD-SEC-01 / EVID-004" oninput="updateTopologyNodeProp('${selectedNode.id}', 'evidenceRef', this.value)" class="w-full bg-white border border-indigo-200 rounded px-2 py-1 text-[11px] font-mono" />
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (selectedLink) {
    const srcNode = map.nodes.find(n => n.id === selectedLink.from);
    const dstNode = map.nodes.find(n => n.id === selectedLink.to);
    inspectorHtml = `
      <div class="space-y-2.5 text-xs">
        <div class="p-2 rounded bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-800">
          ${topoEscapeHtml(srcNode?.name || "?")} ↔ ${topoEscapeHtml(dstNode?.name || "?")}
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          <div>
            <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Saúde do Link (NOC)</label>
            <select onchange="updateTopologyLinkProp('${selectedLink.id}', 'health', this.value)" class="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-[11px] font-bold">
              <option value="UP" ${(selectedLink.health || "UP") === "UP" ? "selected" : ""}>UP (Saudável)</option>
              <option value="DEGRADED" ${selectedLink.health === "DEGRADED" ? "selected" : ""}>SATURAÇÃO / ALERTA</option>
              <option value="DOWN" ${selectedLink.health === "DOWN" ? "selected" : ""}>DOWN (Queda)</option>
            </select>
          </div>
          <div>
            <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Uso de Banda</label>
            <input type="text" value="${topoEscapeHtml(selectedLink.utilization || '')}" placeholder="Ex: 35% • 350 Mbps" oninput="updateTopologyLinkProp('${selectedLink.id}', 'utilization', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-[11px] font-mono" />
          </div>
        </div>
        <div>
          <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Segmento / VLAN do Enlace</label>
          <select onchange="updateTopologyLinkProp('${selectedLink.id}', 'type', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs">
            ${Object.entries(TOPOLOGY_LINK_TYPES).map(([k, v]) => `<option value="${k}" ${selectedLink.type === k ? "selected" : ""}>${topoEscapeHtml(v.label)}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Meio Físico / Cabeamento</label>
          <select onchange="updateTopologyLinkProp('${selectedLink.id}', 'media', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs">
            ${TOPOLOGY_MEDIA_OPTIONS.map(m => `<option value="${topoEscapeHtml(m)}" ${selectedLink.media === m ? "selected" : ""}>${topoEscapeHtml(m)}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Portas Conectadas (Origem → Destino)</label>
          <input type="text" value="${topoEscapeHtml(selectedLink.ports || '')}" placeholder="Ex: Porta 04 PoE+ → eth0 AP" oninput="updateTopologyLinkProp('${selectedLink.id}', 'ports', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono" />
        </div>
        <div class="pt-1.5 border-t border-slate-200 space-y-1.5 bg-indigo-50/60 p-2 rounded-lg border border-indigo-100">
          <span class="block text-[10px] font-bold text-indigo-900 uppercase">GRC da Conexão</span>
          <div>
            <label class="block text-[10px] font-semibold text-indigo-800 mb-0.5">Cláusula ISO 27001 / LGPD</label>
            <input type="text" value="${topoEscapeHtml(selectedLink.isoClause || 'ISO 27001 A.8.20 / A.8.22')}" oninput="updateTopologyLinkProp('${selectedLink.id}', 'isoClause', this.value)" class="w-full bg-white border border-indigo-200 rounded px-2 py-1 text-[11px]" />
          </div>
          <div>
            <label class="block text-[10px] font-semibold text-indigo-800 mb-0.5">Evidência Probatória</label>
            <input type="text" value="${topoEscapeHtml(selectedLink.evidenceRef || '')}" placeholder="Ex: Certificação CAT6 / MOD-SEC-01" oninput="updateTopologyLinkProp('${selectedLink.id}', 'evidenceRef', this.value)" class="w-full bg-white border border-indigo-200 rounded px-2 py-1 text-[11px] font-mono" />
          </div>
        </div>
      </div>
    `;
  } else if (selectedGroup) {
    const curStroke = selectedGroup.stroke || "#6366f1";
    const isMovingWithNodes = selectedGroup.dragWithNodes === true;
    inspectorHtml = `
      <div class="space-y-3 text-xs">
        <div class="p-2.5 rounded-lg bg-indigo-50/70 border border-indigo-200 text-[11px] text-indigo-950">
          <strong>Container de Grupo / Zona Interativa</strong><br/>
          Por padrão, arrastar o cabeçalho move <strong>somente a moldura</strong>. Segure <strong>Shift</strong> ou ative a opção abaixo se quiser levar os cards juntos.
        </div>
        <div>
          <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Título do Grupo / Zona *</label>
          <input id="topo-group-label-input" type="text" value="${topoEscapeHtml(selectedGroup.label || '')}" oninput="updateTopologyGroupProp('${selectedGroup.id}', 'label', this.value)" placeholder="Ex.: Rack Principal / Andar Superior / Zona CFTV" class="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-xs font-bold" />
        </div>
        <div>
          <label class="block text-[10px] font-semibold text-slate-600 mb-1">Cor da Borda &amp; Fundo</label>
          <div class="grid grid-cols-2 gap-1.5">
            ${Object.entries(TOPOLOGY_GROUP_COLORS).map(([k, c]) => `
              <button
                type="button"
                onclick="setTopologyGroupColor('${selectedGroup.id}', '${k}')"
                class="px-2 py-1.5 rounded-lg border text-[10.5px] font-bold flex items-center gap-1.5 cursor-pointer ${curStroke === c.stroke ? 'ring-2 ring-cyan-400 bg-slate-100 border-slate-400' : 'bg-white border-slate-200 hover:bg-slate-50'}"
              >
                <span class="w-3 h-3 rounded-full shrink-0" style="background:${c.stroke};"></span>
                <span class="truncate">${topoEscapeHtml(c.label)}</span>
              </button>
            `).join("")}
          </div>
        </div>
        <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
          <label class="flex items-start gap-2 cursor-pointer text-[11px] font-semibold text-slate-800">
            <input type="checkbox" class="mt-0.5" ${isMovingWithNodes ? "checked" : ""} onchange="updateTopologyGroupProp('${selectedGroup.id}', 'dragWithNodes', this.checked)" />
            <span>Arrastar cards internos junto com a moldura <span class="block text-[10px] font-normal text-slate-500">(Desmarcado = move apenas o quadrado)</span></span>
          </label>
          <div class="grid grid-cols-2 gap-2 text-[10.5px] text-slate-600">
            <div>
              <label class="block text-[10px] font-semibold mb-0.5">Largura (px)</label>
              <input type="number" min="180" max="4000" step="10" value="${Math.round(selectedGroup.w || 380)}" oninput="updateTopologyGroupProp('${selectedGroup.id}', 'w', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-[10px] font-semibold mb-0.5">Altura (px)</label>
              <input type="number" min="120" max="4000" step="10" value="${Math.round(selectedGroup.h || 260)}" oninput="updateTopologyGroupProp('${selectedGroup.id}', 'h', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono" />
            </div>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          <button type="button" onclick="addTopologyGroup()" class="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
            <i data-lucide="plus-square" class="w-3.5 h-3.5"></i>
            <span>Novo Grupo</span>
          </button>
          <button type="button" onclick="duplicateTopologyGroup('${selectedGroup.id}')" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
            <i data-lucide="copy" class="w-3.5 h-3.5"></i>
            <span>Duplicar</span>
          </button>
        </div>
        <div class="pt-2 border-t border-slate-200 space-y-1.5">
          <button type="button" onclick="deleteTopologyGroup('${selectedGroup.id}', false)" class="w-full px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
            <i data-lucide="square-x" class="w-3.5 h-3.5"></i>
            <span>Excluir Apenas a Moldura (Manter Cards)</span>
          </button>
          <button type="button" onclick="if(confirm('Deseja excluir este grupo E todos os ativos dentro dele?')) deleteTopologyGroup('${selectedGroup.id}', true)" class="w-full px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            <span>Excluir Grupo + Cards Internos</span>
          </button>
        </div>
      </div>
    `;
  } else {
    inspectorHtml = `
      <div class="text-center py-8 px-3 text-slate-500 text-xs space-y-2.5">
        <i data-lucide="mouse-pointer-click" class="w-8 h-8 mx-auto text-slate-300"></i>
        <p class="font-bold text-slate-700">Inspetor de Interfaces, Grupos &amp; GRC</p>
        <p class="text-[11px] leading-relaxed">Clique em um <strong>MikroTik, Switch, Servidor ou AP</strong> para editar função operacional, sub-topologia interna, portas físicas e cláusulas ISO 27001/LGPD.</p>
        <p class="text-[11px] leading-relaxed">Clique no título de qualquer <strong>Grupo</strong> para renomear, colorir, redimensionar ou excluir. Clique em um <strong>cabo</strong> para editar enlace e saúde NOC.</p>
      </div>
    `;
  }

  const isLabelsHoverMode = NetworkTopologyState.labelVisibility === "hover";
  const labelToggleBtnHtml = `
    <button
      type="button"
      onclick="toggleTopologyLabelMode()"
      class="px-2.5 py-1 rounded-lg ${isLabelsHoverMode ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50 hover:bg-amber-500/30' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'} text-[10.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
      title="Alternar visibilidade dos rótulos dos cabos"
    >
      <i data-lucide="${isLabelsHoverMode ? 'eye-off' : 'tag'}" class="w-3.5 h-3.5 ${isLabelsHoverMode ? 'text-amber-300' : 'text-cyan-300'}"></i>
      <span>${isLabelsHoverMode ? 'Rótulos: Apenas no Hover' : 'Rótulos: Sempre Visíveis'}</span>
    </button>
  `;

  const breadcrumbNormalHtml = breadcrumb.map((c, idx) => {
    const isLast = idx === breadcrumb.length - 1;
    const onclickAttr = c.type === "global"
      ? "openGlobalTopologyView()"
      : c.type === "unit"
      ? "navigateTopologyBreadcrumb(0)"
      : `navigateTopologyBreadcrumb(${c.depth})`;
    const sep = idx > 0 ? `<span class="text-slate-400 text-xs font-bold">›</span>` : "";
    if (idx === 0) {
      return `<button type="button" onclick="${onclickAttr}" class="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"><i data-lucide="globe-2" class="w-3.5 h-3.5 text-cyan-300"></i><span>${topoEscapeHtml(c.label)}</span></button>`;
    }
    return `${sep}<button type="button" onclick="${onclickAttr}" class="px-2 py-0.5 rounded ${isLast ? 'bg-blue-50 text-[#004b93] border border-blue-200 font-bold' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-semibold'} text-[11px] cursor-pointer">${topoEscapeHtml(c.label)}</button>`;
  }).join(" ");

  const breadcrumbFsHtml = breadcrumb.map((c, idx) => {
    const isLast = idx === breadcrumb.length - 1;
    const onclickAttr = c.type === "global"
      ? "openGlobalTopologyView()"
      : c.type === "unit"
      ? "navigateTopologyBreadcrumb(0)"
      : `navigateTopologyBreadcrumb(${c.depth})`;
    const sep = idx > 0 ? `<span class="text-slate-500 text-xs font-bold">›</span>` : "";
    return `${sep}<button type="button" onclick="${onclickAttr}" class="px-2 py-1 rounded-lg ${isLast ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 font-bold' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold'} text-[11px] inline-flex items-center gap-1 cursor-pointer">${idx === 0 ? '<i data-lucide="globe-2" class="w-3 h-3 text-cyan-300"></i>' : ''}<span>${topoEscapeHtml(c.label)}</span></button>`;
  }).join(" ");

  const inspectorTitleText = selectedNode
    ? `Editar Ativo: ${topoEscapeHtml(selectedNode.name)}`
    : selectedLink
    ? "Editar Conexão / Cabo"
    : selectedGroup
    ? `Editar Grupo: ${topoEscapeHtml(selectedGroup.label || "Grupo")}`
    : "Inspetor de Topologia";
  const inspectorTitleIcon = selectedLink ? "cable" : selectedGroup ? "square-dashed" : "cpu";

  const inspectorFooterHtml = `
    <div class="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0" style="flex-shrink:0;">
      <div>
        ${selectedNode ? `
          <button type="button" onclick="deleteTopologyNode('${selectedNode.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            <span>Excluir</span>
          </button>
        ` : selectedLink ? `
          <button type="button" onclick="removeTopologyLink('${selectedLink.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            <span>Remover Cabo</span>
          </button>
        ` : selectedGroup ? `
          <button type="button" onclick="deleteTopologyGroup('${selectedGroup.id}', false)" class="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
            <i data-lucide="square-x" class="w-3.5 h-3.5"></i>
            <span>Excluir Moldura</span>
          </button>
        ` : `<span class="text-[10.5px] text-slate-400">Selecione ativo, grupo ou cabo</span>`}
      </div>
      <div class="flex items-center gap-1.5">
        ${(selectedNode || selectedLink || selectedGroup) ? `
          <button type="button" onclick="saveTopologyInspector()" class="px-3 py-1.5 rounded-lg bg-[#004b93] hover:bg-[#003d78] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shadow-2xs">
            <i data-lucide="check" class="w-3.5 h-3.5"></i>
            <span>Salvar</span>
          </button>
        ` : ""}
        ${NetworkTopologyState.isFullscreen ? `
          <button type="button" onclick="closeTopologyInspector()" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-bold cursor-pointer">
            Fechar
          </button>
        ` : ""}
      </div>
    </div>
  `;

  const stageTransform = `transform: translate(${NetworkTopologyState.panX}px, ${NetworkTopologyState.panY}px) scale(${NetworkTopologyState.zoom}); transform-origin: 0 0;`;
  const unitCanvasBody = `
    <div
      id="topo-canvas-viewport"
      onwheel="handleTopologyWheel(event)"
      onmousedown="startTopologyPan(event)"
      class="relative ${NetworkTopologyState.isFullscreen ? 'flex-1 h-full' : 'h-[640px]'} w-full overflow-hidden bg-slate-950/95 cursor-grab select-none"
      style="background-image: radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px); background-size: 20px 20px; background-position: ${NetworkTopologyState.panX}px ${NetworkTopologyState.panY}px;"
    >
      <div id="topo-canvas-stage" class="relative ${isLabelsHoverMode ? 'topo-labels-hover' : ''}" style="width:4000px; height:3000px; overflow:visible; ${stageTransform}">
        <!-- Camada 0 (z-index: 3): Containers de Grupo Editáveis (Mover / Redimensionar) -->
        ${groupsDomHtml}
        <!-- Camada 1 (z-index: 5): Curvas/Linhas dos cabos -->
        <svg id="topo-svg-layer" width="4000" height="3000" class="absolute inset-0 pointer-events-auto" style="overflow:visible; z-index:5;" xmlns="http://www.w3.org/2000/svg">
          ${svgLinksHtml}
        </svg>
        <!-- Camada 2 (z-index: 15..20): Cards dos dispositivos -->
        ${nodesHtml}
        <!-- Camada 3 (z-index: 30): Pílulas de rótulos dos cabos (sempre acima de fios e cards) -->
        <svg id="topo-labels-layer" width="4000" height="3000" class="absolute inset-0" style="overflow:visible; z-index:30; pointer-events:none;" xmlns="http://www.w3.org/2000/svg">
          ${svgLabelsHtml}
        </svg>
      </div>
      ${renderTopologyZoomControlsHtml()}
    </div>
  `;

  let markup = "";
  if (NetworkTopologyState.isFullscreen) {
    const showDrawer = NetworkTopologyState.inspectorOpen || Boolean(selectedNode) || Boolean(selectedLink) || Boolean(selectedGroup);
    markup = `
      <div data-topo-fs-shell="true" style="position:fixed; inset:0; z-index:9000; width:100vw; height:100vh;" class="bg-slate-950 flex flex-col overflow-hidden">
        <!-- Cabeçalho Fixo da Tela Cheia (Breadcrumb Completo + Árvore + Rótulos + Exportar + Sair) -->
        <div class="px-3.5 py-2 bg-slate-900 border-b border-slate-800 text-slate-100 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${breadcrumbFsHtml}
            <select id="topo-unit-selector-fs" onchange="selectTopologyUnit(this.value)" class="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-100 focus:outline-none focus:border-cyan-400">
              ${unitOptionsHtml}
            </select>
            ${renderTopologyTelemetryHeaderControlsHtml(true)}
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button type="button" onclick="openFullTopologyTreeView()" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer" title="Abrir Árvore Completa da Rede">
              <i data-lucide="git-fork" class="w-3.5 h-3.5"></i>
              <span>Árvore Completa</span>
            </button>
            ${labelToggleBtnHtml}
            <button type="button" onclick="toggleTopologyToolbar()" class="px-2.5 py-1 rounded-lg ${NetworkTopologyState.toolbarCollapsed ? 'bg-cyan-600 hover:bg-cyan-500 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'} text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer" title="${NetworkTopologyState.toolbarCollapsed ? 'Expandir Barra de Ferramentas' : 'Recolher Barra de Ferramentas (Modo Apresentação)'}">
              <i data-lucide="${NetworkTopologyState.toolbarCollapsed ? 'chevron-down' : 'chevron-up'}" class="w-3.5 h-3.5"></i>
              <span>${NetworkTopologyState.toolbarCollapsed ? 'Mostrar Ferramentas' : 'Ocultar'}</span>
            </button>
            <button type="button" onclick="${showDrawer ? 'closeTopologyInspector()' : 'openTopologyInspector()'}" class="px-2.5 py-1 rounded-lg ${showDrawer ? 'bg-indigo-600 hover:bg-indigo-500 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'} text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer" title="Abrir / Fechar Painel Lateral de Edição">
              <i data-lucide="sliders-horizontal" class="w-3.5 h-3.5"></i>
              <span>Inspetor</span>
            </button>
            ${renderTopologyExportDropdownHtml(true)}
            <button type="button" onclick="toggleTopologyFullscreen(false)" class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs" title="Sair da Tela Cheia (ESC)">
              <i data-lucide="minimize-2" class="w-3.5 h-3.5"></i>
              <span>Sair (ESC)</span>
            </button>
          </div>
        </div>

        <!-- Barra Completa de Ativos, Grupos & Cabeamento dentro da Tela Cheia (Recolhível) -->
        ${!NetworkTopologyState.toolbarCollapsed ? `
          <div class="px-3.5 py-2 bg-slate-900/95 border-b border-slate-800 flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-2 shrink-0">
            <div class="flex items-center gap-1 flex-wrap">
              <span class="text-[10px] font-bold text-slate-400 uppercase mr-1">Adicionar:</span>
              ${paletteHtml}
            </div>
            <div class="flex items-center gap-1.5 flex-wrap shrink-0">
              <select onchange="setTopologyLinkType(this.value)" class="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-100" title="VLAN / Tipo do Enlace">
                ${linkTypeOptionsHtml}
              </select>
              <select onchange="setTopologyMediaType(this.value)" class="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-100" title="Cabeamento / Meio Físico">
                ${mediaOptionsHtml}
              </select>
              <button type="button" onclick="toggleTopologyLinkMode()" class="px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${NetworkTopologyState.linkMode ? 'bg-emerald-600 text-white shadow-xs' : 'bg-slate-800 text-slate-100 border border-slate-700 hover:bg-slate-700'}">
                <i data-lucide="cable" class="w-3.5 h-3.5"></i>
                <span>${NetworkTopologyState.linkMode ? 'Conectando (Clique em 2 ativos)' : 'Conectar Cabo'}</span>
              </button>
            </div>
          </div>
        ` : ""}

        <!-- Canvas Fullscreen Interativo -->
        ${unitCanvasBody}

        <!-- Drawer Flutuante de Edição em Altura Total 100vh (Flexbox: Header Fixo + Corpo Rolável 100% + Rodapé Fixo) -->
        ${showDrawer ? `
          <div
            data-topo-fs-drawer="true"
            style="position:fixed; top:0; right:0; height:100vh; width:392px; max-width:calc(100vw - 16px); z-index:9550; display:flex; flex-direction:column;"
            class="bg-white border-l border-slate-300 shadow-2xl overflow-hidden"
            onmousedown="event.stopPropagation()"
            onclick="event.stopPropagation()"
          >
            <div class="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0" style="flex-shrink:0;">
              <span class="text-xs font-bold flex items-center gap-1.5 truncate">
                <i data-lucide="${inspectorTitleIcon}" class="w-4 h-4 text-cyan-300 shrink-0"></i>
                <span class="truncate">${inspectorTitleText}</span>
              </span>
              <button type="button" onclick="closeTopologyInspector()" class="w-7 h-7 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white flex items-center justify-center text-xs font-bold cursor-pointer shrink-0" title="Fechar Painel de Edição">✕</button>
            </div>
            <div style="flex:1; min-height:0; overflow-y:auto; padding:14px 14px 24px 14px;">
              ${inspectorHtml}
            </div>
            ${inspectorFooterHtml}
          </div>
        ` : ""}
        ${renderTopologyRogueModalHtml()}
      </div>
    `;
  } else {
    markup = `
      ${renderTopologyRogueModalHtml()}
      <div class="card-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
        <!-- Breadcrumb Drill-Down / Sub-Topologias + Ações -->
        <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-1.5 flex-wrap mb-1">
              ${breadcrumbNormalHtml}
              ${renderTopologyTelemetryHeaderControlsHtml(false)}
            </div>
            <p class="text-[11px] text-slate-500">${parentNode ? `Sub-Topologia interna de <strong>${topoEscapeHtml(parentNode.name)}</strong> — clique em qualquer nível do caminho acima para voltar.` : 'Topologia local detalhada (Packet Tracer) com Grupos Editáveis, Sub-Topologias aninhadas, Função/Downstream e Exportação PNG/PDF A4.'}</p>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <select id="topo-unit-selector" onchange="selectTopologyUnit(this.value)" class="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#004b93]">
              ${unitOptionsHtml}
            </select>
            <button type="button" onclick="openFullTopologyTreeView()" class="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <i data-lucide="git-fork" class="w-3.5 h-3.5 text-indigo-600"></i>
              <span>Árvore Completa</span>
            </button>
            ${!parentNode ? `
              <button type="button" onclick="resetTopologyToStandard()" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <i data-lucide="sparkles" class="w-3.5 h-3.5 text-[#004b93]"></i>
                <span>Padrão AC</span>
              </button>
            ` : ""}
            ${renderTopologyExportDropdownHtml(false)}
          </div>
        </div>

        ${healthBannerHtml}

        <!-- KPIs SecOps, NOC, Portas & GRC -->
        <div class="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px]">
          <div class="p-2 rounded-lg bg-slate-50 border border-slate-200/80"><span class="text-slate-500 block">Ativos / Portas</span><strong class="text-slate-900 text-sm">${map.nodes.length} / ${totalPorts}p</strong></div>
          <div class="p-2 rounded-lg bg-slate-50 border border-slate-200/80"><span class="text-slate-500 block">Cabos / Grupos</span><strong class="text-slate-900 text-sm">${map.links.length} / ${(map.groups || []).length}g</strong></div>
          <div class="p-2 rounded-lg bg-rose-50/70 border border-rose-200/80"><span class="text-rose-700 block">Zabbix NOC</span><strong class="text-rose-900 text-sm">${zabbixCount} ativo(s)</strong></div>
          <div class="p-2 rounded-lg bg-blue-50/70 border border-blue-200/80"><span class="text-blue-700 block">Wazuh SIEM</span><strong class="text-blue-900 text-sm">${wazuhCount} ativo(s)</strong></div>
          <div class="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200/80"><span class="text-emerald-700 block">Bitdefender XDR</span><strong class="text-emerald-900 text-sm">${bitdefCount} ativo(s)</strong></div>
          <div class="p-2 rounded-lg bg-indigo-50/70 border border-indigo-200/80"><span class="text-indigo-700 block">ISO 27001 / LGPD</span><strong class="text-indigo-900 text-sm">${grcPct}% mapeado</strong></div>
        </div>

        <!-- Paleta de Hardware + Grupos + Modo Cabeamento -->
        <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
          <div class="flex items-center gap-1 flex-wrap">
            <span class="text-[10px] font-bold text-slate-500 uppercase mr-1">Adicionar:</span>
            ${paletteHtml}
          </div>
          <div class="flex items-center gap-1.5 flex-wrap shrink-0">
            <select onchange="setTopologyLinkType(this.value)" class="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-slate-800" title="VLAN / Tipo do Enlace">
              ${linkTypeOptionsHtml}
            </select>
            <select onchange="setTopologyMediaType(this.value)" class="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-slate-800" title="Cabeamento / Meio Físico">
              ${mediaOptionsHtml}
            </select>
            <button type="button" onclick="toggleTopologyLinkMode()" class="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${NetworkTopologyState.linkMode ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'}">
              <i data-lucide="cable" class="w-3.5 h-3.5"></i>
              <span>${NetworkTopologyState.linkMode ? 'Conectando (Clique em 2 ativos)' : 'Conectar Cabo'}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Canvas Packet Tracer + Inspetor Lateral (Flexbox completo sem corte de scroll) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div class="lg:col-span-8 xl:col-span-9 card-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs flex flex-col">
          <div class="px-3.5 py-2 bg-slate-900 text-slate-200 text-[11px] flex items-center justify-between flex-wrap gap-2 shrink-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-mono font-bold">${parentNode ? `SUB-TOPOLOGIA: ${topoEscapeHtml(parentNode.name)}` : `TOPOLOGIA LOCAL: ${topoEscapeHtml(unit.name)} (${topoEscapeHtml(unit.id)})`}</span>
              <button type="button" onclick="toggleTopologyFullscreen(true)" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-[#004b93] text-slate-100 border border-slate-700 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors" title="Abrir em Tela Cheia Interativa">
                <i data-lucide="maximize-2" class="w-3.5 h-3.5 text-cyan-300"></i>
                <span>Tela Cheia</span>
              </button>
              ${labelToggleBtnHtml}
            </div>
            <span class="text-slate-400">Duplo-clique no ativo abre Sub-Topologia • Arraste Grupos pelo cabeçalho</span>
          </div>
          ${unitCanvasBody}
        </div>

        <div class="lg:col-span-4 xl:col-span-3 card-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden h-[686px]" style="display:flex; flex-direction:column;">
          <div class="px-3.5 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0" style="flex-shrink:0;">
            <span class="text-xs font-bold flex items-center gap-1.5 truncate">
              <i data-lucide="${inspectorTitleIcon}" class="w-3.5 h-3.5 text-cyan-300 shrink-0"></i>
              <span class="truncate">${inspectorTitleText}</span>
            </span>
          </div>
          <div style="flex:1; min-height:0; overflow-y:auto; padding:14px 14px 24px 14px;">
            ${inspectorHtml}
          </div>
          ${inspectorFooterHtml}
        </div>
      </div>
    `;
  }

  targets.forEach(t => { t.innerHTML = markup; });
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
}

function openGlobalTopologyView() {
  NetworkTopologyState.viewMode = "global";
  NetworkTopologyState.subPath = [];
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.selectedGroupId = null;
  NetworkTopologyState.inspectorOpen = false;
  NetworkTopologyState.exportMenuOpen = false;
  NetworkTopologyState.linkMode = false;
  NetworkTopologyState.linkSourceId = null;
  NetworkTopologyState.zoom = 1;
  NetworkTopologyState.panX = 0;
  NetworkTopologyState.panY = 0;
  renderNetworkTopologyWorkspace();
  if (NetworkTopologyState.isFullscreen) {
    requestAnimationFrame(() => fitTopologyToScreen());
  }
}

function drillDownTopologyUnit(unitId) {
  NetworkTopologyState.viewMode = "unit";
  NetworkTopologyState.activeUnitId = unitId;
  NetworkTopologyState.subPath = [];
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.selectedGroupId = null;
  NetworkTopologyState.inspectorOpen = false;
  NetworkTopologyState.exportMenuOpen = false;
  NetworkTopologyState.linkMode = false;
  NetworkTopologyState.linkSourceId = null;
  NetworkTopologyState.zoom = 1;
  NetworkTopologyState.panX = 0;
  NetworkTopologyState.panY = 0;
  renderNetworkTopologyWorkspace();
  if (NetworkTopologyState.isFullscreen) {
    requestAnimationFrame(() => fitTopologyToScreen());
  }
}

function selectTopologyUnit(unitId) {
  drillDownTopologyUnit(unitId);
}

function addTopologyNode(typeKey) {
  const def = TOPOLOGY_NODE_TYPES[typeKey] || TOPOLOGY_NODE_TYPES.endpoint;
  const { map } = getActiveTopologyMap();
  const id = `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const offset = (map.nodes.length % 5) * 28;
  let spawnX = 80 + offset;
  let spawnY = 80 + offset;
  const vp = getActiveTopologyViewport();
  if (vp && vp.clientWidth > 0 && vp.clientHeight > 0) {
    const z = NetworkTopologyState.zoom || 1;
    spawnX = Math.round((vp.clientWidth / 2 - NetworkTopologyState.panX) / z - 77 + (offset - 56));
    spawnY = Math.round((vp.clientHeight / 2 - NetworkTopologyState.panY) / z - 45 + (offset - 56));
  }
  const newNode = {
    id,
    type: typeKey,
    name: `${def.short} ${map.nodes.length + 1}`,
    ip: def.defaultIp,
    mac: "00:00:00:00:00:00",
    model: def.defaultModel,
    hardwareClass: def.hardwareClass || "Ativo de Rede",
    operationMode: def.defaultMode,
    primaryRole: getDefaultPrimaryRoleForType(typeKey),
    feedsDownstream: "",
    notes: "",
    vlan: def.defaultVlan,
    poePort: ["ap", "cftv", "catraca"].includes(typeKey) ? "Porta PoE+" : "",
    serialNumber: "",
    licenseExpiry: "2027-12-31",
    techOwner: "Manoel Martins",
    status: "Online",
    x: spawnX,
    y: spawnY,
    zabbix: typeKey !== "endpoint",
    wazuh: ["mikrotik", "switch_poe", "server", "vm", "nas", "endpoint", "catraca", "transporte"].includes(typeKey),
    bitdefender: ["server", "vm", "endpoint"].includes(typeKey),
    isoClause: def.defaultIso,
    lgpdClause: def.defaultLgpd,
    evidenceRef: "MOD-SEC-01"
  };
  if (def.supportsPorts) {
    newNode.interfaces = [
      { id: `p_${Date.now()}`, port: typeKey === "mikrotik" ? "ether1" : "Porta 01", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (4 VLANs)", poe: typeKey === "switch_poe" ? "PoE+ Ativo" : "Sem PoE", target: "Uplink / Distribuição", health: "UP", utilization: "10%" }
    ];
  }
  map.nodes.push(newNode);
  NetworkTopologyState.selectedNodeId = id;
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.selectedGroupId = null;
  if (NetworkTopologyState.isFullscreen) NetworkTopologyState.inspectorOpen = true;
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
  const nodeEls = document.querySelectorAll(`[data-node-id="${nodeId}"]`);
  if (prop === "name" && nodeEls.length > 0) {
    nodeEls.forEach(nodeEl => {
      const nameDiv = nodeEl.querySelector(".text-slate-900");
      if (nameDiv) nameDiv.textContent = value;
    });
  } else if (prop === "ip" && nodeEls.length > 0) {
    nodeEls.forEach(nodeEl => {
      const ipDiv = nodeEl.querySelector(".font-mono");
      if (ipDiv) ipDiv.textContent = value || "—";
    });
  } else if (["status", "zabbix", "wazuh", "bitdefender", "vlan", "operationMode", "primaryRole"].includes(prop)) {
    renderNetworkTopologyWorkspace();
  }
}

function addTopologyInterface(nodeId) {
  const { map } = getActiveTopologyMap();
  const node = map.nodes.find(n => n.id === nodeId);
  if (!node) return;
  if (!Array.isArray(node.interfaces)) node.interfaces = [];
  const nextNum = node.interfaces.length + 1;
  node.interfaces.push({
    id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    port: node.type === "mikrotik" ? `ether${nextNum}` : `Porta ${String(nextNum).padStart(2, "0")}`,
    role: "Entrega Pontual — Estação Corporativa",
    vlanTag: "Untagged VLAN 10 (Corp)",
    poe: node.type === "switch_poe" ? "PoE+ Ativo" : "Sem PoE",
    target: "",
    health: "UP",
    utilization: "5%"
  });
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
}

function updateTopologyInterface(nodeId, portId, prop, value) {
  const { map } = getActiveTopologyMap();
  const node = map.nodes.find(n => n.id === nodeId);
  if (!node || !Array.isArray(node.interfaces)) return;
  const iface = node.interfaces.find(p => p.id === portId);
  if (!iface) return;
  iface[prop] = value;
  saveTopologyMaps();
  if (["health", "role", "poe"].includes(prop)) {
    renderNetworkTopologyWorkspace();
  }
}

function removeTopologyInterface(nodeId, portId) {
  const { map } = getActiveTopologyMap();
  const node = map.nodes.find(n => n.id === nodeId);
  if (!node || !Array.isArray(node.interfaces)) return;
  node.interfaces = node.interfaces.filter(p => p.id !== portId);
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
}

function selectTopologyLink(event, linkId) {
  if (event) event.stopPropagation();
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = linkId;
  NetworkTopologyState.selectedGroupId = null;
  if (NetworkTopologyState.isFullscreen) NetworkTopologyState.inspectorOpen = true;
  renderNetworkTopologyWorkspace();
}

function updateTopologyLinkProp(linkId, prop, value) {
  const { map } = getActiveTopologyMap();
  const lk = map.links.find(l => l.id === linkId);
  if (!lk) return;
  lk[prop] = value;
  saveTopologyMaps();
  if (["type", "media", "health"].includes(prop)) {
    renderNetworkTopologyWorkspace();
  }
}

function setTopologyLinkType(type) {
  NetworkTopologyState.activeLinkType = type;
  const def = TOPOLOGY_LINK_TYPES[type];
  if (def && def.defaultMedia) NetworkTopologyState.activeMediaType = def.defaultMedia;
}

function setTopologyMediaType(media) {
  NetworkTopologyState.activeMediaType = media;
}

function toggleTopologyLinkMode() {
  NetworkTopologyState.linkMode = !NetworkTopologyState.linkMode;
  NetworkTopologyState.linkSourceId = null;
  renderNetworkTopologyWorkspace();
}

function handleTopologyNodeClick(event, nodeId) {
  if (event) event.stopPropagation();
  if (NetworkTopologyState.justDragged) {
    NetworkTopologyState.justDragged = false;
    return;
  }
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
        const newLinkId = `l_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
        map.links.push({
          id: newLinkId,
          from: NetworkTopologyState.linkSourceId,
          to: nodeId,
          type: NetworkTopologyState.activeLinkType,
          media: NetworkTopologyState.activeMediaType,
          ports: "Porta Origem → Porta Destino",
          health: "UP",
          utilization: "10%",
          isoClause: "ISO 27001 A.8.20 / A.8.22",
          evidenceRef: "MOD-SEC-01"
        });
        NetworkTopologyState.selectedNodeId = null;
        NetworkTopologyState.selectedLinkId = newLinkId;
        if (NetworkTopologyState.isFullscreen) NetworkTopologyState.inspectorOpen = true;
        saveTopologyMaps();
      }
      NetworkTopologyState.linkSourceId = null;
      renderNetworkTopologyWorkspace();
    }
    return;
  }
  NetworkTopologyState.selectedNodeId = nodeId;
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.selectedGroupId = null;
  if (NetworkTopologyState.isFullscreen) NetworkTopologyState.inspectorOpen = true;
  renderNetworkTopologyWorkspace();
}

function removeTopologyLink(linkId) {
  const { map } = getActiveTopologyMap();
  map.links = map.links.filter(l => l.id !== linkId);
  if (NetworkTopologyState.selectedLinkId === linkId) NetworkTopologyState.selectedLinkId = null;
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
}

function startTopologyDrag(event, nodeId) {
  if (event) event.stopPropagation();
  if (NetworkTopologyState.linkMode || event.button !== 0) return;
  const stage = event.currentTarget.closest("#topo-canvas-stage");
  const { map } = getActiveTopologyMap();
  const node = map.nodes.find(n => n.id === nodeId);
  if (!stage || !node) return;

  NetworkTopologyState.draggingNodeId = nodeId;
  NetworkTopologyState.justDragged = false;
  const startClientX = event.clientX;
  const startClientY = event.clientY;
  const startNodeX = node.x;
  const startNodeY = node.y;
  const zoom = NetworkTopologyState.zoom || 1;
  const el = stage.querySelector(`[data-node-id="${nodeId}"]`);

  const onMove = (mv) => {
    if (!NetworkTopologyState.draggingNodeId) return;
    const rawDx = mv.clientX - startClientX;
    const rawDy = mv.clientY - startClientY;
    if (Math.abs(rawDx) > 3 || Math.abs(rawDy) > 3) {
      NetworkTopologyState.justDragged = true;
    }
    // Canvas virtual livre (-4000..8000 x -3000..6000) sem clamping restritivo de caixa antiga
    const nx = Math.max(-4000, Math.min(8000, Math.round(startNodeX + rawDx / zoom)));
    const ny = Math.max(-3000, Math.min(6000, Math.round(startNodeY + rawDy / zoom)));
    node.x = nx;
    node.y = ny;
    if (el) {
      el.style.left = `${nx}px`;
      el.style.top = `${ny}px`;
    }
    const svg = stage.querySelector("#topo-svg-layer");
    if (svg) svg.innerHTML = buildTopologySvgMarkup(map, true);
    const labelsSvg = stage.querySelector("#topo-labels-layer");
    if (labelsSvg) labelsSvg.innerHTML = buildTopologyLabelsSvgMarkup(map, true);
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
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.linkSourceId = null;
  saveTopologyMaps();
  renderNetworkTopologyWorkspace();
  if (window.showToast) {
    window.showToast(`Topologia padrão AC Engenharia (Infotec/Netis, RB3011, Dell R420, VMs, PoE e AP Bridge) gerada para ${unit.name}.`, "success");
  }
}

function exportTopologyJSON() {
  const { unit, map } = getActiveTopologyMap();
  const payload = {
    organization: "AC Engenharia LTDA",
    exportedAt: new Date().toISOString(),
    unit: { id: unit.id, name: unit.name },
    standard: "Infotec/Netis -> WireGuard -> MikroTik RB3011 -> Switch PoE -> CAT5e/CAT6 -> Dell R420 + VMs + NAS + AP Bridge + Switch Periférico",
    topology: map
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `topologia-sgsi-${(unit.id || "unidade").toLowerCase()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportGlobalTopologyReport() {
  const units = getTopologyUnits();
  const rows = units.map((u, idx) => {
    const m = getTopologyMapForUnit(u);
    const alerts = collectTopologyHealthAlerts(m);
    const ports = m.nodes.reduce((a, n) => a + (Array.isArray(n.interfaces) ? n.interfaces.length : 0), 0);
    const zabbix = m.nodes.filter(n => n.zabbix).length;
    const wazuh = m.nodes.filter(n => n.wazuh).length;
    const bitdef = m.nodes.filter(n => n.bitdefender).length;
    const grcPct = m.nodes.length ? Math.round((m.nodes.filter(n => n.isoClause && n.lgpdClause).length / m.nodes.length) * 100) : 0;
    const statusStr = alerts.length === 0 ? '<span style="color:#059669;font-weight:700;">100% Saudável</span>' : `<span style="color:#dc2626;font-weight:700;">${alerts.length} Alerta(s) NOC</span>`;
    return `
      <tr>
        <td style="text-align:center;font-weight:700;">${String(idx + 1).padStart(2, "0")}</td>
        <td><strong>${topoEscapeHtml(u.name)}</strong> (${topoEscapeHtml(u.id)})</td>
        <td style="text-align:center;">${m.nodes.length} ativos / ${ports}p</td>
        <td style="text-align:center;">${zabbix} / ${wazuh} / ${bitdef}</td>
        <td style="text-align:center;">${grcPct}%</td>
        <td style="text-align:center;">${statusStr}</td>
      </tr>
    `;
  }).join("");

  const bodyHtml = `
    <h2>1. Visão Global Consolidada da Infraestrutura — AC Engenharia (Matriz &amp; Obras)</h2>
    <p>Relatório executivo global da arquitetura multinível da <strong>AC Engenharia</strong>, consolidando a <strong>Matriz (Escritório Central)</strong> e as <strong>Obras</strong> ativas (<strong>Santa Lúcia, Grand View e Pérolas do Mar</strong>) interligadas via <strong>Transporte de Dados (Lan-to-Lan Infotec)</strong>, com redundância WAN (Infotec + Netis), roteador core <strong>MIKROTIK RB3011UiAS-RM</strong>, Switches 01/02/03, grupo de Servidores/Storage/DVRs, APs em modo bridge puro e observabilidade <strong>Zabbix NOC + Wazuh SIEM + Bitdefender GravityZone</strong>.</p>
    <table class="data-table" style="font-size:8.5pt;">
      <thead>
        <tr>
          <th width="6%">#</th>
          <th width="30%">Unidade (Matriz / Obra)</th>
          <th width="16%" style="text-align:center;">Ativos / Portas</th>
          <th width="18%" style="text-align:center;">Zabbix / Wazuh / XDR</th>
          <th width="12%" style="text-align:center;">ISO/LGPD</th>
          <th width="18%" style="text-align:center;">Saúde NOC</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;

  if (typeof buildCorporateDocumentHTML === "function") {
    const html = buildCorporateDocumentHTML({
      code: "MOD-SEC-01",
      module: "secops",
      docType: "Relatório Global de Infraestrutura & Conformidade GRC",
      title: "Relatório Executivo Global de Topologia de Redes (Matriz & Obras)",
      normative: "ISO/IEC 27001:2022 A.8.20, A.8.22, A.8.24, A.8.16 & LGPD Art. 46"
    }, bodyHtml, { unit: "AC Engenharia (Matriz & Obras)", showStandaloneToolbar: true });
    const w = window.open("", "_blank");
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      setTimeout(() => w.print(), 400);
    }
  }
}

function exportTopologyReport() {
  const { unit, map } = getActiveTopologyMap();
  const alerts = collectTopologyHealthAlerts(map);
  const zabbixPct = map.nodes.length ? Math.round((map.nodes.filter(n => n.zabbix).length / map.nodes.length) * 100) : 0;
  const wazuhPct = map.nodes.length ? Math.round((map.nodes.filter(n => n.wazuh).length / map.nodes.length) * 100) : 0;
  const bitdefCount = map.nodes.filter(n => n.bitdefender).length;
  const grcPct = map.nodes.length ? Math.round((map.nodes.filter(n => n.isoClause && n.lgpdClause).length / map.nodes.length) * 100) : 0;

  const svgNodesMarkup = map.nodes.map(n => {
    const def = TOPOLOGY_NODE_TYPES[n.type] || TOPOLOGY_NODE_TYPES.endpoint;
    return `
      <g>
        <rect x="${n.x}" y="${n.y}" width="152" height="74" rx="8" fill="${def.bg}" stroke="${def.border}" stroke-width="2" />
        <text x="${n.x + 8}" y="${n.y + 15}" fill="${def.text}" font-size="8.5" font-weight="800" font-family="sans-serif">${topoEscapeHtml(def.short.toUpperCase())}</text>
        <text x="${n.x + 8}" y="${n.y + 30}" fill="#0f172a" font-size="9.5" font-weight="700" font-family="sans-serif">${topoEscapeHtml((n.name || "").slice(0, 22))}</text>
        <text x="${n.x + 8}" y="${n.y + 43}" fill="#475569" font-size="8" font-family="monospace">${topoEscapeHtml(n.ip || "—")}</text>
        <text x="${n.x + 8}" y="${n.y + 56}" fill="#334155" font-size="7.5" font-family="sans-serif">${topoEscapeHtml((n.vlan || "").slice(0, 24))}</text>
        <text x="${n.x + 8}" y="${n.y + 68}" fill="#004b93" font-size="7" font-weight="700" font-family="sans-serif">${topoEscapeHtml([n.zabbix ? "Zabbix" : "", n.wazuh ? "Wazuh" : "", n.bitdefender ? "Bitdefender" : ""].filter(Boolean).join(" • "))}</text>
      </g>
    `;
  }).join("");

  let vbMinX = Infinity;
  let vbMinY = Infinity;
  let vbMaxX = -Infinity;
  let vbMaxY = -Infinity;
  map.nodes.forEach(n => {
    if (n.x < vbMinX) vbMinX = n.x;
    if (n.y < vbMinY) vbMinY = n.y;
    if (n.x + 160 > vbMaxX) vbMaxX = n.x + 160;
    if (n.y + 84 > vbMaxY) vbMaxY = n.y + 84;
  });
  if (Array.isArray(map.groups)) {
    map.groups.forEach(g => {
      if (g.x < vbMinX) vbMinX = g.x;
      if (g.y - 14 < vbMinY) vbMinY = g.y - 14;
      if (g.x + g.w > vbMaxX) vbMaxX = g.x + g.w;
      if (g.y + g.h > vbMaxY) vbMaxY = g.y + g.h;
    });
  }
  if (!Number.isFinite(vbMinX)) {
    vbMinX = 0; vbMinY = 0; vbMaxX = 1160; vbMaxY = 700;
  } else {
    vbMinX = Math.round(vbMinX - 24);
    vbMinY = Math.round(vbMinY - 24);
    vbMaxX = Math.round(vbMaxX + 24);
    vbMaxY = Math.round(vbMaxY + 24);
  }
  const vbW = Math.max(400, vbMaxX - vbMinX);
  const vbH = Math.max(260, vbMaxY - vbMinY);

  const diagramSvg = `
    <div style="border:1px solid #cbd5e1;border-radius:6px;background:#0f172a;padding:8px;margin:8px 0 14px 0;page-break-inside:avoid;">
      <svg viewBox="${vbMinX} ${vbMinY} ${vbW} ${vbH}" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;overflow:visible;">
        ${buildTopologySvgMarkup(map, false)}
        ${svgNodesMarkup}
        ${buildTopologyLabelsSvgMarkup(map, false)}
      </svg>
    </div>
  `;

  const rowsHtml = map.nodes.map((n, i) => `
    <tr>
      <td style="text-align:center;font-weight:700;">${String(i + 1).padStart(2, "0")}</td>
      <td><strong>${topoEscapeHtml(n.name)}</strong><br/><span style="font-size:7pt;color:#475569;">${topoEscapeHtml(n.model)} • ${topoEscapeHtml(n.operationMode || "")}${n.notes ? `<br/>Obs.: ${topoEscapeHtml(n.notes)}` : ""}</span></td>
      <td style="font-family:monospace;font-size:7.5pt;">${topoEscapeHtml(n.ip)}<br/><span style="color:#64748b;">MAC: ${topoEscapeHtml(n.mac || "—")}</span></td>
      <td style="font-size:7.5pt;"><strong>${topoEscapeHtml(n.vlan)}</strong><br/><span style="color:#475569;">PoE: ${topoEscapeHtml(n.poePort || "N/A")}</span></td>
      <td style="font-size:7.5pt;">S/N: ${topoEscapeHtml(n.serialNumber || "—")}<br/>Lic.: ${topoEscapeHtml(n.licenseExpiry || "—")}<br/>Resp.: ${topoEscapeHtml(n.techOwner || "—")}</td>
      <td style="font-size:7.5pt;"><strong>${[n.zabbix ? "Zabbix" : "", n.wazuh ? "Wazuh" : "", n.bitdefender ? "Bitdefender" : ""].filter(Boolean).join(" • ") || "—"}</strong><br/><span style="color:#312e81;">${topoEscapeHtml(n.isoClause || "")} | ${topoEscapeHtml(n.lgpdClause || "")}</span><br/><span style="font-family:monospace;color:#059669;">Evid.: ${topoEscapeHtml(n.evidenceRef || "—")}</span></td>
    </tr>
  `).join("");

  const linksRowsHtml = map.links.map((lk, i) => {
    const s = map.nodes.find(x => x.id === lk.from);
    const d = map.nodes.find(x => x.id === lk.to);
    const def = TOPOLOGY_LINK_TYPES[lk.type] || TOPOLOGY_LINK_TYPES.trunk_poe;
    const ph = TOPOLOGY_PORT_HEALTH[lk.health || "UP"] || TOPOLOGY_PORT_HEALTH.UP;
    if (!s || !d) return "";
    return `
      <tr>
        <td style="text-align:center;font-weight:700;">${String(i + 1).padStart(2, "0")}</td>
        <td><strong>${topoEscapeHtml(s.name)}</strong> ↔ <strong>${topoEscapeHtml(d.name)}</strong></td>
        <td style="color:${def.color};font-weight:700;">${topoEscapeHtml(def.label)}</td>
        <td>${topoEscapeHtml(lk.media || def.defaultMedia)}<br/><span style="font-family:monospace;font-size:7pt;color:#475569;">${topoEscapeHtml(lk.ports || "—")}</span></td>
        <td style="font-weight:700;color:${ph.hex};">${topoEscapeHtml(ph.label)}<br/><span style="font-family:monospace;font-size:7pt;color:#475569;">${topoEscapeHtml(lk.utilization || "—")}</span></td>
        <td style="font-size:7.5pt;">${topoEscapeHtml(lk.isoClause || "ISO 27001 A.8.20")}<br/><span style="font-family:monospace;color:#059669;">${topoEscapeHtml(lk.evidenceRef || "—")}</span></td>
      </tr>
    `;
  }).join("");

  const portMatrixRows = [];
  map.nodes.forEach(n => {
    if (Array.isArray(n.interfaces)) {
      n.interfaces.forEach(p => {
        const ph = TOPOLOGY_PORT_HEALTH[p.health || "UP"] || TOPOLOGY_PORT_HEALTH.UP;
        portMatrixRows.push(`
          <tr>
            <td><strong>${topoEscapeHtml(n.name)}</strong></td>
            <td style="font-family:monospace;font-weight:700;">${topoEscapeHtml(p.port)}</td>
            <td>${topoEscapeHtml(p.role)}</td>
            <td>${topoEscapeHtml(p.vlanTag || "—")} &bull; ${topoEscapeHtml(p.poe || "Sem PoE")}</td>
            <td>${topoEscapeHtml(p.target || "—")}</td>
            <td style="font-weight:700;color:${ph.hex};">${topoEscapeHtml(ph.label)} (${topoEscapeHtml(p.utilization || "—")})</td>
          </tr>
        `);
      });
    }
  });

  const bodyHtml = `
    <h2>1. Sumário Executivo — ${topoEscapeHtml(unit.name)} (${topoEscapeHtml(unit.id)})</h2>
    <table class="data-table" style="font-size:8.5pt;">
      <tr>
        <td width="25%"><strong>Ativos Mapeados:</strong> ${map.nodes.length}</td>
        <td width="25%"><strong>Enlaces / Portas:</strong> ${map.links.length} / ${portMatrixRows.length}p</td>
        <td width="25%"><strong>Cobertura Zabbix NOC:</strong> ${zabbixPct}%</td>
        <td width="25%"><strong>Conformidade ISO/LGPD:</strong> ${grcPct}%</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Pilha de Segurança:</strong> Wazuh SIEM (${wazuhPct}%) &bull; Bitdefender GravityZone XDR/EDR (${bitdefCount} ativo(s))</td>
        <td colspan="2"><strong>Saúde de Interfaces (NOC):</strong> ${alerts.length === 0 ? '<span style="color:#059669;font-weight:700;">100% Saudável</span>' : `<span style="color:#dc2626;font-weight:700;">${alerts.length} alerta(s) ativo(s)</span>`}</td>
      </tr>
    </table>

    <h2>2. Diagrama Visual da Topologia de Rede (Packet Tracer SGSI)</h2>
    ${diagramSvg}

    <h2>3. Inventário Técnico Detalhado, Observabilidade &amp; Vínculo GRC (ISO 27001 / LGPD)</h2>
    <table class="data-table" style="font-size:7.5pt;">
      <thead>
        <tr>
          <th width="4%">#</th>
          <th width="20%">Ativo, Modelo &amp; Modo</th>
          <th width="16%">IP &amp; MAC Address</th>
          <th width="16%">VLAN &amp; Portas PoE</th>
          <th width="18%">Série, Licença &amp; Resp.</th>
          <th width="26%">SecOps/NOC &amp; GRC (ISO/LGPD/Evid.)</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <h2>4. Matriz de Fluxo de Dados, Cabeamento &amp; Saúde de Links</h2>
    <table class="data-table" style="font-size:7.5pt;">
      <thead>
        <tr>
          <th width="4%">#</th>
          <th width="24%">Origem ↔ Destino</th>
          <th width="15%">Segmento / VLAN</th>
          <th width="20%">Meio &amp; Portas</th>
          <th width="17%">Saúde NOC &amp; Banda</th>
          <th width="20%">ISO 27001 / Evidência</th>
        </tr>
      </thead>
      <tbody>${linksRowsHtml || '<tr><td colspan="6" style="text-align:center;">Nenhum enlace cadastrado.</td></tr>'}</tbody>
    </table>

    <h2>5. Atribuição de Portas Físicas, Tagging 802.1Q &amp; Integridade de Interfaces</h2>
    <table class="data-table" style="font-size:7.5pt;">
      <thead>
        <tr>
          <th width="18%">Equipamento</th>
          <th width="12%">Interface</th>
          <th width="22%">Função da Porta</th>
          <th width="18%">Tag VLAN / PoE</th>
          <th width="15%">Destino</th>
          <th width="15%">Saúde &amp; Uso</th>
        </tr>
      </thead>
      <tbody>${portMatrixRows.join("") || '<tr><td colspan="6" style="text-align:center;">Nenhuma interface física cadastrada.</td></tr>'}</tbody>
    </table>
  `;

  if (typeof buildCorporateDocumentHTML === "function") {
    const html = buildCorporateDocumentHTML({
      code: "MOD-SEC-01",
      module: "secops",
      docType: "Relatório Executivo de Topologia, Portas & Conformidade GRC",
      title: `Arquitetura de Redes, Gestão de Portas e Conformidade ISO 27001/LGPD — ${unit.name}`,
      normative: "ISO/IEC 27001:2022 A.8.20, A.8.22, A.8.24, A.8.16 & LGPD Art. 46"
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
window.openGlobalTopologyView = openGlobalTopologyView;
window.drillDownTopologyUnit = drillDownTopologyUnit;
window.selectTopologyUnit = selectTopologyUnit;
window.toggleTopologyFullscreen = toggleTopologyFullscreen;
window.toggleTopologyToolbar = toggleTopologyToolbar;
window.openTopologyInspector = openTopologyInspector;
window.closeTopologyInspector = closeTopologyInspector;
window.saveTopologyInspector = saveTopologyInspector;
window.highlightTopologyLink = highlightTopologyLink;
window.clearTopologyLinkHighlight = clearTopologyLinkHighlight;
window.toggleTopologyLabelMode = toggleTopologyLabelMode;
window.toggleTopologyExportMenu = toggleTopologyExportMenu;
window.closeTopologyExportMenu = closeTopologyExportMenu;
window.addTopologyGroup = addTopologyGroup;
window.duplicateTopologyGroup = duplicateTopologyGroup;
window.toggleTopologyGroupDragMode = toggleTopologyGroupDragMode;
window.selectTopologyGroup = selectTopologyGroup;
window.updateTopologyGroupProp = updateTopologyGroupProp;
window.setTopologyGroupColor = setTopologyGroupColor;
window.deleteTopologyGroup = deleteTopologyGroup;
window.startTopologyGroupDrag = startTopologyGroupDrag;
window.startTopologyGroupResize = startTopologyGroupResize;
window.openNodeSubTopology = openNodeSubTopology;
window.createAndOpenNodeSubTopology = createAndOpenNodeSubTopology;
window.navigateTopologyBreadcrumb = navigateTopologyBreadcrumb;
window.openFullTopologyTreeView = openFullTopologyTreeView;
window.closeFullTopologyTreeView = closeFullTopologyTreeView;
window.jumpToTopologyNode = jumpToTopologyNode;
window.getActiveTopologyMap = getActiveTopologyMap;
window.getTopologyUnits = getTopologyUnits;
window.getTopologyMapForUnit = getTopologyMapForUnit;
window.buildTopologySvgMarkup = buildTopologySvgMarkup;
window.buildTopologyLabelsSvgMarkup = buildTopologyLabelsSvgMarkup;
window.computeTopologyLinkGeometries = computeTopologyLinkGeometries;
window.getNodePrimaryRole = getNodePrimaryRole;
window.getNodeFeedsSummary = getNodeFeedsSummary;
window.countSubTopologyNodes = countSubTopologyNodes;
window.topoEscapeHtml = topoEscapeHtml;
window.TOPOLOGY_NODE_TYPES = TOPOLOGY_NODE_TYPES;
window.TOPOLOGY_LINK_TYPES = TOPOLOGY_LINK_TYPES;
window.TOPOLOGY_PORT_HEALTH = TOPOLOGY_PORT_HEALTH;
window.pollTopologyTelemetry = pollTopologyTelemetry;
window.toggleTopologyTelemetryEnabled = toggleTopologyTelemetryEnabled;
window.stopTopologyTelemetryPolling = stopTopologyTelemetryPolling;
window.applyTopologyTelemetryResponse = applyTopologyTelemetryResponse;
window.toggleTopologyRogueModal = toggleTopologyRogueModal;
window.closeTopologyRogueModal = closeTopologyRogueModal;
window.copyRogueMacToClipboard = copyRogueMacToClipboard;
window.getNodeLiveTelemetry = getNodeLiveTelemetry;
window.getPortLiveTelemetry = getPortLiveTelemetry;
window.isLinkTelemetryDown = isLinkTelemetryDown;
window.zoomTopology = zoomTopology;
window.resetTopologyZoom = resetTopologyZoom;
window.fitTopologyToScreen = fitTopologyToScreen;
window.handleTopologyWheel = handleTopologyWheel;
window.startTopologyPan = startTopologyPan;
window.startGlobalTopologyDrag = startGlobalTopologyDrag;
window.handleGlobalUnitClick = handleGlobalUnitClick;
window.addTopologyNode = addTopologyNode;
window.deleteTopologyNode = deleteTopologyNode;
window.updateTopologyNodeProp = updateTopologyNodeProp;
window.addTopologyInterface = addTopologyInterface;
window.updateTopologyInterface = updateTopologyInterface;
window.removeTopologyInterface = removeTopologyInterface;
window.selectTopologyLink = selectTopologyLink;
window.updateTopologyLinkProp = updateTopologyLinkProp;
window.setTopologyLinkType = setTopologyLinkType;
window.setTopologyMediaType = setTopologyMediaType;
window.toggleTopologyLinkMode = toggleTopologyLinkMode;
window.handleTopologyNodeClick = handleTopologyNodeClick;
window.removeTopologyLink = removeTopologyLink;
window.startTopologyDrag = startTopologyDrag;
window.resetTopologyToStandard = resetTopologyToStandard;
window.exportTopologyJSON = exportTopologyJSON;
window.exportGlobalTopologyReport = exportGlobalTopologyReport;
window.exportTopologyReport = exportTopologyReport;
