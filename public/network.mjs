export const WIDTH = 1100;
export const HEIGHT = 650;

export const zones = [
  { id: 'admin', vlan: '10', title: 'S1 / S4 (Support)', tone: 'restricted' },
  { id: 'intel', vlan: '20', title: 'S2 (Intelligence)', tone: 'intelligence' },
  { id: 'ops', vlan: '30', title: 'S3 (Operations)', tone: 'trusted' },
  { id: 'mgmt', vlan: '60', title: 'S6 (Signal)', tone: 'management' },
  { id: 'command', vlan: '80', title: 'Command Group', tone: 'command' },
  { id: 'services', vlan: '70', title: 'Services', tone: 'services' },
  { id: 'dmz', vlan: '50', title: 'Deception / DMZ', tone: 'untrusted' },
];

const vlan = Object.fromEntries(zones.map((zone) => [zone.id, `VLAN ${zone.vlan}`]));

const device = (id, title, kind, x, y, zone, meta, detail) => ({ id, title, kind, x, y, zone, meta, detail });

export const devices = [
  device('cloud', 'Upstream Cloud', 'cloud', 148, 147, null, 'External network', 'This cloud represents the higher headquarters network. Traffic to or from this network goes through the edge router and the firewall.'),
  device('router', 'Edge Router', 'router', 363, 147, null, 'Upstream transit', 'The edge router sends traffic between the external network and the firewall. The diagram shows the logical connection.'),
  device('firewall', 'Boundary Firewall', 'shield', 595, 147, null, 'Security boundary', 'The firewall controls traffic between VLANs and across the external boundary. It permits traffic that matches a rule. It blocks other traffic.'),
  device('decoy', 'Honeypot', 'decoy', 141, 334, 'dmz', 'Deception sensor', `The honeypot records connection attempts in ${vlan.dmz}. Its core switch port belongs to the DMZ. The firewall permits syslog only to the S6 collector.`),
  device('core', 'Core Switch', 'core', 595, 280, null, 'Distribution', 'The core switch connects the firewall, servers, and access switch. It keeps the VLANs separate. Traffic between VLANs goes through the firewall.'),
  device('services', 'TOC Services', 'server', 887, 320, 'services', 'Shared services', 'TOC services let staff share information and use administrative applications. The firewall limits access to approved services.'),
  device('access', 'Staff Access Switch', 'switch', 474, 351, null, 'Endpoint access', 'Each staff access port connects a workstation to its assigned VLAN. The trunk to the core switch carries the staff VLANs.'),
  device('collector', 'Log Collector', 'server', 917, 525, 'mgmt', 'Monitoring', 'The log collector receives honeypot logs through the firewall. Signal staff use the collector to examine alerts.'),
  device('ws01', 'Operations 1', 'pc', 84, 512, 'ops', 'WS-01', `Operations staff use this workstation to share information. It uses ${vlan.ops}.`),
  device('ws02', 'Operations 2', 'pc', 191, 512, 'ops', 'WS-02', 'Operations staff use this second workstation to share information. It uses the same VLAN as WS-01.'),
  device('ws03', 'Intelligence / Support', 'pc', 405, 512, 'intel', 'WS-03', `S2 staff use this workstation to share information through approved TOC services. It uses ${vlan.intel}.`),
  device('ws04', 'Fires / Support', 'pc', 298, 512, 'ops', 'WS-04', `Fires support staff share ${vlan.ops} with the S3 Operations workstations for this exercise.`),
  device('ws05', 'Sustainment', 'pc', 512, 512, 'admin', 'WS-05', `S4 staff use this workstation to access approved logistics services. S4 shares ${vlan.admin} with S1.`),
  device('ws06', 'Mission Command', 'pc', 619, 512, 'command', 'WS-06', 'The commander and staff use this workstation to read shared information. It uses the Command Group VLAN.'),
  device('ws07', 'Administrative', 'pc', 766, 512, 'admin', 'WS-07', 'S1 and S4 share the Support VLAN. The firewall blocks access from Support to S6 device management.'),
  device('ws08', 'Signal / Net Mgmt', 'pc', 1019, 525, 'mgmt', 'WS-08', 'Signal staff use this workstation to manage network devices and examine alerts. Only approved staff can use these functions.'),
];

