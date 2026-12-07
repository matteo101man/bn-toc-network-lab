import { zones } from './network.mjs';

const zoneById = new Map(zones.map((zone) => [zone.id, zone]));

export const floorPositions = {
  cloud: [80, 150], router: [218, 144], firewall: [344, 150],
  core: [495, 150], services: [659, 150], collector: [830, 150], ws08: [975, 150],
  ws06: [260, 339], access: [501, 339], decoy: [936, 339],
  ws07: [224, 497], ws03: [363, 497], ws01: [502, 497], ws02: [662, 497],
  ws04: [822, 497], ws05: [991, 497],
};

const opsRoute = ([x, y]) => [[530, 339], [582, 339], [582, 432], [x, 432], [x, y - 24]];

export const floorRoutes = {
  'firewall:core': [[373, 150], [466, 150]],
  'decoy:core': [[965, 339], [1024, 339], [1024, 257], [569, 257], [569, 164], [523, 164]],
  'core:services': [[524, 150], [630, 150]],
  'core:access': [[469, 162], [447, 162], [447, 242], [399, 242], [399, 299], [501, 299], [501, 315]],
  'core:collector': [[508, 126], [508, 117], [830, 117], [830, 126]],
  'core:ws08': [[508, 126], [508, 117], [975, 117], [975, 126]],
  'access:ws01': opsRoute(floorPositions.ws01),
  'access:ws02': opsRoute(floorPositions.ws02),
  'access:ws03': opsRoute(floorPositions.ws03),
  'access:ws04': opsRoute(floorPositions.ws04),
  'access:ws05': opsRoute(floorPositions.ws05),
  'access:ws06': [[472, 339], [289, 339]],
  'access:ws07': [[474, 352], [428, 352], [428, 444], [224, 444], [224, 473]],
};

const rooms = [
  [156, 76, 253, 172, 'Communications Entry'],
  [419, 76, 309, 172, 'Network Equipment'],
  [738, 76, 328, 172, zoneById.get('mgmt').title],
  [156, 268, 235, 171, zoneById.get('command').title],
  [401, 268, 382, 171, 'Conference Area'],
  [793, 268, 273, 171, 'Deception Center'],
  [156, 463, 133, 173, 'S1 (Admin)', 'admin'],
  [299, 463, 129, 173, '', 'intel'],
  [438, 463, 463, 173, '', 'ops'],
  [911, 463, 155, 173, 'S4 (Logistics)', 'admin'],
];

export function floorPlanMarkup() {
  const vlanLabel = (id, x, y) => {
    const zone = zoneById.get(id);
    return `<text x="${x}" y="${y}" class="section-vlan ${zone.tone}">VLAN ${zone.vlan}</text>`;
  };
  return `
    <text x="156" y="52" class="floor-caption">Classroom layout · Logical links shown</text>
    <text x="80" y="105" text-anchor="middle" class="floor-title">External</text>
    ${rooms.map(([x, y, w, h, title, zone]) => `
      <rect class="floor-room" x="${x}" y="${y}" width="${w}" height="${h}"/>
      <text class="${zone ? 'floor-staff-title' : 'floor-title'}" x="${x + 10}" y="${zone ? y + h - 26 : y + 25}">${title || zoneById.get(zone).title}</text>
      ${zone ? vlanLabel(zone, x + 10, y + h - 9) : ''}`).join('')}
    ${vlanLabel('mgmt', 999, 101)}
    ${vlanLabel('services', 550, 241)}
    ${vlanLabel('command', 167, 312)}
    ${vlanLabel('dmz', 804, 313)}
    <rect x="602" y="326" width="125" height="48" rx="3" class="floor-table"/>
    ${[621, 655, 689].map((x) => `<rect x="${x}" y="313" width="18" height="9" class="floor-table"/><rect x="${x}" y="378" width="18" height="9" class="floor-table"/>`).join('')}
  `;
}
