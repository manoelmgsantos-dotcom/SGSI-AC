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

const TOPOLOGY_STORAGE_KEY = "AC_ENGENHARIA_TOPOLOGY_V4";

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
    hardwareClass: "Transporte / VPN WireGuard",
    icon: "arrow-left-right",
    bg: "#f0f9ff",
    border: "#0284c7",
    text: "#075985",
    defaultModel: "Enlace Dedicado / Túnel VPN WireGuard",
    defaultMode: "Transporte Criptografado WireGuard Site-to-Site",
    modeOptions: ["Transporte Criptografado WireGuard Site-to-Site", "Enlace Dedicado L2 / MPLS", "Failover 4G/Starlink + WireGuard"],
    defaultVlan: "VPN WireGuard",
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
  "Fibra / Cabo Banda Larga (PPPoE/DHCP)",
  "Túnel VPN WireGuard (Criptografado)",
  "vSwitch Interno (10 Gbps)",
  "Rádio / Enlace Ponto-a-Ponto",
  "Wi-Fi Corporativo (802.1X)"
];

const NetworkTopologyState = {
  viewMode: "global", // 'global' (Visão Macro AC Engenharia) | 'unit' (Drill-Down Packet Tracer da Matriz ou Obra)
  activeUnitId: "MATRIZ-001",
  selectedNodeId: null,
  selectedLinkId: null,
  linkMode: false,
  linkSourceId: null,
  activeLinkType: "trunk_poe",
  activeMediaType: "CAT6 (Gigabit PoE+)",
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
  const unitName = unit ? (unit.name || unit.id) : "Matriz";

  if (isMatriz) {
    return {
      nodes: [
        { id: "n_infotec", type: "isp", name: "Link Dedicado Infotec", ip: "200.140.10.1/30", mac: "00:1B:44:11:3A:B7", model: "Infotec Fibra Dedicada 1 Gbps", hardwareClass: "Link Dedicado / ISP", operationMode: "Entrada WAN Principal (IP Fixo / BGP)", vlan: "WAN / Internet", poePort: "ether1 / SFP1", serialNumber: "INF-MTZ-001", licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 100, y: 22, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.20 (Segurança de Redes)", lgpdClause: "LGPD Art. 46 (Disponibilidade)", evidenceRef: "MOD-SEC-01 / Contrato Infotec" },
        { id: "n_netis", type: "isp", name: "Link Dedicado Netis (Backup)", ip: "189.45.20.1/30", mac: "00:1B:44:22:9C:10", model: "Netis Fibra Dedicada Redundante", hardwareClass: "Link Dedicado / ISP", operationMode: "WAN Secundária / Failover (Netis)", vlan: "WAN / Internet", poePort: "ether2 Failover", serialNumber: "NET-MTZ-002", licenseExpiry: "2027-10-31", techOwner: "Manoel Martins", status: "Online", x: 530, y: 22, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.14 (Redundância)", lgpdClause: "LGPD Art. 46 (Continuidade)", evidenceRef: "MOD-SEC-07 (DRP / Failover)" },
        {
          id: "n_mk", type: "mikrotik", name: "MikroTik RB3011 (Core Hub)", ip: "10.0.0.1/24", mac: "D4:CA:6D:A1:30:11", model: "MikroTik RB3011UiAS-RM (RouterOS v7)", hardwareClass: "Roteador Principal / Borda", operationMode: "Hub VPN WireGuard + Firewall L3 (Matriz)", vlan: "Trunk 802.1Q (4 VLANs)", poePort: "sfp1 / ether1–10", serialNumber: "MK-RB3011-MTZ-01", licenseExpiry: "RouterOS L5 Perpétua", techOwner: "Manoel Martins", status: "Online", x: 315, y: 112, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.20 & A.8.24 (WireGuard)", lgpdClause: "LGPD Art. 46 (Perímetro Criptografado)", evidenceRef: "MOD-SEC-01 (Hardening RB3011)",
          interfaces: [
            { id: "p1", port: "ether1", role: "Entroncamento — Link Dedicado (Infotec / Netis)", vlanTag: "WAN 1 (Infotec)", poe: "Sem PoE", target: "Link Dedicado Infotec", health: "UP", utilization: "24% • 240 Mbps" },
            { id: "p2", port: "ether2", role: "Entroncamento — Link Dedicado (Infotec / Netis)", vlanTag: "WAN 2 (Netis)", poe: "Sem PoE", target: "Link Dedicado Netis", health: "UP", utilization: "4% • Failover" },
            { id: "p3", port: "wg0-obras", role: "Transporte — Túnel VPN WireGuard", vlanTag: "VPN WireGuard", poe: "Sem PoE", target: "Obras Ativas (Site-to-Site)", health: "UP", utilization: "31% • 11 ms" },
            { id: "p4", port: "sfp1", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "Switch Core PoE+ (Porta 24)", health: "UP", utilization: "39% • 1 Gbps" }
          ]
        },
        {
          id: "n_sw", type: "switch_poe", name: "Switch Core Gerenciável PoE+", ip: "10.0.0.2/24", mac: "74:4D:28:B2:00:02", model: "Switch Gerenciável PoE+ 24P 802.1Q", hardwareClass: "Switch Gerenciável de Distribuição", operationMode: "Switch Core PoE+ (Matriz — LACP + 802.1Q)", vlan: "Trunk 802.1Q (4 VLANs)", poePort: "Portas 01–20 PoE+ (240W)", serialNumber: "SW-POE-MTZ-01", licenseExpiry: "2028-12-31", techOwner: "Manoel Martins", status: "Online", x: 315, y: 215, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.22 (Segregação de Redes)", lgpdClause: "LGPD Art. 46 (Isolamento VLAN)", evidenceRef: "MOD-SEC-01 (Matriz de VLANs)",
          interfaces: [
            { id: "s1", port: "Porta 24 (SFP)", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "MikroTik RB3011 (sfp1)", health: "UP", utilization: "39% • 1 Gbps" },
            { id: "s2", port: "Portas 01–02", role: "Entrega Pontual — Servidor Físico (Dell R420)", vlanTag: "Untagged VLAN 10 (Corp)", poe: "Sem PoE", target: "Dell PowerEdge R420", health: "UP", utilization: "45% • LACP 2G" },
            { id: "s3", port: "Portas 03–04", role: "Entrega Pontual — Storage NAS", vlanTag: "Untagged VLAN 10 (Corp)", poe: "Sem PoE", target: "Storage NAS BIM & Backup", health: "UP", utilization: "52% • LACP 2G" },
            { id: "s4", port: "Portas 05–08", role: "Entrega Pontual — Access Point (Modo Bridge Puro)", vlanTag: "Trunk (Corp + Visitantes)", poe: "PoE+ Ativo", target: "APs Wi-Fi Matriz (Bridge)", health: "UP", utilization: "18% • 48W PoE" },
            { id: "s5", port: "Portas 09–14", role: "Entrega Pontual — CFTV / NVR (PoE)", vlanTag: "Untagged VLAN 30 (CFTV)", poe: "PoE+ Ativo", target: "NVR & Câmeras Matriz", health: "UP", utilization: "33% • 62W PoE" },
            { id: "s6", port: "Portas 15–20", role: "Entrega Pontual — Estação Corporativa", vlanTag: "Untagged VLAN 10 (Corp)", poe: "Sem PoE", target: "Estações BIM / Engenharia", health: "UP", utilization: "22% • Gigabit" }
          ]
        },
        { id: "n_r420", type: "server", name: "Dell PowerEdge R420 (Host)", ip: "10.0.10.4/24", mac: "3C:EC:EF:42:00:04", model: "Dell PowerEdge R420 (Dual Xeon / Hypervisor)", hardwareClass: "Servidor Físico / Hypervisor", operationMode: "Servidor Físico Dedicado (Virtualização / Host)", vlan: "VLAN Corporativa", poePort: "Portas 01–02 (LACP)", serialNumber: "DELL-R420-AC01", licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 18, y: 315, zabbix: true, wazuh: true, bitdefender: true, isoClause: "ISO 27001 A.8.14 & A.8.16", lgpdClause: "LGPD Art. 46 (Infraestrutura Crítica)", evidenceRef: "MOD-SEC-05 (Inventário Core)" },
        { id: "n_vms", type: "vm", name: "VMs: Zabbix + Wazuh + AD", ip: "10.0.10.10/24", mac: "52:54:00:10:10:10", model: "Cluster VMs (Zabbix NOC / Wazuh SIEM / AD)", hardwareClass: "Máquina Virtual (Workload)", operationMode: "VM Dedicada — Observabilidade (Zabbix + Wazuh)", vlan: "VLAN Corporativa", poePort: "vSwitch R420 (10G)", serialNumber: "VM-CLUSTER-01", licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 18, y: 420, zabbix: true, wazuh: true, bitdefender: true, isoClause: "ISO 27001 A.8.16 (Monitoramento)", lgpdClause: "LGPD Art. 37 & Art. 46 (Logs)", evidenceRef: "MOD-SEC-04 (Wazuh/Zabbix)" },
        { id: "n_nas", type: "nas", name: "Storage NAS BIM & Backup", ip: "10.0.10.8/24", mac: "00:11:32:AA:08:08", model: "Storage NAS RAID-6 Imutável", hardwareClass: "Armazenamento / Backup", operationMode: "Porta Dedicada LACP — Backup Imutável", vlan: "VLAN Corporativa", poePort: "Portas 03–04 (LACP)", serialNumber: "NAS-MTZ-01", licenseExpiry: "2028-12-31", techOwner: "Manoel Martins", status: "Online", x: 195, y: 355, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.13 (Backup)", lgpdClause: "LGPD Art. 46 (Integridade)", evidenceRef: "MOD-SEC-08 (Restore Test)" },
        { id: "n_ap", type: "ap", name: "APs Matriz (Bridge Puro)", ip: "10.0.10.20/24", mac: "F4:92:BF:44:10:20", model: "Access Point PoE Dual-Band", hardwareClass: "AP em Modo Bridge Puro", operationMode: "Modo Bridge Puro (Sem NAT / Sem DHCP)", vlan: "VLAN Corporativa + VLAN Visitantes", poePort: "Portas 05–08 PoE+", serialNumber: "AP-MTZ-01", licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 365, y: 355, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.22 (Wi-Fi Isolado)", lgpdClause: "LGPD Art. 46 (Segregação Wireless)", evidenceRef: "MOD-SEC-01 (AP Bridge)" },
        { id: "n_cftv", type: "cftv", name: "NVR & Câmeras Matriz", ip: "10.0.30.10/24", mac: "C0:56:E3:30:00:10", model: "NVR 16CH + Câmeras IP PoE", hardwareClass: "Segurança Física / IoT", operationMode: "Monitoramento Físico Isolado (PoE)", vlan: "VLAN CFTV", poePort: "Portas 09–14 PoE+", serialNumber: "NVR-MTZ-01", licenseExpiry: "2028-01-15", techOwner: "Manoel Martins", status: "Online", x: 530, y: 355, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.7.4 (Segurança Física)", lgpdClause: "LGPD Art. 7º (Patrimonial)", evidenceRef: "MOD-OBR-01 (CFTV)" },
        { id: "n_ep", type: "endpoint", name: "Estações BIM (Bitdefender)", ip: "10.0.10.50/24", mac: "A4:BB:6D:50:11:22", model: "Workstations (Bitdefender GravityZone)", hardwareClass: "Endpoint Gerenciado (EDR/XDR)", operationMode: "Workstation BIM / CAD (Matriz)", vlan: "VLAN Corporativa", poePort: "Portas 15–20 (CAT6)", serialNumber: "WKS-BIM-LOTE", licenseExpiry: "2027-08-31", techOwner: "Manoel Martins", status: "Online", x: 690, y: 355, zabbix: false, wazuh: true, bitdefender: true, isoClause: "ISO 27001 A.8.1 & A.8.7 (XDR)", lgpdClause: "LGPD Art. 46 (Endpoints)", evidenceRef: "MOD-SEC-04 (Bitdefender)" }
      ],
      links: [
        { id: "l1", from: "n_infotec", to: "n_mk", type: "wan", media: "Fibra Óptica Monomodo", ports: "Infotec → ether1 RB3011", health: "UP", utilization: "24%", isoClause: "ISO 27001 A.8.20", evidenceRef: "SLA Infotec" },
        { id: "l2", from: "n_netis", to: "n_mk", type: "wan", media: "Fibra Óptica Monomodo", ports: "Netis → ether2 RB3011", health: "UP", utilization: "4%", isoClause: "ISO 27001 A.8.14", evidenceRef: "Failover Netis" },
        { id: "l3", from: "n_mk", to: "n_sw", type: "trunk_poe", media: "CAT6 (Gigabit PoE+)", ports: "sfp1 → Porta 24 Switch Core", health: "UP", utilization: "39%", isoClause: "ISO 27001 A.8.22", evidenceRef: "Trunk 4 VLANs" },
        { id: "l4", from: "n_sw", to: "n_r420", type: "corp", media: "CAT6 (Gigabit)", ports: "Portas 01–02 → NICs Dell R420", health: "UP", utilization: "45%", isoClause: "ISO 27001 A.8.14", evidenceRef: "Host Dell R420" },
        { id: "l4b", from: "n_r420", to: "n_vms", type: "virtual", media: "vSwitch Interno (10 Gbps)", ports: "Hypervisor → VMs Zabbix/Wazuh/AD", health: "UP", utilization: "28%", isoClause: "ISO 27001 A.8.16", evidenceRef: "NOC/SIEM VMs" },
        { id: "l5", from: "n_sw", to: "n_nas", type: "corp", media: "CAT6 (Gigabit)", ports: "Portas 03–04 → Storage NAS", health: "UP", utilization: "52%", isoClause: "ISO 27001 A.8.13", evidenceRef: "Backup NAS" },
        { id: "l6", from: "n_sw", to: "n_ap", type: "visitantes", media: "CAT6 (Gigabit PoE+)", ports: "Portas 05–08 PoE+ → AP Bridge", health: "UP", utilization: "18%", isoClause: "ISO 27001 A.8.22", evidenceRef: "AP Modo Bridge" },
        { id: "l7", from: "n_sw", to: "n_cftv", type: "cftv", media: "CAT5e/CAT6 (PoE)", ports: "Portas 09–14 PoE+ → NVR", health: "UP", utilization: "33%", isoClause: "ISO 27001 A.7.4", evidenceRef: "VLAN CFTV" },
        { id: "l8", from: "n_sw", to: "n_ep", type: "corp", media: "CAT6 (Gigabit)", ports: "Portas 15–20 → Estações BIM", health: "UP", utilization: "22%", isoClause: "ISO 27001 A.8.7", evidenceRef: "Bitdefender XDR" }
      ]
    };
  }

  return {
    nodes: [
      { id: "n_infotec", type: "isp", name: "Link Infotec / Netis (Matriz)", ip: "200.140.10.1/30", mac: "00:1B:44:11:3A:B7", model: "Entrada Link Dedicado (Matriz)", hardwareClass: "Link Dedicado / ISP", operationMode: "Entrada WAN Principal (IP Fixo / BGP)", vlan: "WAN / Internet", poePort: "SFP Matriz", serialNumber: "INF-MTZ-001", licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 55, y: 26, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.20 (Conectividade)", lgpdClause: "LGPD Art. 46 (Segurança de Rede)", evidenceRef: "Contrato Infotec/Netis" },
      { id: "n_transp", type: "transporte", name: `Transporte Matriz → ${unitName.slice(0, 13)}`, ip: "10.200.0.0/24", mac: "WG-TUNNEL-L3", model: "Transporte Dados + VPN WireGuard", hardwareClass: "Transporte / VPN WireGuard", operationMode: "Transporte Criptografado WireGuard Site-to-Site", vlan: "VPN WireGuard", poePort: "Interface wg0", serialNumber: `WG-${unit.id || "OBR"}`, licenseExpiry: "Contínuo", techOwner: "Manoel Martins", status: "Online", x: 305, y: 26, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.24 (Criptografia)", lgpdClause: "LGPD Art. 46 (Sigilo em Trânsito)", evidenceRef: "MOD-SEC-01 (WireGuard)" },
      {
        id: "n_mk_prov", type: "mikrotik", name: `MikroTik Obra (${unit.id || "OBRA"})`, ip: "10.20.0.1/24", mac: "D4:CA:6D:88:20:01", model: "MikroTik RB3011 / Provedor na Ponta", hardwareClass: "Roteador Principal de Obra", operationMode: "Roteador Principal de Obra (WireGuard Spoke)", vlan: "Trunk 802.1Q (4 VLANs)", poePort: "ether1 WAN / ether2 Trunk", serialNumber: `MK-${unit.id || "OBR"}-01`, licenseExpiry: "RouterOS L5 Perpétua", techOwner: "Manoel Martins", status: "Online", x: 560, y: 26, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.20 & A.8.22", lgpdClause: "LGPD Art. 46 (Firewall de Borda)", evidenceRef: "MOD-OBR-01 (Mobilização TI)",
        interfaces: [
          { id: "m1", port: "ether1", role: "Entroncamento — Link Dedicado (Infotec / Netis)", vlanTag: "WAN Provedor", poe: "Sem PoE", target: "Transporte Matriz ↔ Obra", health: "UP", utilization: "28% • 140 Mbps" },
          { id: "m2", port: "wg0-matriz", role: "Transporte — Túnel VPN WireGuard", vlanTag: "VPN WireGuard", poe: "Sem PoE", target: "MikroTik RB3011 Hub Matriz", health: "UP", utilization: "22% • 9 ms" },
          { id: "m3", port: "ether2", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "Switch Gerenciável PoE (Porta 16)", health: "UP", utilization: "35% • Gigabit" },
          { id: "m4", port: "ether3–5", role: "Quarentena / Desabilitada (Segurança)", vlanTag: "Desabilitada", poe: "Sem PoE", target: "Portas bloqueadas fisicamente", health: "ADMIN_DOWN", utilization: "0%" }
        ]
      },
      {
        id: "n_sw", type: "switch_poe", name: "Switch Gerenciável PoE+ Obra", ip: "10.20.0.2/24", mac: "74:4D:28:99:20:02", model: "Switch Gerenciável PoE+ 16P 802.1Q", hardwareClass: "Switch Gerenciável de Distribuição", operationMode: "Switch Distribuição Obra PoE+ (802.1Q)", vlan: "Trunk 802.1Q (4 VLANs)", poePort: "Portas 01–14 PoE+ (150W)", serialNumber: `SW-${unit.id || "OBR"}-01`, licenseExpiry: "2028-06-30", techOwner: "Manoel Martins", status: "Online", x: 305, y: 155, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.22 (Segmentação VLAN)", lgpdClause: "LGPD Art. 46 (Isolamento Lógico)", evidenceRef: "MOD-OBR-01 (Switch PoE)",
        interfaces: [
          { id: "sp1", port: "Porta 16 (Uplink)", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Trunk (Corp/Vis/CFTV/Catracas)", poe: "Sem PoE", target: "MikroTik Obra (ether2)", health: "UP", utilization: "35% • CAT6" },
          { id: "sp2", port: "Portas 01–03", role: "Entrega Pontual — Access Point (Modo Bridge Puro)", vlanTag: "Trunk (Corp + Visitantes)", poe: "PoE+ Ativo", target: "APs Wi-Fi Obra (Bridge Puro)", health: "UP", utilization: "21% • 36W PoE" },
          { id: "sp3", port: "Porta 04", role: "Entrega Pontual — Switch Periférico / Impressora", vlanTag: "Untagged VLAN 10 (Corp)", poe: "Sem PoE", target: "Switch Periférico Obra", health: "UP", utilization: "11% • CAT6" },
          { id: "sp4", port: "Portas 05–10", role: "Entrega Pontual — CFTV / NVR (PoE)", vlanTag: "Untagged VLAN 30 (CFTV)", poe: "PoE+ Ativo", target: "Câmeras CFTV / NVR Obra", health: "UP", utilization: "44% • 58W PoE" },
          { id: "sp5", port: "Porta 11", role: "Entrega Pontual — Catraca Facial (PoE)", vlanTag: "Untagged VLAN 40 (Catracas)", poe: "PoE+ Ativo", target: "Catraca Facial NR-18", health: "UP", utilization: "6% • 14W PoE" }
        ]
      },
      { id: "n_ap", type: "ap", name: "APs Obra (Bridge Puro)", ip: "10.20.10.20/24", mac: "F4:92:BF:77:20:20", model: "Access Point PoE Dual-Band", hardwareClass: "AP em Modo Bridge Puro", operationMode: "Modo Bridge Puro (Sem NAT / Sem DHCP)", vlan: "VLAN Corporativa + VLAN Visitantes", poePort: "Portas 01–03 PoE+ (CAT6)", serialNumber: `AP-${unit.id || "OBR"}-01`, licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 20, y: 290, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.20 & A.8.22", lgpdClause: "LGPD Art. 46 (Visitantes Isolados)", evidenceRef: "Config AP Bridge Puro" },
      {
        id: "n_sw_per", type: "switch_periferico", name: "Switch Periférico (Apoio Obra)", ip: "10.20.10.15/24", mac: "B0:BE:76:10:15:01", model: "Switch Periférico 8P Gigabit", hardwareClass: "Switch Periférico de Acesso", operationMode: "Switch Periférico Local (VLAN Corporativa)", vlan: "VLAN Corporativa", poePort: "Porta 04 Switch PoE (CAT6)", serialNumber: `SWP-${unit.id || "OBR"}-01`, licenseExpiry: "2028-06-30", techOwner: "Manoel Martins", status: "Online", x: 195, y: 290, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.20 (Periféricos)", lgpdClause: "LGPD Art. 46 (Controle Local)", evidenceRef: "MOD-OBR-01",
        interfaces: [
          { id: "p_up", port: "Porta 08 (Uplink)", role: "Distribuição Local (Trunk 802.1Q — 4 VLANs)", vlanTag: "Untagged VLAN 10 (Corp)", poe: "Sem PoE", target: "Switch PoE Obra (Porta 04)", health: "UP", utilization: "11% • CAT6" },
          { id: "p_pr", port: "Porta 01", role: "Entrega Pontual — Switch Periférico / Impressora", vlanTag: "Untagged VLAN 10 (Corp)", poe: "Sem PoE", target: "Impressora / Plotter Obra", health: "UP", utilization: "4% • CAT5e" },
          { id: "p_ep", port: "Portas 02–04", role: "Entrega Pontual — Estação Corporativa", vlanTag: "Untagged VLAN 10 (Corp)", poe: "Sem PoE", target: "Notebooks Engenharia", health: "UP", utilization: "16% • CAT6" }
        ]
      },
      { id: "n_cftv", type: "cftv", name: "Câmeras CFTV / NVR (PoE)", ip: "10.20.30.10/24", mac: "C0:56:E3:20:30:10", model: "NVR Obra + Câmeras IP PoE", hardwareClass: "Segurança Física / IoT", operationMode: "Monitoramento Físico Isolado (PoE)", vlan: "VLAN CFTV", poePort: "Portas 05–10 PoE+ (CAT5e/CAT6)", serialNumber: `CFTV-${unit.id || "OBR"}`, licenseExpiry: "2028-01-15", techOwner: "Manoel Martins", status: "Online", x: 425, y: 290, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.7.4 (Monitoramento Físico)", lgpdClause: "LGPD Art. 7º (Segurança Obra)", evidenceRef: "MOD-OBR-01 (CFTV)" },
      { id: "n_cat", type: "catraca", name: "Catraca Facial (NR-18)", ip: "10.20.40.10/24", mac: "E8:AB:FA:20:40:10", model: "Catraca Biométrica Facial ISAPI", hardwareClass: "Biometria / Controle Físico", operationMode: "Controle Biométrico Isolado (Expurgo Habite-se)", vlan: "VLAN Catracas", poePort: "Porta 11 PoE+ (CAT6)", serialNumber: `CAT-${unit.id || "OBR"}-01`, licenseExpiry: "2027-11-30", techOwner: "Manoel Martins", status: "Online", x: 605, y: 290, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.7.2 (Controle Físico)", lgpdClause: "LGPD Art. 11 (Biometria Sensível)", evidenceRef: "MOD-OBR-02 (Expurgo Facial)" },
      { id: "n_printer", type: "printer", name: "Impressora / Plotter Obra", ip: "10.20.10.40/24", mac: "30:05:5C:40:10:40", model: "Multifuncional Laser / Plotter", hardwareClass: "Periférico Local", operationMode: "Impressão Local em Rede (Switch Periférico)", vlan: "VLAN Corporativa", poePort: "Porta 01 Sw. Periférico (CAT5e)", serialNumber: `PRT-${unit.id || "OBR"}-01`, licenseExpiry: "Contrato Outsourcing", techOwner: "Manoel Martins", status: "Online", x: 105, y: 408, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.7.7 (Impressão Segura)", lgpdClause: "LGPD Art. 46 (Documentos Físicos)", evidenceRef: "MOD-OBR-01" },
      { id: "n_ep", type: "endpoint", name: "Notebooks Engenharia (XDR)", ip: "10.20.10.50/24", mac: "A4:BB:6D:20:50:11", model: "Notebook (Bitdefender GravityZone)", hardwareClass: "Endpoint Gerenciado (EDR/XDR)", operationMode: "Endpoint Gerenciado (BitLocker + GravityZone XDR)", vlan: "VLAN Corporativa", poePort: "Portas 02–04 Sw. Periférico", serialNumber: `NB-${unit.id || "OBR"}-01`, licenseExpiry: "2027-08-31", techOwner: "Manoel Martins", status: "Online", x: 295, y: 408, zabbix: false, wazuh: true, bitdefender: true, isoClause: "ISO 27001 A.8.1 & A.8.7 (EDR/XDR)", lgpdClause: "LGPD Art. 46 (Proteção Campo)", evidenceRef: "MOD-USR-01 / Bitdefender" }
    ],
    links: [
      { id: "l1", from: "n_infotec", to: "n_transp", type: "wan", media: "Fibra Óptica Monomodo", ports: "Infotec Matriz → Transporte", health: "UP", utilization: "28%", isoClause: "ISO 27001 A.8.20", evidenceRef: "Contrato Infotec" },
      { id: "l2", from: "n_transp", to: "n_mk_prov", type: "wireguard", media: "Túnel VPN WireGuard (Criptografado)", ports: "wg0 Matriz → ether1 MikroTik Obra", health: "UP", utilization: "22%", isoClause: "ISO 27001 A.8.24", evidenceRef: "Handshake WireGuard" },
      { id: "l3", from: "n_mk_prov", to: "n_sw", type: "trunk_poe", media: "CAT6 (Gigabit PoE+)", ports: "ether2 Trunk → Porta 16 Uplink", health: "UP", utilization: "35%", isoClause: "ISO 27001 A.8.22", evidenceRef: "Trunk 4 VLANs" },
      { id: "l4", from: "n_sw", to: "n_ap", type: "visitantes", media: "CAT6 (Gigabit PoE+)", ports: "Portas 01–03 PoE+ → AP Bridge", health: "UP", utilization: "21%", isoClause: "ISO 27001 A.8.22", evidenceRef: "AP Modo Bridge" },
      { id: "l5", from: "n_sw", to: "n_sw_per", type: "corp", media: "CAT6 (Gigabit)", ports: "Porta 04 → Porta 08 Sw. Periférico", health: "UP", utilization: "11%", isoClause: "ISO 27001 A.8.20", evidenceRef: "Distribuição Local" },
      { id: "l6", from: "n_sw", to: "n_cftv", type: "cftv", media: "CAT5e (Fast/Gigabit)", ports: "Portas 05–10 PoE+ → Câmeras/NVR", health: "UP", utilization: "44%", isoClause: "ISO 27001 A.7.4", evidenceRef: "VLAN CFTV" },
      { id: "l7", from: "n_sw", to: "n_cat", type: "catracas", media: "CAT6 (Gigabit PoE+)", ports: "Porta 11 PoE+ → Catraca Facial", health: "UP", utilization: "6%", isoClause: "ISO 27001 A.7.2 / LGPD Art. 11", evidenceRef: "MOD-OBR-02" },
      { id: "l8", from: "n_sw_per", to: "n_printer", type: "corp", media: "CAT5e (Fast/Gigabit)", ports: "Porta 01 → Impressora/Plotter", health: "UP", utilization: "4%", isoClause: "ISO 27001 A.7.7", evidenceRef: "Periférico Obra" },
      { id: "l9", from: "n_sw_per", to: "n_ep", type: "corp", media: "CAT6 (Gigabit)", ports: "Portas 02–04 → Notebooks Engenharia", health: "UP", utilization: "16%", isoClause: "ISO 27001 A.8.7", evidenceRef: "Bitdefender XDR" }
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

function getTopologyMapForUnit(unit) {
  loadTopologyMaps();
  if (!NetworkTopologyState.maps[unit.id]) {
    NetworkTopologyState.maps[unit.id] = createStandardBlueprint(unit);
    saveTopologyMaps();
  }
  return NetworkTopologyState.maps[unit.id];
}

function getActiveTopologyMap() {
  const units = getTopologyUnits();
  const unit = units.find(u => u.id === NetworkTopologyState.activeUnitId) || units[0];
  NetworkTopologyState.activeUnitId = unit.id;
  return { unit, map: getTopologyMapForUnit(unit) };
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

function buildTopologySvgMarkup(map, interactive = true) {
  return map.links.map(lk => {
    const src = map.nodes.find(n => n.id === lk.from);
    const dst = map.nodes.find(n => n.id === lk.to);
    if (!src || !dst) return "";
    const def = TOPOLOGY_LINK_TYPES[lk.type] || TOPOLOGY_LINK_TYPES.trunk_poe;
    const isSel = interactive && lk.id === NetworkTopologyState.selectedLinkId;
    const strokeColor = lk.health === "DOWN" ? "#e11d48" : lk.health === "DEGRADED" ? "#f59e0b" : (isSel ? "#facc15" : def.color);
    const dashAttr = lk.health === "DOWN" ? 'stroke-dasharray="4,4"' : (def.dash ? `stroke-dasharray="${def.dash}"` : "");
    const x1 = src.x + 76;
    const y1 = src.y + 38;
    const x2 = dst.x + 76;
    const y2 = dst.y + 38;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const shortMedia = (lk.media || def.defaultMedia || "CAT6").split(" ")[0];
    const healthPrefix = lk.health === "DOWN" ? "✕ " : lk.health === "DEGRADED" ? "⚠ " : "";
    const badgeText = `${healthPrefix}${def.label.slice(0, 13)} • ${shortMedia}`;
    return `
      <g ${interactive ? `class="cursor-pointer" onclick="selectTopologyLink(event, '${lk.id}')"` : ""}>
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${strokeColor}" stroke-width="${isSel || lk.health === 'DOWN' ? '4' : '2.8'}" ${dashAttr} stroke-linecap="round" />
        ${interactive ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="16" />` : ""}
        <rect x="${mx - 64}" y="${my - 10}" width="128" height="20" rx="4" fill="#0f172a" fill-opacity="0.94" stroke="${strokeColor}" stroke-width="${isSel ? '1.8' : '1'}" />
        <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="${lk.health === 'DOWN' ? '#fda4af' : lk.health === 'DEGRADED' ? '#fde68a' : '#f8fafc'}" font-size="8" font-weight="700" font-family="sans-serif">${topoEscapeHtml(badgeText)}</text>
      </g>
    `;
  }).join("");
}

// ============================================================================
// VISÃO GLOBAL MULTINÍVEL (MACRO HUB-AND-SPOKE: MATRIZ <-> TODAS AS OBRAS)
// ============================================================================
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

  // Posicionamento Macro Hub-and-Spoke (Matriz no centro superior, Obras distribuídas abaixo)
  const canvasW = Math.max(820, obras.length * 225);
  const hubX = Math.round(canvasW / 2 - 125);
  const hubY = 34;
  const matrizSummary = unitSummaries.find(s => s.isMatriz) || unitSummaries[0];

  const obraSummaries = unitSummaries.filter(s => !s.isMatriz);
  const spokeSpacing = obraSummaries.length > 0 ? Math.max(210, Math.floor((canvasW - 40) / obraSummaries.length)) : 220;

  const macroSvgLines = obraSummaries.map((os, idx) => {
    const sx = hubX + 125;
    const sy = hubY + 112;
    const ox = Math.round(24 + idx * spokeSpacing + (spokeSpacing - 200) / 2) + 100;
    const oy = 250;
    const mx = Math.round((sx + ox) / 2);
    const my = Math.round((sy + oy) / 2);
    const stroke = os.health === "DOWN" ? "#e11d48" : os.health === "DEGRADED" ? "#f59e0b" : "#06b6d4";
    const statusLabel = os.health === "DOWN" ? "✕ QUEDA" : os.health === "DEGRADED" ? "⚠ ALERTA" : "WireGuard • UP";
    return `
      <g class="cursor-pointer" onclick="drillDownTopologyUnit('${topoEscapeHtml(os.unit.id)}')">
        <line x1="${sx}" y1="${sy}" x2="${ox}" y2="${oy}" stroke="${stroke}" stroke-width="3" stroke-dasharray="8,5" stroke-linecap="round" />
        <rect x="${mx - 54}" y="${my - 10}" width="108" height="20" rx="5" fill="#0f172a" stroke="${stroke}" stroke-width="1.2" />
        <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#f8fafc" font-size="8.5" font-weight="700" font-family="sans-serif">${statusLabel}</text>
      </g>
    `;
  }).join("");

  const matrizHealthBadge = matrizSummary.health === "DOWN"
    ? `<span class="px-2 py-0.5 rounded bg-rose-500 text-white text-[9px] font-bold animate-pulse">QUEDA NOC</span>`
    : matrizSummary.health === "DEGRADED"
    ? `<span class="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-bold animate-pulse">ALERTA NOC</span>`
    : `<span class="px-2 py-0.5 rounded bg-emerald-500 text-white text-[9px] font-bold">ONLINE • HUB</span>`;

  const spokeCardsHtml = obraSummaries.map((os, idx) => {
    const leftPx = Math.round(24 + idx * spokeSpacing + (spokeSpacing - 200) / 2);
    const borderClr = os.health === "DOWN" ? "#e11d48" : os.health === "DEGRADED" ? "#f59e0b" : "#0891b2";
    const dotClr = os.health === "DOWN" ? "bg-rose-500 animate-pulse" : os.health === "DEGRADED" ? "bg-amber-400 animate-pulse" : "bg-emerald-400";
    return `
      <div
        onclick="drillDownTopologyUnit('${topoEscapeHtml(os.unit.id)}')"
        style="left:${leftPx}px; top:250px; width:200px; border-color:${borderClr};"
        class="absolute rounded-2xl bg-slate-900/95 border-2 p-3 text-white shadow-lg cursor-pointer hover:scale-[1.03] hover:ring-2 hover:ring-cyan-400/60 transition-all"
        title="Clique para abrir o Packet Tracer detalhado de ${topoEscapeHtml(os.unit.name)}"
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

  return `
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
          </div>
          <p class="text-xs text-slate-500 mt-0.5">Visão macro corporativa interligando a <strong>Matriz</strong> a todas as <strong>Obras</strong> ativas via <strong>VPN WireGuard</strong>. Clique em qualquer unidade abaixo para fazer <strong>Drill-Down</strong> no mapa Packet Tracer detalhado.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" onclick="drillDownTopologyUnit('${topoEscapeHtml(matriz.id)}')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <i data-lucide="building-2" class="w-3.5 h-3.5 text-[#004b93]"></i>
            <span>Inspecionar Matriz</span>
          </button>
          <button type="button" onclick="exportGlobalTopologyReport()" class="px-3.5 py-1.5 rounded-lg bg-[#004b93] hover:bg-[#003d78] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs">
            <i data-lucide="file-check-2" class="w-3.5 h-3.5"></i>
            <span>Relatório Global Diretoria (A4 / PDF)</span>
          </button>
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
        <span class="font-mono font-bold flex items-center gap-2">
          <span class="w-2 h-2 rounded-full ${totals.down > 0 ? 'bg-rose-500 animate-pulse' : totals.deg > 0 ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}"></span>
          MAPA CORPORATIVO GLOBAL — AC ENGENHARIA (MATRIZ &amp; OBRAS)
        </span>
        <span class="text-[11px] text-cyan-300 font-semibold">Clique na Matriz ou em qualquer Obra para abrir o Packet Tracer detalhado (Drill-Down)</span>
      </div>
      <div class="overflow-x-auto bg-slate-950">
        <div class="relative h-[455px]" style="min-width:${canvasW}px; background-image: radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px); background-size: 22px 22px;">
          <svg class="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
            ${macroSvgLines}
          </svg>

          <!-- Nó Central: Matriz Principal -->
          <div
            onclick="drillDownTopologyUnit('${topoEscapeHtml(matriz.id)}')"
            style="left:${hubX}px; top:${hubY}px; width:250px;"
            class="absolute rounded-2xl bg-gradient-to-br from-[#0b1a30] to-[#003b75] border-2 border-amber-400 p-3.5 text-white shadow-xl cursor-pointer hover:scale-[1.03] hover:ring-2 hover:ring-amber-300/70 transition-all z-10"
            title="Clique para abrir o mapa Packet Tracer da Matriz (Infotec, Netis, RB3011, Dell R420, VMs, NAS)"
          >
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono text-[9.5px] font-bold">HUB PRINCIPAL • ${topoEscapeHtml(matriz.id)}</span>
              ${matrizHealthBadge}
            </div>
            <div class="text-sm font-extrabold text-white flex items-center gap-1.5">
              <i data-lucide="building-2" class="w-4 h-4 text-amber-300 shrink-0"></i>
              <span class="truncate">${topoEscapeHtml(matriz.name)}</span>
            </div>
            <div class="text-[10px] text-blue-200 mt-0.5">Infotec + Netis • RB3011 Hub • Dell R420 • VMs • NAS</div>
            <div class="grid grid-cols-3 gap-1.5 mt-2 pt-2 border-t border-white/15 text-center text-[10px]">
              <div class="bg-white/10 rounded p-1"><span class="text-blue-200 block text-[8.5px]">Ativos</span><strong>${matrizSummary.nodesCount}</strong></div>
              <div class="bg-white/10 rounded p-1"><span class="text-blue-200 block text-[8.5px]">Portas</span><strong>${matrizSummary.portsCount}</strong></div>
              <div class="bg-white/10 rounded p-1"><span class="text-blue-200 block text-[8.5px]">NOC/SIEM</span><strong>${matrizSummary.zabbix}/${matrizSummary.wazuh}</strong></div>
            </div>
          </div>

          ${spokeCardsHtml || `
            <div style="left:${Math.max(40, hubX - 60)}px; top:255px; width:370px;" class="absolute rounded-xl bg-slate-900/90 border border-dashed border-slate-600 p-4 text-center text-slate-300 text-xs">
              Nenhuma Obra adicional cadastrada ainda. Cadastre Obras no módulo <strong>Matriz &amp; Obras</strong> para visualizá-las automaticamente conectadas via WireGuard aqui.
            </div>
          `}
        </div>
      </div>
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
  const targets = [
    document.getElementById("module-topology-workspace"),
    document.getElementById("secops-topology-workspace")
  ].filter(Boolean);
  if (targets.length === 0) return;

  if (NetworkTopologyState.viewMode === "global") {
    const globalHtml = renderGlobalTopologyDashboardMarkup();
    targets.forEach(t => { t.innerHTML = globalHtml; });
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
    return;
  }

  const units = getTopologyUnits();
  const { unit, map } = getActiveTopologyMap();
  const selectedNode = map.nodes.find(n => n.id === NetworkTopologyState.selectedNodeId) || null;
  const selectedLink = map.links.find(l => l.id === NetworkTopologyState.selectedLinkId) || null;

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

  const paletteHtml = Object.entries(TOPOLOGY_NODE_TYPES).map(([typeKey, def]) => `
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

  const svgLinksHtml = buildTopologySvgMarkup(map, true);

  const nodesHtml = map.nodes.map(n => {
    const def = TOPOLOGY_NODE_TYPES[n.type] || TOPOLOGY_NODE_TYPES.endpoint;
    const isSelected = n.id === NetworkTopologyState.selectedNodeId;
    const isLinkSrc = n.id === NetworkTopologyState.linkSourceId;
    const hasDownPort = Array.isArray(n.interfaces) && n.interfaces.some(p => p.health === "DOWN");
    const hasDegPort = Array.isArray(n.interfaces) && n.interfaces.some(p => p.health === "DEGRADED");
    const statusDot = (n.status === "Offline" || hasDownPort)
      ? "bg-rose-600 animate-pulse"
      : (n.status === "Alerta" || hasDegPort)
      ? "bg-amber-500 animate-pulse"
      : "bg-emerald-500";

    const portLedsHtml = Array.isArray(n.interfaces) && n.interfaces.length > 0 ? `
      <div class="flex items-center gap-1 mt-1 pt-1 border-t border-slate-300/60" title="${n.interfaces.length} interface(s) física(s)">
        <span class="text-[8px] font-mono font-bold text-slate-500">PORTAS:</span>
        ${n.interfaces.map(p => {
          const ph = TOPOLOGY_PORT_HEALTH[p.health] || TOPOLOGY_PORT_HEALTH.UP;
          return `<span class="w-2 h-2 rounded-xs ${ph.dot}" title="${topoEscapeHtml(p.port)} — ${topoEscapeHtml(p.role)} (${ph.label})"></span>`;
        }).join("")}
      </div>
    ` : "";

    return `
      <div
        id="topo-node-${n.id}"
        data-node-id="${n.id}"
        onmousedown="startTopologyDrag(event, '${n.id}')"
        onclick="handleTopologyNodeClick(event, '${n.id}')"
        style="left:${n.x}px; top:${n.y}px; width:154px; background:${def.bg}; border-color:${hasDownPort ? '#e11d48' : isLinkSrc ? '#10b981' : isSelected ? '#004b93' : def.border};"
        class="absolute select-none rounded-xl border-2 p-2 shadow-sm cursor-grab active:cursor-grabbing transition-shadow ${isSelected ? 'ring-2 ring-[#004b93]/40 shadow-md z-20' : 'z-10'} ${isLinkSrc ? 'ring-2 ring-emerald-400' : ''}"
      >
        <div class="flex items-center justify-between gap-1 mb-0.5">
          <span class="inline-flex items-center gap-1 text-[9.5px] font-extrabold uppercase tracking-tight" style="color:${def.text};">
            <i data-lucide="${def.icon}" class="w-3.5 h-3.5 shrink-0"></i>
            <span class="truncate">${topoEscapeHtml(def.short)}</span>
          </span>
          <span class="w-2.5 h-2.5 rounded-full ${statusDot} shrink-0" title="Saúde: ${topoEscapeHtml(n.status || 'Online')}"></span>
        </div>
        <div class="text-[11px] font-bold text-slate-900 truncate leading-tight" title="${topoEscapeHtml(n.name)}">${topoEscapeHtml(n.name)}</div>
        <div class="text-[9px] font-mono text-slate-600 truncate mt-0.5">${topoEscapeHtml(n.ip || "—")}</div>
        ${n.type === "ap" ? `<div class="text-[8.5px] font-bold text-amber-800 bg-amber-100/90 px-1.5 py-0.2 rounded mt-0.5 truncate">Modo Bridge Puro</div>` : ""}
        <div class="flex items-center gap-1 mt-1 flex-wrap">
          ${n.zabbix ? `<span class="px-1 rounded bg-rose-100 text-rose-800 text-[8px] font-bold">Zabbix</span>` : ""}
          ${n.wazuh ? `<span class="px-1 rounded bg-blue-100 text-blue-800 text-[8px] font-bold">Wazuh</span>` : ""}
          ${n.bitdefender ? `<span class="px-1 rounded bg-emerald-100 text-emerald-800 text-[8px] font-bold">Bitdefender</span>` : ""}
          ${n.isoClause ? `<span class="px-1 rounded bg-indigo-100 text-indigo-800 text-[8px] font-bold">ISO/LGPD</span>` : ""}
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
            const ph = TOPOLOGY_PORT_HEALTH[p.health] || TOPOLOGY_PORT_HEALTH.UP;
            return `
              <div class="p-2 bg-white rounded border border-slate-200 space-y-1.5 text-[10.5px]">
                <div class="flex items-center justify-between gap-1">
                  <div class="flex items-center gap-1.5 flex-1">
                    <span class="w-2 h-2 rounded-full ${ph.dot} shrink-0"></span>
                    <input type="text" value="${topoEscapeHtml(p.port)}" oninput="updateTopologyInterface('${selectedNode.id}','${p.id}','port',this.value)" placeholder="ether1 / Porta 01" class="w-full font-mono font-bold text-slate-800 border border-slate-200 rounded px-1.5 py-0.5 text-[10.5px]" />
                  </div>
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
      <div class="space-y-2.5 text-xs max-h-[560px] overflow-y-auto pr-1">
        <div class="flex items-center justify-between pb-2 border-b border-slate-200 sticky top-0 bg-white z-10">
          <span class="font-bold text-slate-900 flex items-center gap-1.5"><i data-lucide="cpu" class="w-3.5 h-3.5 text-[#004b93]"></i> Especificação &amp; Interfaces</span>
          <button type="button" onclick="deleteTopologyNode('${selectedNode.id}')" class="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer">Excluir</button>
        </div>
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
                ${["VLAN Corporativa", "VLAN Visitantes", "VLAN CFTV", "VLAN Catracas", "VLAN Corporativa + VLAN Visitantes", "Trunk 802.1Q (4 VLANs)", "VPN WireGuard", "WAN / Internet"].map(v => `<option value="${v}" ${selectedNode.vlan === v ? "selected" : ""}>${v}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Portas PoE / Uplink</label>
              <input type="text" value="${topoEscapeHtml(selectedNode.poePort || '')}" placeholder="Ex: Porta 04 PoE+" oninput="updateTopologyNodeProp('${selectedNode.id}', 'poePort', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-[11px]" />
            </div>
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
        <div class="flex items-center justify-between pb-2 border-b border-slate-200">
          <span class="font-bold text-slate-900 flex items-center gap-1.5"><i data-lucide="cable" class="w-3.5 h-3.5 text-[#004b93]"></i> Conexão, Cabeamento &amp; Saúde</span>
          <button type="button" onclick="removeTopologyLink('${selectedLink.id}')" class="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer">Remover Cabo</button>
        </div>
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
  } else {
    inspectorHtml = `
      <div class="text-center py-8 px-3 text-slate-500 text-xs space-y-2.5">
        <i data-lucide="mouse-pointer-click" class="w-8 h-8 mx-auto text-slate-300"></i>
        <p class="font-bold text-slate-700">Inspetor de Interfaces, Hardware &amp; GRC</p>
        <p class="text-[11px] leading-relaxed">Clique em um <strong>MikroTik, Switch, Dell R420, VM ou AP</strong> para editar especificações, portas físicas (Tagging 802.1Q e saúde NOC), observabilidade e cláusulas ISO 27001/LGPD.</p>
        <p class="text-[11px] leading-relaxed">Clique em qualquer <strong>cabo</strong> para editar CAT5e/CAT6/Fibra/WireGuard, portas e saúde do link.</p>
      </div>
    `;
  }

  const markup = `
    <div class="card-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
      <!-- Breadcrumb Drill-Down + Ações -->
      <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <div class="flex items-center gap-2 flex-wrap mb-1">
            <button type="button" onclick="openGlobalTopologyView()" class="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs">
              <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i>
              <span>Visão Global AC Engenharia</span>
            </button>
            <span class="text-slate-400 text-xs">/</span>
            <span class="px-2 py-0.5 rounded bg-blue-50 text-[#004b93] border border-blue-200 text-[11px] font-bold">${topoEscapeHtml(unit.name)} (${topoEscapeHtml(unit.id)})</span>
          </div>
          <p class="text-[11px] text-slate-500">Topologia local detalhada (Packet Tracer) com Links Dedicados (Infotec/Netis), MikroTik RB3011, Switches PoE/Periféricos, Dell PowerEdge R420, VMs, NAS, APs Modo Bridge e 4 VLANs.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <select id="topo-unit-selector" onchange="selectTopologyUnit(this.value)" class="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#004b93]">
            ${unitOptionsHtml}
          </select>
          <button type="button" onclick="resetTopologyToStandard()" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <i data-lucide="sparkles" class="w-3.5 h-3.5 text-[#004b93]"></i>
            <span>Gerar Padrão AC</span>
          </button>
          <button type="button" onclick="exportTopologyJSON()" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <i data-lucide="download" class="w-3.5 h-3.5 text-slate-600"></i>
            <span>JSON</span>
          </button>
          <button type="button" onclick="exportTopologyReport()" class="px-3.5 py-1.5 rounded-lg bg-[#004b93] hover:bg-[#003d78] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs">
            <i data-lucide="file-check-2" class="w-3.5 h-3.5"></i>
            <span>Relatório Unidade (A4 / PDF)</span>
          </button>
        </div>
      </div>

      ${healthBannerHtml}

      <!-- KPIs SecOps, NOC, Portas & GRC -->
      <div class="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px]">
        <div class="p-2 rounded-lg bg-slate-50 border border-slate-200/80"><span class="text-slate-500 block">Ativos / Portas</span><strong class="text-slate-900 text-sm">${map.nodes.length} / ${totalPorts}p</strong></div>
        <div class="p-2 rounded-lg bg-slate-50 border border-slate-200/80"><span class="text-slate-500 block">Cabos / Enlaces</span><strong class="text-slate-900 text-sm">${map.links.length}</strong></div>
        <div class="p-2 rounded-lg bg-rose-50/70 border border-rose-200/80"><span class="text-rose-700 block">Zabbix NOC</span><strong class="text-rose-900 text-sm">${zabbixCount} ativo(s)</strong></div>
        <div class="p-2 rounded-lg bg-blue-50/70 border border-blue-200/80"><span class="text-blue-700 block">Wazuh SIEM</span><strong class="text-blue-900 text-sm">${wazuhCount} ativo(s)</strong></div>
        <div class="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200/80"><span class="text-emerald-700 block">Bitdefender XDR</span><strong class="text-emerald-900 text-sm">${bitdefCount} ativo(s)</strong></div>
        <div class="p-2 rounded-lg bg-indigo-50/70 border border-indigo-200/80"><span class="text-indigo-700 block">ISO 27001 / LGPD</span><strong class="text-indigo-900 text-sm">${grcPct}% mapeado</strong></div>
      </div>

      <!-- Paleta de Hardware + Modo Cabeamento -->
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

    <!-- Canvas Packet Tracer + Inspetor Lateral -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-8 xl:col-span-9 card-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
        <div class="px-3.5 py-2 bg-slate-900 text-slate-200 text-[11px] flex items-center justify-between flex-wrap gap-2">
          <span class="font-mono font-bold">TOPOLOGIA LOCAL: ${topoEscapeHtml(unit.name)} (${topoEscapeHtml(unit.id)})</span>
          <span class="text-slate-400">LEDs nos cards indicam saúde das portas físicas • Arraste ativos • Clique em ativo ou cabo para editar</span>
        </div>
        <div class="overflow-x-auto bg-slate-950/95">
          <div id="topo-canvas-stage" class="relative min-w-[860px] h-[520px]" style="background-image: radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px); background-size: 20px 20px;">
            <svg id="topo-svg-layer" class="absolute inset-0 w-full h-full pointer-events-auto" xmlns="http://www.w3.org/2000/svg">
              ${svgLinksHtml}
            </svg>
            ${nodesHtml}
          </div>
        </div>
      </div>

      <div class="lg:col-span-4 xl:col-span-3 card-white rounded-xl p-4 border border-slate-200 shadow-2xs">
        ${inspectorHtml}
      </div>
    </div>
  `;

  targets.forEach(t => { t.innerHTML = markup; });
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons();
  }
}

function openGlobalTopologyView() {
  NetworkTopologyState.viewMode = "global";
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.linkMode = false;
  NetworkTopologyState.linkSourceId = null;
  renderNetworkTopologyWorkspace();
}

function drillDownTopologyUnit(unitId) {
  NetworkTopologyState.viewMode = "unit";
  NetworkTopologyState.activeUnitId = unitId;
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.linkMode = false;
  NetworkTopologyState.linkSourceId = null;
  renderNetworkTopologyWorkspace();
}

function selectTopologyUnit(unitId) {
  drillDownTopologyUnit(unitId);
}

function addTopologyNode(typeKey) {
  const def = TOPOLOGY_NODE_TYPES[typeKey] || TOPOLOGY_NODE_TYPES.endpoint;
  const { map } = getActiveTopologyMap();
  const id = `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const offset = (map.nodes.length % 5) * 28;
  const newNode = {
    id,
    type: typeKey,
    name: `${def.short} ${map.nodes.length + 1}`,
    ip: def.defaultIp,
    mac: "00:00:00:00:00:00",
    model: def.defaultModel,
    hardwareClass: def.hardwareClass || "Ativo de Rede",
    operationMode: def.defaultMode,
    vlan: def.defaultVlan,
    poePort: ["ap", "cftv", "catraca"].includes(typeKey) ? "Porta PoE+" : "",
    serialNumber: "",
    licenseExpiry: "2027-12-31",
    techOwner: "Manoel Martins",
    status: "Online",
    x: 80 + offset,
    y: 80 + offset,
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
  const nodeEl = document.getElementById(`topo-node-${nodeId}`);
  if (prop === "name" && nodeEl) {
    const nameDiv = nodeEl.querySelector(".text-slate-900");
    if (nameDiv) nameDiv.textContent = value;
  } else if (prop === "ip" && nodeEl) {
    const ipDiv = nodeEl.querySelector(".font-mono");
    if (ipDiv) ipDiv.textContent = value || "—";
  } else if (["status", "zabbix", "wazuh", "bitdefender", "vlan", "operationMode"].includes(prop)) {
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
        saveTopologyMaps();
      }
      NetworkTopologyState.linkSourceId = null;
      renderNetworkTopologyWorkspace();
    }
    return;
  }
  NetworkTopologyState.selectedNodeId = nodeId;
  NetworkTopologyState.selectedLinkId = null;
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
  if (NetworkTopologyState.linkMode || event.button !== 0) return;
  const stage = event.currentTarget.closest("#topo-canvas-stage");
  const { map } = getActiveTopologyMap();
  const node = map.nodes.find(n => n.id === nodeId);
  if (!stage || !node) return;
  const rect = stage.getBoundingClientRect();
  NetworkTopologyState.draggingNodeId = nodeId;
  NetworkTopologyState.dragOffsetX = event.clientX - rect.left - node.x;
  NetworkTopologyState.dragOffsetY = event.clientY - rect.top - node.y;

  const onMove = (mv) => {
    if (!NetworkTopologyState.draggingNodeId) return;
    const nx = Math.max(8, Math.min(stage.clientWidth - 162, Math.round(mv.clientX - rect.left - NetworkTopologyState.dragOffsetX)));
    const ny = Math.max(8, Math.min(stage.clientHeight - 86, Math.round(mv.clientY - rect.top - NetworkTopologyState.dragOffsetY)));
    node.x = nx;
    node.y = ny;
    const el = stage.querySelector(`[data-node-id="${nodeId}"]`);
    if (el) {
      el.style.left = `${nx}px`;
      el.style.top = `${ny}px`;
    }
    const svg = stage.querySelector("#topo-svg-layer");
    if (svg) svg.innerHTML = buildTopologySvgMarkup(map, true);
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
    <p>Relatório executivo global da arquitetura multinível da <strong>AC Engenharia</strong>, consolidando a <strong>Matriz</strong> e todas as <strong>Obras</strong> ativas interligadas via <strong>VPN WireGuard</strong>, com links dedicados (Infotec/Netis), roteadores MikroTik (ex.: RB3011), switches gerenciáveis PoE, servidores físicos (Dell PowerEdge R420), Máquinas Virtuais, Storage NAS, APs em modo bridge puro e observabilidade <strong>Zabbix NOC + Wazuh SIEM + Bitdefender GravityZone</strong>.</p>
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

  const diagramSvg = `
    <div style="border:1px solid #cbd5e1;border-radius:6px;background:#0f172a;padding:8px;margin:8px 0 14px 0;page-break-inside:avoid;">
      <svg viewBox="0 0 860 510" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
        ${buildTopologySvgMarkup(map, false)}
        ${svgNodesMarkup}
      </svg>
    </div>
  `;

  const rowsHtml = map.nodes.map((n, i) => `
    <tr>
      <td style="text-align:center;font-weight:700;">${String(i + 1).padStart(2, "0")}</td>
      <td><strong>${topoEscapeHtml(n.name)}</strong><br/><span style="font-size:7pt;color:#475569;">${topoEscapeHtml(n.model)} • ${topoEscapeHtml(n.operationMode || "")}</span></td>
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
