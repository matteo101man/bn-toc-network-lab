import { devices } from './network.mjs';
import { endpointConfig, endpoints, firewallRules, staffTrunk, vlanConfig, vlanPlan } from './address-plan.mjs';
import { iosConfigurations } from './ios-config.mjs';

const deviceNames = new Map(devices.map((device) => [device.id,
  device.kind === 'pc' ? `${device.meta} · ${device.title}` : device.title]));
deviceNames.set('cloud', 'Upstream lab test host');

function table(id, headings, rows) {
  const table = document.createElement('table');
  const header = table.createTHead().insertRow();
  for (const heading of headings) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = heading;
    header.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const entry = body.insertRow();
    for (const value of row) entry.insertCell().textContent = value;
  }
  document.getElementById(id).append(table);
}

export function setupIpPanel() {
  document.getElementById('staff-trunk-vlans').textContent = staffTrunk.map((zone) => zone.vlan).join(', ');
  table('vlan-addresses', ['VLAN', 'Section', 'Subnet', 'Gateway'],
    vlanPlan.map((zone) => [zone.vlan, zone.title, `${zone.network}/27`, zone.gateway]));

  table('host-addresses', ['Device', 'IPv4', 'Gateway', 'Attachment'], endpoints.map((row) => [
    deviceNames.get(row.id), `${row.ip}/${row.prefix}`, row.gateway ?? 'Connected routes', row.attachment,
  ]));

  table('firewall-policy', ['Source', 'Destination', 'Traffic', 'Action'], firewallRules.map((rule) => [
    rule.from ? endpointConfig.get(rule.from).ip : 'VLANs ' + rule.sourceZones.map((zone) => vlanConfig.get(zone).vlan).join(', '),
    `${deviceNames.get(rule.to)} · ${endpointConfig.get(rule.to).ip}`,
    `${rule.service} · ${rule.protocol.toUpperCase()}/${rule.port}`,
    rule.inspect ? 'Allow with inspection' : 'Pass one way',
  ]));

  const configs = iosConfigurations();
  const configContainer = document.getElementById('ios-configs');
  for (const [title, commands] of configs) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const contents = document.createElement('pre');
    summary.textContent = title;
    contents.textContent = commands.join('\n');
    details.append(summary, contents);
    configContainer.append(details);
  }

  document.getElementById('download-config').onclick = () => {
    const text = configs.map(([title, commands]) => `! ${title}\n${commands.join('\n')}`).join('\n\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'toc-packet-tracer-ios.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  document.getElementById('open-addresses').onclick = () => document.getElementById('address-plan').showModal();
}