const link = (from, to, tone, points, bidirectional = false) => ({ from, to, tone, points, bidirectional });

export const links = [
  link('cloud', 'router', 'untrusted', null, true),
  link('router', 'firewall', 'untrusted', null, true),
  link('firewall', 'core', 'design', [[625, 147], [680, 147], [680, 246], [595, 246], [595, 255]], true),
  link('decoy', 'core', 'untrusted', [[170, 334], [233, 334], [233, 266], [570, 266]], true),
  link('core', 'services', 'services', [[624, 288], [752, 288], [752, 320], [858, 320]], true),
  link('core', 'access', 'design', [[565, 280], [474, 280], [474, 327]], true),
  link('core', 'collector', 'management', [[621, 270], [1051, 270], [1051, 477], [917, 477], [917, 501]], true),
  link('core', 'ws08', 'management', [[621, 270], [1051, 270], [1051, 477], [1019, 477], [1019, 501]], true),
  ...['ws01', 'ws02', 'ws04', 'ws03', 'ws05', 'ws06'].map((id) => {
    const { x, y } = devices.find((device) => device.id === id);
    return link('access', id, 'design', [[445, 351], [392, 351], [392, 477], [x, 477], [x, y - 24]], true);
  }),
  link('access', 'ws07', 'restricted', [[503, 351], [559, 351], [559, 480], [766, 480], [766, 488]], true),
];

export const traces = [
  { id: 'services', title: 'Staff to TOC services', label: 'Permitted service traffic', tone: 'trusted', path: ['ws01', 'access', 'core', 'firewall', 'core', 'services'], steps: ['Operations 1 sends an HTTPS request to its gateway.', `The access switch forwards the frame on ${vlan.ops}.`, 'The core switches the tagged frame to the firewall gateway.', `The firewall permits HTTPS and routes the packet to ${vlan.services}.`, `The core switches the new frame on ${vlan.services}.`, 'TOC Services receives the request. The firewall permits the inspected reply.'] },
  { id: 'upstream', title: 'TOC to upstream', label: 'Permitted external traffic', tone: 'untrusted', path: ['ws06', 'access', 'core', 'firewall', 'router', 'cloud'], steps: ['Mission Command sends an HTTPS request to the upstream test host.', `The access switch forwards the frame on ${vlan.command}.`, 'The core switches the tagged frame to the firewall gateway.', 'The firewall permits HTTPS and uses its default route to the edge router.', 'The edge router forwards the packet on its connected upstream subnet.', 'The test host receives the request. The edge router has a return route to the TOC.'] },
  { id: 'monitoring', title: 'Decoy alert to monitoring', label: 'Honeypot syslog', tone: 'management', path: ['decoy', 'core', 'firewall', 'core', 'collector'], steps: ['The honeypot sends a syslog datagram to the collector.', `The core switches the frame on ${vlan.dmz} to the firewall gateway.`, `The firewall permits the datagram and routes it to ${vlan.mgmt}.`, `The core switches the new frame on ${vlan.mgmt}.`, 'The collector receives the log. Signal staff can review it on the same VLAN.'] },
  { id: 'dmz-denied', title: 'Honeypot to staff', label: 'Blocked by the firewall', tone: 'restricted', path: ['decoy', 'core', 'firewall'], steps: [
    'The honeypot tries to open an HTTPS connection to Operations 1.',
    `The core sends the frame on ${vlan.dmz} to the firewall gateway.`,
    `The firewall denies the connection. No packet reaches Operations 1 on ${vlan.ops}.`,
  ] },
  { id: 'denied', title: 'S1 to S6 management', label: 'Blocked by the firewall', tone: 'restricted', path: ['ws07', 'access', 'core', 'firewall'], steps: ['The S1 workstation sends an SSH request to the core management address.', `The access switch forwards the frame on ${vlan.admin}.`, 'The core switches the tagged frame to the firewall gateway.', 'The firewall blocks access to S6 (Signal). No frame leaves on the S6 VLAN.'] },
];
