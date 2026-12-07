import { zones } from './network.mjs';

export const lanMask = '255.255.255.224';
export const transit = { network: '192.0.2.0/30', mask: '255.255.255.252', edge: '192.0.2.1', firewall: '192.0.2.2' };
export const upstream = { network: '198.51.100.0/24', mask: '255.255.255.0', edge: '198.51.100.1', host: '198.51.100.10' };

const zoneNames = { admin: 'S1-S4-SUPPORT', intel: 'S2-INTEL', ops: 'S3-OPS', mgmt: 'S6-SIGNAL', command: 'COMMAND', services: 'SERVICES', dmz: 'DMZ' };
export const vlanPlan = zones.map((zone) => ({
  ...zone,
  iosZone: zoneNames[zone.id],
  network: `10.42.${zone.vlan}.0`,
  gateway: `10.42.${zone.vlan}.1`,
})).sort((a, b) => Number(a.vlan) - Number(b.vlan));
export const vlanConfig = new Map(vlanPlan.map((zone) => [zone.id, zone]));

function endpoint(id, zone, host, attachment) {
  const row = vlanConfig.get(zone);
  return { id, zone, ip: `10.42.${row.vlan}.${host}`, prefix: 27, gateway: row.gateway, attachment };
}

export const endpoints = [
  endpoint('ws01', 'ops', 11, 'Access Fa0/1'),
  endpoint('ws02', 'ops', 12, 'Access Fa0/2'),
  endpoint('ws03', 'intel', 11, 'Access Fa0/3'),
  endpoint('ws04', 'ops', 13, 'Access Fa0/4'),
  endpoint('ws05', 'admin', 12, 'Access Fa0/5'),
  endpoint('ws06', 'command', 11, 'Access Fa0/6'),
  endpoint('ws07', 'admin', 11, 'Access Fa0/7'),
  endpoint('ws08', 'mgmt', 11, 'Core Fa0/4'),
  endpoint('services', 'services', 10, 'Core Fa0/1'),
  endpoint('decoy', 'dmz', 10, 'Core Fa0/2'),
  endpoint('collector', 'mgmt', 20, 'Core Fa0/3'),
  endpoint('core', 'mgmt', 2, 'VLAN 60 management SVI'),
  endpoint('access', 'mgmt', 3, 'VLAN 60 management SVI'),
  { id: 'cloud', zone: 'outside', ip: upstream.host, prefix: 24, gateway: upstream.edge, attachment: 'Edge Gi0/1 · lab test host' },
  { id: 'router', zone: 'outside', ip: transit.edge, prefix: 30, attachment: 'Edge Gi0/0 · transit' },
];
export const endpointConfig = new Map(endpoints.map((row) => [row.id, row]));
export const staffTrunk = vlanPlan.filter((zone) => !['dmz', 'services'].includes(zone.id));

export const firewallRules = [
  { acl: 110, name: 'TOC-WEB', sourceZones: ['admin', 'intel', 'ops', 'command'], to: 'services', protocol: 'tcp', port: 443, service: 'HTTPS', inspect: true },
  { acl: 111, name: 'COMMAND-WEB', sourceZones: ['command'], from: 'ws06', to: 'cloud', protocol: 'tcp', port: 443, service: 'HTTPS', inspect: true },
  { acl: 112, name: 'DECOY-LOGS', sourceZones: ['dmz'], from: 'decoy', to: 'collector', protocol: 'udp', port: 514, service: 'Syslog', inspect: false },
  { acl: 113, name: 'EXERCISE-DECOY', sourceZones: ['outside'], from: 'cloud', to: 'decoy', protocol: 'tcp', port: 80, service: 'HTTP', inspect: true },
  { acl: 114, name: 'SIGNAL-EDGE', sourceZones: ['mgmt'], from: 'ws08', to: 'router', protocol: 'tcp', port: 22, service: 'SSH', inspect: true },
];

export const tracePackets = {
  services: { from: 'ws01', to: 'services', protocol: 'tcp', port: 443, service: 'HTTPS' },
  upstream: { from: 'ws06', to: 'cloud', protocol: 'tcp', port: 443, service: 'HTTPS' },
  monitoring: { from: 'decoy', to: 'collector', protocol: 'udp', port: 514, service: 'Syslog' },
  'dmz-denied': { from: 'decoy', to: 'ws01', protocol: 'tcp', port: 443, service: 'HTTPS' },
  denied: { from: 'ws07', to: 'core', protocol: 'tcp', port: 22, service: 'SSH' },
};

export function firewallAllows(packet) {
  const source = endpointConfig.get(packet.from);
  return firewallRules.some((rule) => rule.sourceZones.includes(source?.zone)
    && (!rule.from || rule.from === packet.from)
    && rule.to === packet.to && rule.protocol === packet.protocol && rule.port === packet.port);
}
