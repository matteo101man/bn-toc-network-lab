import { endpoints } from './address-plan.mjs';

const logicalBackbone = [
  [207, 133, 'Fa0'], [307, 133, 'Gi0/1'],
  [425, 133, 'Gi0/0'], [533, 133, 'Gi0/1'],
  [650, 133, 'Gi0/0'], [661, 238, 'Gi0/1'],
  [530, 296, 'Gi0/2'], [447, 308, 'Gi0/1'],
];

const physicalBackbone = [
  [128, 136, 'Fa0'], [172, 136, 'Gi0/1'],
  [271, 131, 'Gi0/0'], [292, 169, 'Gi0/1'],
  [385, 137, 'Gi0/0'], [448, 137, 'Gi0/1'],
  [438, 173, 'Gi0/2'], [485, 310, 'Gi0/1'],
];

const logicalOffsets = { decoy: [229, 322], services: [810, 306], collector: [917, 471], ws08: [1019, 471] };
const physicalOffsets = { decoy: [1015, 325], services: [581, 137], collector: [830, 119], ws08: [975, 119], ws06: [351, 327] };

export function portLabels(view, devicePosition) {
  const physical = view === 'physical';
  const offsets = physical ? physicalOffsets : logicalOffsets;
  const accessLabels = endpoints.filter(({ attachment }) => /^(Core|Access) Fa/.test(attachment)).map(({ id, attachment }) => {
    const [x, y] = offsets[id] ?? [devicePosition(id)[0], physical ? 455 : 469];
    return [x, y, `Fa0 ↔ ${attachment}`];
  });
  return [...(physical ? physicalBackbone : logicalBackbone), ...accessLabels].map(([x, y, label]) =>
    `<text x="${x}" y="${y}" text-anchor="middle" class="port-label">${label}</text>`).join('');
}
