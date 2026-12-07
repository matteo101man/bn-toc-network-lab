import { endpointConfig, endpoints, firewallRules, lanMask, staffTrunk, transit, upstream, vlanConfig, vlanPlan } from './address-plan.mjs';

const signal = endpointConfig.get('ws08');
const zoneName = (id) => vlanConfig.get(id)?.iosZone ?? 'OUTSIDE';
const zoneId = (id) => vlanConfig.get(id).vlan;
const list = (vlans) => vlans.map((zone) => zone.vlan).join(',');

function management(vtyRange, family) {
  return [
    'ip domain-name toc.lab',
    '! Set a local user and generate RSA keys on this device before using SSH.',
    'access-list 10 permit host ' + signal.ip,
    'line vty ' + vtyRange,
    ' access-class 10 in', ' login local', ' transport input ssh', ' exit',
    ...(family === 'router' ? ['! Apply the same restriction to any additional VTY lines present on the model.'] : []),
  ];
}

function routedPort(port, ip, mask, zone) {
  return [`interface ${port}`, ` ip address ${ip} ${mask}`, ...(zone ? [` zone-member security ${zone}`] : []), ' no shutdown', ' exit'];
}

function firewall() {
  const lines = ['enable', 'configure terminal', 'hostname TOC-FW'];
  for (const name of [...vlanPlan.map((zone) => zone.iosZone), 'OUTSIDE']) {
    lines.push(`zone security ${name}`, ' exit');
  }
  for (const rule of firewallRules) {
    const target = endpointConfig.get(rule.to);
    const sources = rule.from ? [`host ${endpointConfig.get(rule.from).ip}`]
      : rule.sourceZones.map((id) => `${vlanConfig.get(id).network} 0.0.0.31`);
    for (const source of sources) lines.push(`access-list ${rule.acl} permit ${rule.protocol} ${source} host ${target.ip} eq ${rule.port}`);
    lines.push(`class-map type inspect match-all CL-${rule.name}`, ` match access-group ${rule.acl}`, ' exit',
      `policy-map type inspect PM-${rule.name}`, ` class type inspect CL-${rule.name}`,
      `  ${rule.inspect ? 'inspect' : 'pass'}`, '  exit', ' class class-default', '  drop', '  exit', ' exit');
    for (const zone of rule.sourceZones) {
      lines.push(`zone-pair security ZP-${zoneName(zone)}-${zoneName(target.zone)} source ${zoneName(zone)} destination ${zoneName(target.zone)}`,
        ` service-policy type inspect PM-${rule.name}`, ' exit');
    }
  }
  lines.push('interface GigabitEthernet0/0', ' description Dot1Q trunk to Core Gi0/1', ' no ip address', ' no shutdown', ' exit',
    'interface GigabitEthernet0/0.999', ' encapsulation dot1Q 999 native', ' no ip address', ' exit');
  for (const zone of vlanPlan) {
    lines.push(`interface GigabitEthernet0/0.${zone.vlan}`, ` encapsulation dot1Q ${zone.vlan}`,
      ` ip address ${zone.gateway} ${lanMask}`, ` zone-member security ${zone.iosZone}`, ' exit');
  }
  lines.push(...routedPort('GigabitEthernet0/1', transit.firewall, transit.mask, 'OUTSIDE'),
    `ip route 0.0.0.0 0.0.0.0 ${transit.edge}`, 'no ip http server', 'no ip http secure-server',
    ...management('0 4', 'router'), 'end');
  return lines;
}

function trunk(port, vlans) {
  return [`interface ${port}`, ' switchport mode trunk', ' switchport trunk native vlan 999',
    ` switchport trunk allowed vlan ${list(vlans)}`, ' no shutdown', ' exit'];
}

function switchConfig(id, vlans, uplinks, unused) {
  const switchHost = endpointConfig.get(id);
  const label = id === 'core' ? 'Core' : 'Access';
  const lines = ['enable', 'configure terminal', `hostname TOC-${label.toUpperCase()}`];
  for (const zone of vlans) lines.push(`vlan ${zone.vlan}`, ` name ${zone.iosZone}`, ' exit');
  lines.push('vlan 999', ' name PARKED-NATIVE', ' exit', ...uplinks.flatMap(([port, allowed]) => trunk(port, allowed)));
  for (const row of endpoints.filter((entry) => entry.attachment.startsWith(`${label} Fa`))) {
    const port = row.attachment.split(' ')[1].replace('Fa', 'FastEthernet');
    lines.push(`interface ${port}`, ` description ${row.id.toUpperCase()}`, ' switchport mode access',
      ` switchport access vlan ${zoneId(row.zone)}`, ' spanning-tree portfast', ' no shutdown', ' exit');
  }
  lines.push(`interface Vlan${zoneId('mgmt')}`, ` ip address ${switchHost.ip} ${lanMask}`, ' no shutdown', ' exit',
    `ip default-gateway ${switchHost.gateway}`, ...unused.flatMap((entry) => [`interface ${entry}`, ' shutdown', ' exit']),
    ...management('0 15', 'switch'), 'end');
  return lines;
}

export function iosConfigurations() {
  return [
    ['Boundary firewall · IOS ZBF', firewall()],
    ['Edge router', ['enable', 'configure terminal', 'hostname TOC-EDGE',
      ...routedPort('GigabitEthernet0/0', transit.edge, transit.mask), ...routedPort('GigabitEthernet0/1', upstream.edge, upstream.mask),
      `ip route 10.42.0.0 255.255.0.0 ${transit.firewall}`, 'no ip http server', 'no ip http secure-server', ...management('0 4', 'router'), 'end']],
    ['Layer 2 core switch', switchConfig('core', vlanPlan, [['GigabitEthernet0/1', vlanPlan], ['GigabitEthernet0/2', staffTrunk]], ['range FastEthernet0/5 - 24'])],
    ['Staff access switch', switchConfig('access', staffTrunk, [['GigabitEthernet0/1', staffTrunk]], ['range FastEthernet0/8 - 24', 'GigabitEthernet0/2'])],
  ];
}
