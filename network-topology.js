/**
 * network-topology.js - Dashboard Interativo de Arquitetura de Redes & Topologia (Estilo Cisco Packet Tracer)
 * AC Engenharia - SGSI & CyberGRC Enterprise Platform
 * Escopo: Matriz e Obras (zero menções a "canteiros")
 * Padrão: Link Dedicado (ex.: Infotec) -> Transporte Matriz/Obra (WireGuard) -> MikroTik -> Switch Gerenciável PoE ->
 *         Cabeamento CAT5e/CAT6 -> Access Points (Modo Bridge) + 4 VLANs (Corporativa, Visitantes, CFTV, Catracas)
 * Observabilidade: Zabbix NOC + Wazuh SIEM + Bitdefender GravityZone XDR/EDR
 * GRC: Cláusulas ISO/IEC 27001:2022 + LGPD + Evidências Probatórias por nó e por conexão
 */

const TOPOLOGY_STORAGE_KEY = "AC_ENGENHARIA_TOPOLOGY_V2";

const TOPOLOGY_NODE_TYPES = {
  isp: {
    label: "Link Dedicado / ISP",
    short: "Link Dedicado",
    icon: "globe",
    bg: "#fff7ed",
    border: "#ea580c",
    text: "#9a3412",
    defaultModel: "Infotec Link Dedicado Fibra",
    defaultMode: "Entrada WAN / BGP / IP Fixo",
    defaultVlan: "WAN / Internet",
    defaultIp: "200.140.x.x/30",
    defaultIso: "ISO 27001 A.8.20 (Segurança de Redes)",
    defaultLgpd: "LGPD Art. 46 (Segurança Técnica)"
  },
  transporte: {
    label: "Transporte Matriz ↔ Obra",
    short: "Transporte",
    icon: "arrow-left-right",
    bg: "#f0f9ff",
    border: "#0284c7",
    text: "#075985",
    defaultModel: "Enlace L2 / Túnel VPN WireGuard",
    defaultMode: "Transporte Criptografado Site-to-Site",
    defaultVlan: "VPN WireGuard",
    defaultIp: "10.200.0.0/24",
    defaultIso: "ISO 27001 A.8.24 (Criptografia em Trânsito)",
    defaultLgpd: "LGPD Art. 46 (Sigilo no Transporte)"
  },
  mikrotik: {
    label: "MikroTik (Borda / Provedor)",
    short: "MikroTik",
    icon: "router",
    bg: "#ecfeff",
    border: "#0891b2",
    text: "#155e75",
    defaultModel: "MikroTik RouterOS v7 (WireGuard)",
    defaultMode: "Roteador de Borda / Firewall / WireGuard",
    defaultVlan: "Trunk (Corp/Vis/CFTV/Catracas)",
    defaultIp: "10.10.0.1/24",
    defaultIso: "ISO 27001 A.8.20 & A.8.22 (Segregação)",
    defaultLgpd: "LGPD Art. 46 (Controle de Perímetro)"
  },
  switch_poe: {
    label: "Switch Gerenciável PoE",
    short: "Switch PoE",
    icon: "network",
    bg: "#eff6ff",
    border: "#004b93",
    text: "#00356b",
    defaultModel: "Switch Gerenciável PoE+ 24P 802.1Q",
    defaultMode: "L2/L3 Gerenciável PoE+ (802.1Q)",
    defaultVlan: "Trunk 802.1Q (4 VLANs)",
    defaultIp: "10.10.0.2/24",
    defaultIso: "ISO 27001 A.8.22 (Segregação de Redes)",
    defaultLgpd: "LGPD Art. 46 (Isolamento de Segmentos)"
  },
  ap: {
    label: "Access Point (Modo Bridge)",
    short: "AP Bridge",
    icon: "wifi",
    bg: "#fefce8",
    border: "#ca8a04",
    text: "#854d0e",
    defaultModel: "Access Point PoE Dual-Band",
    defaultMode: "Modo Bridge (Estrito — Sem NAT)",
    defaultVlan: "VLAN Corporativa + VLAN Visitantes",
    defaultIp: "10.10.10.20/24",
    defaultIso: "ISO 27001 A.8.20 & A.8.22 (Wi-Fi Isolado)",
    defaultLgpd: "LGPD Art. 46 (Segregação Visitantes)"
  },
  server: {
    label: "Servidor / NOC / SIEM",
    short: "Servidor",
    icon: "server",
    bg: "#eef2ff",
    border: "#4f46e5",
    text: "#312e81",
    defaultModel: "Servidor Zabbix NOC + Wazuh SIEM + AD",
    defaultMode: "Hypervisor / Serviços Críticos",
    defaultVlan: "VLAN Corporativa",
    defaultIp: "10.10.10.5/24",
    defaultIso: "ISO 27001 A.8.16 (Monitoramento)",
    defaultLgpd: "LGPD Art. 37 & Art. 46 (Logs e RoPA)"
  },
  cftv: {
    label: "CFTV / NVR / Câmera PoE",
    short: "CFTV / NVR",
    icon: "video",
    bg: "#f5f3ff",
    border: "#7c3aed",
    text: "#4c1d95",
    defaultModel: "NVR Dedicado + Câmeras IP PoE",
    defaultMode: "Monitoramento Físico Isolado (PoE)",
    defaultVlan: "VLAN CFTV",
    defaultIp: "10.10.30.10/24",
    defaultIso: "ISO 27001 A.7.4 (Monitoramento Físico)",
    defaultLgpd: "LGPD Art. 7º (Segurança Patrimonial)"
  },
  catraca: {
    label: "Catraca Facial (NR-18)",
    short: "Catraca",
    icon: "scan-face",
    bg: "#ecfdf5",
    border: "#059669",
    text: "#065f46",
    defaultModel: "Catraca Biométrica Facial PoE/ISAPI",
    defaultMode: "Controle de Acesso Biométrico Isolado",
    defaultVlan: "VLAN Catracas",
    defaultIp: "10.10.40.10/24",
    defaultIso: "ISO 27001 A.7.2 (Entrada Física)",
    defaultLgpd: "LGPD Art. 11 (Dado Biométrico Sensível)"
  },
  endpoint: {
    label: "Estação / Notebook (XDR)",
    short: "Endpoint",
    icon: "laptop",
    bg: "#f8fafc",
    border: "#475569",
    text: "#1e293b",
    defaultModel: "Notebook Engenharia (Bitdefender XDR)",
    defaultMode: "Endpoint Gerenciado (BitLocker + XDR)",
    defaultVlan: "VLAN Corporativa",
    defaultIp: "10.10.10.50/24",
    defaultIso: "ISO 27001 A.8.1 & A.8.7 (Anti-Malware)",
    defaultLgpd: "LGPD Art. 46 (Proteção de Estações)"
  }
};

const TOPOLOGY_LINK_TYPES = {
  wan: { label: "Link Dedicado / ISP", color: "#ea580c", dash: "", defaultMedia: "Fibra Óptica Monomodo" },
  wireguard: { label: "Transporte WireGuard", color: "#0891b2", dash: "8,4", defaultMedia: "Túnel VPN WireGuard (Criptografado)" },
  trunk_poe: { label: "Trunk 802.1Q / PoE+", color: "#334155", dash: "", defaultMedia: "CAT6 (Gigabit PoE+)" },
  corp: { label: "VLAN Corporativa", color: "#2563eb", dash: "", defaultMedia: "CAT6 (Gigabit)" },
  visitantes: { label: "VLAN Visitantes (Bridge)", color: "#d97706", dash: "6,4", defaultMedia: "CAT6 (Gigabit PoE+)" },
  cftv: { label: "VLAN CFTV (PoE)", color: "#7c3aed", dash: "", defaultMedia: "CAT5e/CAT6 (PoE)" },
  catracas: { label: "VLAN Catracas (PoE)", color: "#059669", dash: "", defaultMedia: "CAT6 (PoE Isolado)" }
};

const TOPOLOGY_MEDIA_OPTIONS = [
  "CAT6 (Gigabit PoE+)",
  "CAT5e (Fast/Gigabit)",
  "Fibra Óptica Monomodo",
  "Túnel VPN WireGuard (Criptografado)",
  "Rádio / Enlace Ponto-a-Ponto",
  "Wi-Fi Corporativo (802.1X)"
];

const NetworkTopologyState = {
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
        { id: "n_infotec", type: "isp", name: "Link Dedicado Infotec (Matriz)", ip: "200.140.10.1/30", mac: "00:1B:44:11:3A:B7", model: "Infotec Fibra Dedicada 1 Gbps", operationMode: "Entrada WAN Principal (IP Fixo)", vlan: "WAN / Internet", poePort: "N/A (Fibra SFP)", serialNumber: "INF-MTZ-001", licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 95, y: 40, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.20 (Segurança de Redes)", lgpdClause: "LGPD Art. 46 (Disponibilidade)", evidenceRef: "MOD-SEC-01 / Contrato Infotec" },
        { id: "n_isp2", type: "isp", name: "Link Redundância Failover", ip: "189.45.20.1/30", mac: "00:1B:44:22:9C:10", model: "Fibra Secundária / Starlink", operationMode: "WAN 2 Backup Automático", vlan: "WAN / Internet", poePort: "N/A (eth2)", serialNumber: "BCK-MTZ-002", licenseExpiry: "2027-06-30", techOwner: "Manoel Martins", status: "Online", x: 485, y: 40, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.14 (Redundância)", lgpdClause: "LGPD Art. 46 (Continuidade)", evidenceRef: "MOD-SEC-07 (DRP)" },
        { id: "n_mk", type: "mikrotik", name: "MikroTik Core (WireGuard Hub)", ip: "10.0.0.1/24", mac: "D4:CA:6D:A1:00:01", model: "MikroTik CCR2004 (RouterOS v7)", operationMode: "Hub VPN WireGuard + Firewall L3", vlan: "Trunk (Corp/Vis/CFTV/Catracas)", poePort: "SFP+1 Uplink", serialNumber: "MK-CCR-2026-01", licenseExpiry: "RouterOS L6 Perpétua", techOwner: "Manoel Martins", status: "Online", x: 290, y: 135, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.20 & A.8.24 (WireGuard)", lgpdClause: "LGPD Art. 46 (Perímetro Criptografado)", evidenceRef: "MOD-SEC-01 (Hardening MikroTik)" },
        { id: "n_sw", type: "switch_poe", name: "Switch Core Gerenciável PoE+", ip: "10.0.0.2/24", mac: "74:4D:28:B2:00:02", model: "Switch L2/L3 Gerenciável PoE+ 24P", operationMode: "802.1Q VLAN Trunk + PoE+ Ativo", vlan: "Trunk 802.1Q (4 VLANs)", poePort: "Portas 01–20 PoE+ (240W)", serialNumber: "SW-POE-MTZ-01", licenseExpiry: "2028-12-31", techOwner: "Manoel Martins", status: "Online", x: 290, y: 245, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.22 (Segregação de Redes)", lgpdClause: "LGPD Art. 46 (Isolamento VLAN)", evidenceRef: "MOD-SEC-01 (Matriz de VLANs)" },
        { id: "n_srv", type: "server", name: "Servidores NOC / SIEM / ERP", ip: "10.0.10.5/24", mac: "3C:EC:EF:10:00:05", model: "Zabbix NOC + Wazuh SIEM + AD + Sienge", operationMode: "Cluster Monitoramento & Core", vlan: "VLAN Corporativa", poePort: "Portas 01–02 (LACP)", serialNumber: "SRV-CORE-01", licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 45, y: 375, zabbix: true, wazuh: true, bitdefender: true, isoClause: "ISO 27001 A.8.16 (Monitoramento)", lgpdClause: "LGPD Art. 37 & Art. 46 (Logs)", evidenceRef: "MOD-SEC-04 (Wazuh/Zabbix)" },
        { id: "n_ap", type: "ap", name: "APs Wi-Fi Matriz (Modo Bridge)", ip: "10.0.10.20/24", mac: "F4:92:BF:44:10:20", model: "Access Point PoE Dual-Band", operationMode: "Modo Bridge (Estrito — Sem NAT)", vlan: "VLAN Corporativa + VLAN Visitantes", poePort: "Portas 03–06 PoE+", serialNumber: "AP-MTZ-01", licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 215, y: 375, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.22 (Wi-Fi Visitantes Isolado)", lgpdClause: "LGPD Art. 46 (Segregação Wireless)", evidenceRef: "MOD-SEC-01 (Política Wi-Fi)" },
        { id: "n_cftv", type: "cftv", name: "NVR & Câmeras Matriz (PoE)", ip: "10.0.30.10/24", mac: "C0:56:E3:30:00:10", model: "NVR 16CH + Câmeras IP PoE", operationMode: "VLAN CFTV Isolada (Sem Internet)", vlan: "VLAN CFTV", poePort: "Portas 07–14 PoE+", serialNumber: "NVR-MTZ-01", licenseExpiry: "2028-01-15", techOwner: "Manoel Martins", status: "Online", x: 385, y: 375, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.7.4 (Segurança Física)", lgpdClause: "LGPD Art. 7º (Segurança Patrimonial)", evidenceRef: "MOD-OBR-01 (CFTV)" },
        { id: "n_ep", type: "endpoint", name: "Estações Engenharia / BIM", ip: "10.0.10.50/24", mac: "A4:BB:6D:50:11:22", model: "Workstations (Bitdefender GravityZone)", operationMode: "Endpoint XDR/EDR + BitLocker", vlan: "VLAN Corporativa", poePort: "Portas 15–20 (CAT6)", serialNumber: "WKS-BIM-LOTE", licenseExpiry: "2027-08-31", techOwner: "Manoel Martins", status: "Online", x: 555, y: 375, zabbix: false, wazuh: true, bitdefender: true, isoClause: "ISO 27001 A.8.1 & A.8.7 (EDR/XDR)", lgpdClause: "LGPD Art. 46 (Proteção Endpoints)", evidenceRef: "MOD-SEC-04 (Bitdefender)" }
      ],
      links: [
        { id: "l1", from: "n_infotec", to: "n_mk", type: "wan", media: "Fibra Óptica Monomodo", ports: "SFP Infotec → sfp-sfpplus1", isoClause: "ISO 27001 A.8.20", evidenceRef: "SLA Infotec" },
        { id: "l2", from: "n_isp2", to: "n_mk", type: "wan", media: "Fibra Óptica Monomodo", ports: "ONT Backup → eth2 (Failover)", isoClause: "ISO 27001 A.8.14", evidenceRef: "Teste Failover" },
        { id: "l3", from: "n_mk", to: "n_sw", type: "trunk_poe", media: "CAT6 (Gigabit PoE+)", ports: "eth3 Trunk → Porta 24 Uplink", isoClause: "ISO 27001 A.8.22", evidenceRef: "Config 802.1Q" },
        { id: "l4", from: "n_sw", to: "n_srv", type: "corp", media: "CAT6 (Gigabit)", ports: "Portas 01–02 → NICs Servidor", isoClause: "ISO 27001 A.8.16", evidenceRef: "Zabbix + Wazuh" },
        { id: "l5", from: "n_sw", to: "n_ap", type: "visitantes", media: "CAT6 (Gigabit PoE+)", ports: "Portas 03–06 PoE+ → APs (Bridge)", isoClause: "ISO 27001 A.8.22", evidenceRef: "AP Modo Bridge" },
        { id: "l6", from: "n_sw", to: "n_cftv", type: "cftv", media: "CAT5e/CAT6 (PoE)", ports: "Portas 07–14 PoE+ → NVR/Câmeras", isoClause: "ISO 27001 A.7.4", evidenceRef: "VLAN CFTV" },
        { id: "l7", from: "n_sw", to: "n_ep", type: "corp", media: "CAT6 (Gigabit)", ports: "Portas 15–20 → Estações BIM", isoClause: "ISO 27001 A.8.7", evidenceRef: "Bitdefender XDR" }
      ]
    };
  }

  // Fluxo Obrigatório para Obra:
  // Link Dedicado Infotec (Matriz) -> Transporte Matriz->Obra -> MikroTik do Provedor na Ponta -> Switch Gerenciável PoE -> CAT5/CAT6 -> APs em Modo Bridge + CFTV + Catracas + Endpoints
  return {
    nodes: [
      { id: "n_infotec", type: "isp", name: "Link Dedicado Infotec (Matriz)", ip: "200.140.10.1/30", mac: "00:1B:44:11:3A:B7", model: "Entrada Link Dedicado Infotec", operationMode: "Entrada Principal na Matriz", vlan: "WAN / Internet", poePort: "SFP Matriz", serialNumber: "INF-MTZ-001", licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 75, y: 35, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.20 (Conectividade)", lgpdClause: "LGPD Art. 46 (Segurança de Rede)", evidenceRef: "Contrato Infotec" },
      { id: "n_transp", type: "transporte", name: `Transporte Matriz → ${unitName.slice(0, 14)}`, ip: "10.200.0.0/24", mac: "WG-TUNNEL-L3", model: "Transporte Dados + VPN WireGuard", operationMode: "Túnel Criptografado Matriz ↔ Obra", vlan: "VPN WireGuard", poePort: "Interface wg0", serialNumber: `WG-${unit.id || "OBR"}`, licenseExpiry: "Contínuo", techOwner: "Manoel Martins", status: "Online", x: 300, y: 35, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.24 (Criptografia)", lgpdClause: "LGPD Art. 46 (Sigilo em Trânsito)", evidenceRef: "MOD-SEC-01 (Chaves WireGuard)" },
      { id: "n_mk_prov", type: "mikrotik", name: `MikroTik Provedor (${unit.id || "OBRA"})`, ip: "10.20.0.1/24", mac: "D4:CA:6D:88:20:01", model: "MikroTik RouterOS v7 (Ponta Obra)", operationMode: "Roteador de Borda + WireGuard Spoke", vlan: "Trunk (Corp/Vis/CFTV/Catracas)", poePort: "eth1 WAN / eth2 Trunk", serialNumber: `MK-${unit.id || "OBR"}-01`, licenseExpiry: "RouterOS L4 Perpétua", techOwner: "Manoel Martins", status: "Online", x: 525, y: 35, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.20 & A.8.22", lgpdClause: "LGPD Art. 46 (Firewall de Borda)", evidenceRef: "MOD-OBR-01 (Mobilização TI)" },
      { id: "n_sw", type: "switch_poe", name: "Switch Gerenciável PoE+ Obra", ip: "10.20.0.2/24", mac: "74:4D:28:99:20:02", model: "Switch Gerenciável PoE+ 16P 802.1Q", operationMode: "Distribuição 802.1Q + Alimentação PoE+", vlan: "Trunk 802.1Q (4 VLANs)", poePort: "Portas 01–14 PoE+ (150W)", serialNumber: `SW-${unit.id || "OBR"}-01`, licenseExpiry: "2028-06-30", techOwner: "Manoel Martins", status: "Online", x: 300, y: 185, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.8.22 (Segmentação VLAN)", lgpdClause: "LGPD Art. 46 (Isolamento Lógico)", evidenceRef: "MOD-OBR-01 (Switch PoE)" },
      { id: "n_ap", type: "ap", name: "AP Wi-Fi Obra (Modo Bridge)", ip: "10.20.10.20/24", mac: "F4:92:BF:77:20:20", model: "Access Point PoE Dual-Band", operationMode: "Modo Bridge (Estrito — Sem NAT)", vlan: "VLAN Corporativa + VLAN Visitantes", poePort: "Porta 04 PoE+ (CAT6)", serialNumber: `AP-${unit.id || "OBR"}-01`, licenseExpiry: "2027-12-31", techOwner: "Manoel Martins", status: "Online", x: 50, y: 355, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.8.20 & A.8.22", lgpdClause: "LGPD Art. 46 (Visitantes Isolados)", evidenceRef: "Config AP Modo Bridge" },
      { id: "n_ep", type: "endpoint", name: "Notebooks Engenharia Obra", ip: "10.20.10.50/24", mac: "A4:BB:6D:20:50:11", model: "Notebook (Bitdefender GravityZone)", operationMode: "Endpoint XDR/EDR + Wazuh + BitLocker", vlan: "VLAN Corporativa", poePort: "Portas 01–03 (CAT6)", serialNumber: `NB-${unit.id || "OBR"}-01`, licenseExpiry: "2027-08-31", techOwner: "Manoel Martins", status: "Online", x: 215, y: 355, zabbix: false, wazuh: true, bitdefender: true, isoClause: "ISO 27001 A.8.1 & A.8.7 (EDR/XDR)", lgpdClause: "LGPD Art. 46 (Proteção Campo)", evidenceRef: "MOD-USR-01 / Bitdefender" },
      { id: "n_cftv", type: "cftv", name: "Câmeras CFTV / NVR (PoE)", ip: "10.20.30.10/24", mac: "C0:56:E3:20:30:10", model: "NVR Obra + Câmeras IP PoE", operationMode: "VLAN CFTV Isolada (PoE+)", vlan: "VLAN CFTV", poePort: "Portas 05–10 PoE+ (CAT5e/CAT6)", serialNumber: `CFTV-${unit.id || "OBR"}`, licenseExpiry: "2028-01-15", techOwner: "Manoel Martins", status: "Online", x: 385, y: 355, zabbix: true, wazuh: false, bitdefender: false, isoClause: "ISO 27001 A.7.4 (Monitoramento Físico)", lgpdClause: "LGPD Art. 7º (Segurança Obra)", evidenceRef: "MOD-OBR-01 (CFTV)" },
      { id: "n_cat", type: "catraca", name: "Catraca Facial (NR-18)", ip: "10.20.40.10/24", mac: "E8:AB:FA:20:40:10", model: "Catraca Biométrica Facial ISAPI", operationMode: "VLAN Catracas Isolada (Expurgo Habite-se)", vlan: "VLAN Catracas", poePort: "Porta 11 PoE+ (CAT6)", serialNumber: `CAT-${unit.id || "OBR"}-01`, licenseExpiry: "2027-11-30", techOwner: "Manoel Martins", status: "Online", x: 555, y: 355, zabbix: true, wazuh: true, bitdefender: false, isoClause: "ISO 27001 A.7.2 (Controle Físico)", lgpdClause: "LGPD Art. 11 (Biometria Sensível)", evidenceRef: "MOD-OBR-02 (Expurgo Facial)" }
    ],
    links: [
      { id: "l1", from: "n_infotec", to: "n_transp", type: "wan", media: "Fibra Óptica Monomodo", ports: "Infotec Matriz → Túnel WireGuard", isoClause: "ISO 27001 A.8.20", evidenceRef: "Contrato Infotec" },
      { id: "l2", from: "n_transp", to: "n_mk_prov", type: "wireguard", media: "Túnel VPN WireGuard (Criptografado)", ports: "wg0 Matriz → eth1 MikroTik Ponta", isoClause: "ISO 27001 A.8.24", evidenceRef: "Handshake WireGuard" },
      { id: "l3", from: "n_mk_prov", to: "n_sw", type: "trunk_poe", media: "CAT6 (Gigabit PoE+)", ports: "eth2 Trunk → Porta 16 Uplink", isoClause: "ISO 27001 A.8.22", evidenceRef: "Trunk 4 VLANs" },
      { id: "l4", from: "n_sw", to: "n_ap", type: "visitantes", media: "CAT6 (Gigabit PoE+)", ports: "Porta 04 PoE+ → eth0 AP (Bridge)", isoClause: "ISO 27001 A.8.22", evidenceRef: "AP Modo Bridge" },
      { id: "l5", from: "n_sw", to: "n_ep", type: "corp", media: "CAT6 (Gigabit)", ports: "Portas 01–03 → Estações Obra", isoClause: "ISO 27001 A.8.7", evidenceRef: "Bitdefender XDR" },
      { id: "l6", from: "n_sw", to: "n_cftv", type: "cftv", media: "CAT5e (Fast/Gigabit)", ports: "Portas 05–10 PoE+ → Câmeras/NVR", isoClause: "ISO 27001 A.7.4", evidenceRef: "VLAN CFTV" },
      { id: "l7", from: "n_sw", to: "n_cat", type: "catracas", media: "CAT6 (Gigabit PoE+)", ports: "Porta 11 PoE+ → Catraca Facial", isoClause: "ISO 27001 A.7.2 / LGPD Art. 11", evidenceRef: "MOD-OBR-02" }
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

function buildTopologySvgMarkup(map, interactive = true) {
  return map.links.map(lk => {
    const src = map.nodes.find(n => n.id === lk.from);
    const dst = map.nodes.find(n => n.id === lk.to);
    if (!src || !dst) return "";
    const def = TOPOLOGY_LINK_TYPES[lk.type] || TOPOLOGY_LINK_TYPES.trunk_poe;
    const isSel = interactive && lk.id === NetworkTopologyState.selectedLinkId;
    const x1 = src.x + 76;
    const y1 = src.y + 38;
    const x2 = dst.x + 76;
    const y2 = dst.y + 38;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const shortMedia = (lk.media || def.defaultMedia || "CAT6").split(" ")[0];
    const badgeText = `${def.label.slice(0, 14)} • ${shortMedia}`;
    return `
      <g ${interactive ? `class="cursor-pointer" onclick="selectTopologyLink(event, '${lk.id}')"` : ""}>
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${isSel ? '#facc15' : def.color}" stroke-width="${isSel ? '4.2' : '2.8'}" ${def.dash ? `stroke-dasharray="${def.dash}"` : ""} stroke-linecap="round" />
        ${interactive ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="16" />` : ""}
        <rect x="${mx - 62}" y="${my - 10}" width="124" height="20" rx="4" fill="#0f172a" fill-opacity="0.94" stroke="${isSel ? '#facc15' : def.color}" stroke-width="${isSel ? '1.8' : '1'}" />
        <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#f8fafc" font-size="8" font-weight="700" font-family="sans-serif">${topoEscapeHtml(badgeText)}</text>
      </g>
    `;
  }).join("");
}

function renderNetworkTopologyWorkspace() {
  const targets = [
    document.getElementById("module-topology-workspace"),
    document.getElementById("secops-topology-workspace")
  ].filter(Boolean);
  if (targets.length === 0) return;

  const units = getTopologyUnits();
  const { unit, map } = getActiveTopologyMap();
  const selectedNode = map.nodes.find(n => n.id === NetworkTopologyState.selectedNodeId) || null;
  const selectedLink = map.links.find(l => l.id === NetworkTopologyState.selectedLinkId) || null;

  const zabbixCount = map.nodes.filter(n => n.zabbix).length;
  const wazuhCount = map.nodes.filter(n => n.wazuh).length;
  const bitdefCount = map.nodes.filter(n => n.bitdefender).length;
  const grcMappedCount = map.nodes.filter(n => n.isoClause && n.lgpdClause).length;
  const grcPct = map.nodes.length > 0 ? Math.round((grcMappedCount / map.nodes.length) * 100) : 0;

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

  const mediaOptionsHtml = TOPOLOGY_MEDIA_OPTIONS.map(m => `
    <option value="${topoEscapeHtml(m)}" ${NetworkTopologyState.activeMediaType === m ? "selected" : ""}>${topoEscapeHtml(m)}</option>
  `).join("");

  const svgLinksHtml = buildTopologySvgMarkup(map, true);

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
        style="left:${n.x}px; top:${n.y}px; width:154px; background:${def.bg}; border-color:${isLinkSrc ? '#10b981' : isSelected ? '#004b93' : def.border};"
        class="absolute select-none rounded-xl border-2 p-2 shadow-sm cursor-grab active:cursor-grabbing transition-shadow ${isSelected ? 'ring-2 ring-[#004b93]/40 shadow-md z-20' : 'z-10'} ${isLinkSrc ? 'ring-2 ring-emerald-400' : ''}"
      >
        <div class="flex items-center justify-between gap-1 mb-0.5">
          <span class="inline-flex items-center gap-1 text-[9.5px] font-extrabold uppercase tracking-tight" style="color:${def.text};">
            <i data-lucide="${def.icon}" class="w-3.5 h-3.5 shrink-0"></i>
            <span class="truncate">${topoEscapeHtml(def.short)}</span>
          </span>
          <span class="w-2 h-2 rounded-full ${statusDot} shrink-0" title="Status: ${topoEscapeHtml(n.status || 'Online')}"></span>
        </div>
        <div class="text-[11px] font-bold text-slate-900 truncate leading-tight" title="${topoEscapeHtml(n.name)}">${topoEscapeHtml(n.name)}</div>
        <div class="text-[9px] font-mono text-slate-600 truncate mt-0.5">${topoEscapeHtml(n.ip || "—")}</div>
        ${n.type === "ap" ? `<div class="text-[8.5px] font-bold text-amber-800 bg-amber-100/90 px-1.5 py-0.2 rounded mt-0.5 truncate">Modo Bridge Estrito</div>` : ""}
        <div class="flex items-center gap-1 mt-1 flex-wrap">
          ${n.zabbix ? `<span class="px-1 rounded bg-rose-100 text-rose-800 text-[8px] font-bold">Zabbix</span>` : ""}
          ${n.wazuh ? `<span class="px-1 rounded bg-blue-100 text-blue-800 text-[8px] font-bold">Wazuh</span>` : ""}
          ${n.bitdefender ? `<span class="px-1 rounded bg-emerald-100 text-emerald-800 text-[8px] font-bold">Bitdefender</span>` : ""}
          ${n.isoClause ? `<span class="px-1 rounded bg-indigo-100 text-indigo-800 text-[8px] font-bold">ISO/LGPD</span>` : ""}
        </div>
      </div>
    `;
  }).join("");

  let inspectorHtml = "";
  if (selectedNode) {
    inspectorHtml = `
      <div class="space-y-2.5 text-xs max-h-[540px] overflow-y-auto pr-1">
        <div class="flex items-center justify-between pb-2 border-b border-slate-200 sticky top-0 bg-white z-10">
          <span class="font-bold text-slate-900 flex items-center gap-1.5"><i data-lucide="cpu" class="w-3.5 h-3.5 text-[#004b93]"></i> Especificação do Ativo</span>
          <button type="button" onclick="deleteTopologyNode('${selectedNode.id}')" class="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer">Excluir</button>
        </div>
        <div class="grid grid-cols-1 gap-2">
          <div>
            <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Nome / Hostname *</label>
            <input type="text" value="${topoEscapeHtml(selectedNode.name)}" oninput="updateTopologyNodeProp('${selectedNode.id}', 'name', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs" />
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
            <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Modo de Operação (ex.: Bridge / WireGuard)</label>
            <input type="text" value="${topoEscapeHtml(selectedNode.operationMode || '')}" oninput="updateTopologyNodeProp('${selectedNode.id}', 'operationMode', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs" />
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">VLAN de Segmentação</label>
              <select onchange="updateTopologyNodeProp('${selectedNode.id}', 'vlan', this.value)" class="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-[11px]">
                ${["VLAN Corporativa", "VLAN Visitantes", "VLAN CFTV", "VLAN Catracas", "VLAN Corporativa + VLAN Visitantes", "Trunk 802.1Q (4 VLANs)", "VPN WireGuard", "WAN / Internet"].map(v => `<option value="${v}" ${selectedNode.vlan === v ? "selected" : ""}>${v}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Portas PoE Utilizadas</label>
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
          <div class="grid grid-cols-2 gap-1.5">
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Responsável Técnico</label>
              <input type="text" value="${topoEscapeHtml(selectedNode.techOwner || '')}" placeholder="Manoel Martins" oninput="updateTopologyNodeProp('${selectedNode.id}', 'techOwner', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-[11px]" />
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Status NOC</label>
              <select onchange="updateTopologyNodeProp('${selectedNode.id}', 'status', this.value)" class="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-[11px]">
                <option value="Online" ${selectedNode.status === "Online" ? "selected" : ""}>Online</option>
                <option value="Alerta" ${selectedNode.status === "Alerta" ? "selected" : ""}>Alerta</option>
                <option value="Offline" ${selectedNode.status === "Offline" ? "selected" : ""}>Offline</option>
              </select>
            </div>
          </div>
          <div class="pt-1.5 border-t border-slate-200 space-y-1">
            <span class="block text-[10px] font-bold text-slate-700 uppercase">Pilha SecOps & NOC</span>
            <label class="flex items-center gap-1.5 cursor-pointer text-[11px]"><input type="checkbox" ${selectedNode.zabbix ? "checked" : ""} onchange="updateTopologyNodeProp('${selectedNode.id}', 'zabbix', this.checked)" /><span><strong>Zabbix NOC</strong> (Disponibilidade & Tráfego)</span></label>
            <label class="flex items-center gap-1.5 cursor-pointer text-[11px]"><input type="checkbox" ${selectedNode.wazuh ? "checked" : ""} onchange="updateTopologyNodeProp('${selectedNode.id}', 'wazuh', this.checked)" /><span><strong>Wazuh SIEM</strong> (Logs & Detecção)</span></label>
            <label class="flex items-center gap-1.5 cursor-pointer text-[11px]"><input type="checkbox" ${selectedNode.bitdefender ? "checked" : ""} onchange="updateTopologyNodeProp('${selectedNode.id}', 'bitdefender', this.checked)" /><span><strong>Bitdefender GravityZone</strong> (EDR/XDR)</span></label>
          </div>
          <div class="pt-1.5 border-t border-slate-200 space-y-1.5 bg-indigo-50/60 p-2 rounded-lg border border-indigo-100">
            <span class="block text-[10px] font-bold text-indigo-900 uppercase">GRC — Auditoria ISO 27001 & LGPD</span>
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
          <span class="font-bold text-slate-900 flex items-center gap-1.5"><i data-lucide="cable" class="w-3.5 h-3.5 text-[#004b93]"></i> Conexão / Cabeamento</span>
          <button type="button" onclick="removeTopologyLink('${selectedLink.id}')" class="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer">Remover Cabo</button>
        </div>
        <div class="p-2 rounded bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-800">
          ${topoEscapeHtml(srcNode?.name || "?")} ↔ ${topoEscapeHtml(dstNode?.name || "?")}
        </div>
        <div>
          <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Segmento / VLAN do Enlace</label>
          <select onchange="updateTopologyLinkProp('${selectedLink.id}', 'type', this.value)" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs">
            ${Object.entries(TOPOLOGY_LINK_TYPES).map(([k, v]) => `<option value="${k}" ${selectedLink.type === k ? "selected" : ""}>${topoEscapeHtml(v.label)}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="block text-[10px] font-semibold text-slate-600 mb-0.5">Meio Físico / Cabeamento (CAT5e / CAT6 / Fibra)</label>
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
        <p class="font-bold text-slate-700">Inspetor Técnico & GRC</p>
        <p class="text-[11px] leading-relaxed">Clique em qualquer <strong>ativo</strong> para editar IP, MAC Address, VLAN, portas PoE, nº de série, licenciamento, responsável, Zabbix/Wazuh/Bitdefender e cláusulas ISO 27001/LGPD.</p>
        <p class="text-[11px] leading-relaxed">Clique sobre qualquer <strong>cabo/conexão</strong> para especificar CAT5e/CAT6/Fibra/WireGuard, portas e evidências de auditoria.</p>
      </div>
    `;
  }

  const markup = `
    <!-- Cabeçalho & Seletor Matriz / Obras -->
    <div class="card-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
      <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-1.5">
              <i data-lucide="network" class="w-4 h-4 text-[#004b93]"></i>
              <span>Dashboard de Arquitetura de Redes & Topologia (Packet Tracer SGSI)</span>
            </h3>
            <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">Infotec → WireGuard → MikroTik → Switch PoE → CAT6 → AP Bridge</span>
          </div>
          <p class="text-[11px] text-slate-500 mt-0.5">Documentação interativa por <strong>Matriz</strong> e <strong>Obra</strong> com especificações técnicas completas, 4 VLANs (Corporativa, Visitantes, CFTV, Catracas), pilha <strong>Zabbix + Wazuh + Bitdefender</strong> e vínculo probatório <strong>ISO 27001 / LGPD</strong>.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <select id="topo-unit-selector" onchange="selectTopologyUnit(this.value)" class="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#004b93]">
            ${unitOptionsHtml}
          </select>
          <button type="button" onclick="resetTopologyToStandard()" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer" title="Restaurar fluxo padrão Infotec → WireGuard → MikroTik → Switch PoE → CAT6 → AP Bridge">
            <i data-lucide="sparkles" class="w-3.5 h-3.5 text-[#004b93]"></i>
            <span>Gerar Padrão AC</span>
          </button>
          <button type="button" onclick="exportTopologyJSON()" class="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <i data-lucide="download" class="w-3.5 h-3.5 text-slate-600"></i>
            <span>JSON</span>
          </button>
          <button type="button" onclick="exportTopologyReport()" class="px-3.5 py-1.5 rounded-lg bg-[#004b93] hover:bg-[#003d78] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs">
            <i data-lucide="file-check-2" class="w-3.5 h-3.5"></i>
            <span>Relatório Diretoria (A4 / PDF)</span>
          </button>
        </div>
      </div>

      <!-- KPIs SecOps, NOC & GRC -->
      <div class="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-100 text-[11px]">
        <div class="p-2 rounded-lg bg-slate-50 border border-slate-200/80"><span class="text-slate-500 block">Ativos Mapeados</span><strong class="text-slate-900 text-sm">${map.nodes.length}</strong></div>
        <div class="p-2 rounded-lg bg-slate-50 border border-slate-200/80"><span class="text-slate-500 block">Cabos / Enlaces</span><strong class="text-slate-900 text-sm">${map.links.length}</strong></div>
        <div class="p-2 rounded-lg bg-rose-50/70 border border-rose-200/80"><span class="text-rose-700 block">Zabbix NOC</span><strong class="text-rose-900 text-sm">${zabbixCount} ativo(s)</strong></div>
        <div class="p-2 rounded-lg bg-blue-50/70 border border-blue-200/80"><span class="text-blue-700 block">Wazuh SIEM</span><strong class="text-blue-900 text-sm">${wazuhCount} ativo(s)</strong></div>
        <div class="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200/80"><span class="text-emerald-700 block">Bitdefender XDR</span><strong class="text-emerald-900 text-sm">${bitdefCount} ativo(s)</strong></div>
        <div class="p-2 rounded-lg bg-indigo-50/70 border border-indigo-200/80"><span class="text-indigo-700 block">ISO 27001 / LGPD</span><strong class="text-indigo-900 text-sm">${grcPct}% mapeado</strong></div>
      </div>

      <!-- Paleta de Hardware + Modo Cabeamento -->
      <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="text-[10px] font-bold text-slate-500 uppercase mr-1">Adicionar:</span>
          ${paletteHtml}
        </div>
        <div class="flex items-center gap-1.5 flex-wrap">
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
          <span class="font-mono font-bold">TOPOLOGIA ATIVA: ${topoEscapeHtml(unit.name)} (${topoEscapeHtml(unit.id)})</span>
          <span class="text-slate-400">Arraste dispositivos • Clique em ativo ou cabo para editar especificações técnicas &amp; GRC</span>
        </div>
        <div class="overflow-x-auto bg-slate-950/95">
          <div id="topo-canvas-stage" class="relative min-w-[760px] h-[490px]" style="background-image: radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px); background-size: 20px 20px;">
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

function selectTopologyUnit(unitId) {
  NetworkTopologyState.activeUnitId = unitId;
  NetworkTopologyState.selectedNodeId = null;
  NetworkTopologyState.selectedLinkId = null;
  NetworkTopologyState.linkSourceId = null;
  renderNetworkTopologyWorkspace();
}

function addTopologyNode(typeKey) {
  const def = TOPOLOGY_NODE_TYPES[typeKey] || TOPOLOGY_NODE_TYPES.endpoint;
  const { map } = getActiveTopologyMap();
  const id = `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const offset = (map.nodes.length % 5) * 28;
  map.nodes.push({
    id,
    type: typeKey,
    name: `${def.short} ${map.nodes.length + 1}`,
    ip: def.defaultIp,
    mac: "00:00:00:00:00:00",
    model: def.defaultModel,
    operationMode: def.defaultMode,
    vlan: def.defaultVlan,
    poePort: typeKey === "ap" || typeKey === "cftv" || typeKey === "catraca" ? "Porta PoE+" : "",
    serialNumber: "",
    licenseExpiry: "2027-12-31",
    techOwner: "Manoel Martins",
    status: "Online",
    x: 80 + offset,
    y: 80 + offset,
    zabbix: typeKey !== "endpoint",
    wazuh: ["mikrotik", "switch_poe", "server", "endpoint", "catraca", "transporte"].includes(typeKey),
    bitdefender: ["server", "endpoint"].includes(typeKey),
    isoClause: def.defaultIso,
    lgpdClause: def.defaultLgpd,
    evidenceRef: "MOD-SEC-01"
  });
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
  } else if (["status", "zabbix", "wazuh", "bitdefender", "vlan"].includes(prop)) {
    renderNetworkTopologyWorkspace();
  }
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
  if (prop === "type" || prop === "media") {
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
    window.showToast(`Topologia padrão AC Engenharia (Infotec → WireGuard → MikroTik → Switch PoE → CAT6 → AP Bridge) gerada para ${unit.name}.`, "success");
  }
}

function exportTopologyJSON() {
  const { unit, map } = getActiveTopologyMap();
  const payload = {
    organization: "AC Engenharia LTDA",
    exportedAt: new Date().toISOString(),
    unit: { id: unit.id, name: unit.name },
    standard: "MikroTik WireGuard + Switch PoE + 4 VLANs + Zabbix NOC + Wazuh SIEM + Bitdefender GravityZone",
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

function exportTopologyReport() {
  const { unit, map } = getActiveTopologyMap();
  const zabbixPct = map.nodes.length ? Math.round((map.nodes.filter(n => n.zabbix).length / map.nodes.length) * 100) : 0;
  const wazuhPct = map.nodes.length ? Math.round((map.nodes.filter(n => n.wazuh).length / map.nodes.length) * 100) : 0;
  const bitdefCount = map.nodes.filter(n => n.bitdefender).length;
  const grcPct = map.nodes.length ? Math.round((map.nodes.filter(n => n.isoClause && n.lgpdClause).length / map.nodes.length) * 100) : 0;

  // Diagrama SVG embutido diretamente no relatório A4 para a Diretoria
  const svgNodesMarkup = map.nodes.map(n => {
    const def = TOPOLOGY_NODE_TYPES[n.type] || TOPOLOGY_NODE_TYPES.endpoint;
    return `
      <g>
        <rect x="${n.x}" y="${n.y}" width="152" height="72" rx="8" fill="${def.bg}" stroke="${def.border}" stroke-width="2" />
        <text x="${n.x + 8}" y="${n.y + 15}" fill="${def.text}" font-size="8.5" font-weight="800" font-family="sans-serif">${topoEscapeHtml(def.short.toUpperCase())}</text>
        <text x="${n.x + 8}" y="${n.y + 30}" fill="#0f172a" font-size="9.5" font-weight="700" font-family="sans-serif">${topoEscapeHtml((n.name || "").slice(0, 22))}</text>
        <text x="${n.x + 8}" y="${n.y + 43}" fill="#475569" font-size="8" font-family="monospace">${topoEscapeHtml(n.ip || "—")}</text>
        <text x="${n.x + 8}" y="${n.y + 56}" fill="#334155" font-size="7.5" font-family="sans-serif">${topoEscapeHtml((n.vlan || "").slice(0, 24))}</text>
        <text x="${n.x + 8}" y="${n.y + 66}" fill="#004b93" font-size="7" font-weight="700" font-family="sans-serif">${topoEscapeHtml([n.zabbix ? "Zabbix" : "", n.wazuh ? "Wazuh" : "", n.bitdefender ? "Bitdefender" : ""].filter(Boolean).join(" • "))}</text>
      </g>
    `;
  }).join("");

  const diagramSvg = `
    <div style="border:1px solid #cbd5e1;border-radius:6px;background:#0f172a;padding:8px;margin:8px 0 14px 0;page-break-inside:avoid;">
      <svg viewBox="0 0 760 470" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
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
    if (!s || !d) return "";
    return `
      <tr>
        <td style="text-align:center;font-weight:700;">${String(i + 1).padStart(2, "0")}</td>
        <td><strong>${topoEscapeHtml(s.name)}</strong> ↔ <strong>${topoEscapeHtml(d.name)}</strong></td>
        <td style="color:${def.color};font-weight:700;">${topoEscapeHtml(def.label)}</td>
        <td>${topoEscapeHtml(lk.media || def.defaultMedia)}</td>
        <td style="font-family:monospace;font-size:7.5pt;">${topoEscapeHtml(lk.ports || "—")}</td>
        <td style="font-size:7.5pt;">${topoEscapeHtml(lk.isoClause || "ISO 27001 A.8.20")}<br/><span style="font-family:monospace;color:#059669;">${topoEscapeHtml(lk.evidenceRef || "—")}</span></td>
      </tr>
    `;
  }).join("");

  const bodyHtml = `
    <h2>1. Sumário Executivo para a Diretoria — ${topoEscapeHtml(unit.name)} (${topoEscapeHtml(unit.id)})</h2>
    <table class="data-table" style="font-size:8.5pt;">
      <tr>
        <td width="25%"><strong>Ativos Mapeados:</strong> ${map.nodes.length}</td>
        <td width="25%"><strong>Enlaces / Cabos:</strong> ${map.links.length}</td>
        <td width="25%"><strong>Cobertura Zabbix NOC:</strong> ${zabbixPct}%</td>
        <td width="25%"><strong>Conformidade ISO/LGPD:</strong> ${grcPct}%</td>
      </tr>
      <tr>
        <td colspan="2"><strong>Pilha de Segurança:</strong> Wazuh SIEM (${wazuhPct}%) &bull; Bitdefender GravityZone XDR/EDR (${bitdefCount} endpoint(s))</td>
        <td colspan="2"><strong>Padrão de Rede:</strong> MikroTik (WireGuard) + Switch Gerenciável PoE + 4 VLANs + APs em Modo Bridge</td>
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

    <h2>4. Matriz de Fluxo de Dados, Cabeamento (CAT5e/CAT6/Fibra) &amp; Evidências</h2>
    <table class="data-table" style="font-size:7.5pt;">
      <thead>
        <tr>
          <th width="4%">#</th>
          <th width="26%">Origem ↔ Destino</th>
          <th width="16%">Segmento / VLAN</th>
          <th width="18%">Meio / Cabeamento</th>
          <th width="16%">Portas</th>
          <th width="20%">ISO 27001 / Evidência</th>
        </tr>
      </thead>
      <tbody>${linksRowsHtml || '<tr><td colspan="6" style="text-align:center;">Nenhum enlace cadastrado.</td></tr>'}</tbody>
    </table>
  `;

  if (typeof buildCorporateDocumentHTML === "function") {
    const html = buildCorporateDocumentHTML({
      code: "MOD-SEC-01",
      module: "secops",
      docType: "Relatório Executivo de Topologia & Conformidade GRC",
      title: `Arquitetura de Redes, Topologia Visual e Conformidade ISO 27001/LGPD — ${unit.name}`,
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
window.selectTopologyUnit = selectTopologyUnit;
window.addTopologyNode = addTopologyNode;
window.deleteTopologyNode = deleteTopologyNode;
window.updateTopologyNodeProp = updateTopologyNodeProp;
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
window.exportTopologyReport = exportTopologyReport;
