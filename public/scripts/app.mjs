import { WIDTH, HEIGHT, devices, links, zones, traces } from './network.mjs';
import { floorPositions, floorRoutes, floorPlanMarkup } from './floor-plan.mjs';
import { briefSteps } from './brief.mjs';
import { endpointConfig, firewallAllows, tracePackets, transit, upstream } from './address-plan.mjs';
import { setupIpPanel } from './ip-panel.mjs';
import { portLabels } from './port-labels.mjs';

const byId = (id) => document.getElementById(id);
const planner = byId('planner');
const fullscreenButton = byId('fullscreen');
const svg = byId('wiring');
const viewport = byId('viewport');
const world = byId('world');
const callout = byId('callout');
const firewallToast = byId('firewall-toast');
const firewallToastLabel = firewallToast.querySelector('span');
const deviceById = new Map(devices.map((node) => [node.id, node]));
const zoneById = new Map(zones.map((zone) => [zone.id, zone]));
const traceById = new Map(traces.map((item) => [item.id, item]));
const briefCaption = byId('brief-caption');
const briefDemos = byId('brief-demos');
const doctrineByDevice = {
  ws06: {
    title: 'ADP 6-0, para. 1-100',
    href: 'https://rdl.train.army.mil/catalog-ws/view/100.ATSC/1FE33715-CFD1-4614-A489-B3E0480C3F80-1428688882108/adp6_0.pdf#page=32',
  },
  services: {
    title: 'ADP 6-0, para. 1-105',
    href: 'https://rdl.train.army.mil/catalog-ws/view/100.ATSC/1FE33715-CFD1-4614-A489-B3E0480C3F80-1428688882108/adp6_0.pdf#page=33',
  },
  ws08: {
    title: 'FM 6-02, para. 1-139',
    href: 'https://rdl.train.army.mil/catalog-ws/view/100.ATSC/BC9C592A-8525-434E-A304-E0BAF39B67A4-1390567743708/fm6_02.pdf#page=32',
  },
};

// View boxes crop the shared transparent atlas with a small margin around each sprite.
const sprites = {
  cloud: '45 123 353 232',
  router: '516 136 304 215',
  shield: '984 79 254 311',
  switch: '1371 161 360 161',
  server: '109 486 226 356',
  pc: '502 519 318 310',
  decoy: '993 486 227 356',
  core: '1365 559 371 226',
};

let selected = null;
let hovered = null;
let zoneFilter = null;
let trace = null;
let traceIndex = 0;
let playing = false;
let packetMotion;
let animationFrame;
let activeHop = null;
let firewallToastTimer;
let view = 'logical';
let briefIndex = 0;

function positionOf(node) {
  return view === 'physical' ? floorPositions[node.id] : [node.x, node.y];
}

function orthoPath(x1, y1, x2, y2, horiz) {
  if (horiz) {
    const mid = (x1 + x2) / 2;
    return `M ${x1} ${y1} L ${mid} ${y1} L ${mid} ${y2} L ${x2} ${y2}`;
  }
  const mid = (y1 + y2) / 2;
  return `M ${x1} ${y1} L ${x1} ${mid} L ${x2} ${mid} L ${x2} ${y2}`;
}

function wireGeometry(link) {
  const points = view === 'physical' ? floorRoutes[`${link.from}:${link.to}`] : link.points;
  if (points) {
    return { path: `M ${points.map((point) => point.join(' ')).join(' L ')}`, points };
  }
  const [ax, ay] = positionOf(deviceById.get(link.from));
  const [bx, by] = positionOf(deviceById.get(link.to));
  const horiz = Math.abs(bx - ax) >= Math.abs(by - ay);
  const direction = Math.sign(horiz ? bx - ax : by - ay);
  const start = horiz ? [ax + 29 * direction, ay] : [ax, ay + (direction > 0 ? 32 : -24)];
  const end = horiz ? [bx - 29 * direction, by] : [bx, by - direction * 24];
  return { path: orthoPath(...start, ...end, horiz), points: [start, end] };
}

function markerPosition(endpoint, neighbor) {
  const dx = neighbor[0] - endpoint[0];
  const dy = neighbor[1] - endpoint[1];
  const distance = Math.hypot(dx, dy);
  const fraction = distance ? Math.min(14 / distance, .44) : 0;
  return [endpoint[0] + dx * fraction, endpoint[1] + dy * fraction];
}

function renderDiagram() {
  const geometry = links.map(wireGeometry);
  const ports = new Map();
  for (const { points } of geometry) {
    for (const coords of [markerPosition(points[0], points[1]), markerPosition(points.at(-1), points.at(-2))]) {
      ports.set(coords.map(Math.round).join(','), coords);
    }
  }
  svg.innerHTML = `
    <defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M0 0 L6 3 L0 6 Z" fill="context-stroke"/></marker></defs>
    ${view === 'physical' ? floorPlanMarkup() : `
    <text x="65" y="96" class="area-label">External network</text>
    <text x="292" y="96" class="area-label">Entry point / communications</text>
    <text x="65" y="251" class="area-label">Network equipment area</text>
    <text x="65" y="279" class="area-label">Deception Center</text>
    <text x="65" y="300" class="zone-label untrusted">VLAN ${zoneById.get('dmz').vlan} · DMZ</text>
    <text x="804" y="292" class="zone-label services">VLAN ${zoneById.get('services').vlan} · Services</text>
    <text x="38" y="441" class="area-label">Staff work area</text>
    ${[[191, 'ops'], [405, 'intel'], [512, 'admin', 'S4 (Logistics)'], [619, 'command'], [766, 'admin', 'S1 (Admin)']].map(([x, id, title]) => {
      const zone = zoneById.get(id);
      return `<text x="${x}" y="626" text-anchor="middle" class="section-vlan ${zone.tone}"><tspan x="${x}">${title ?? zone.title}</tspan><tspan x="${x}" dy="16">VLAN ${zone.vlan}</tspan></text>`;
    }).join('')}
    <text x="871" y="424" class="area-label">${zoneById.get('mgmt').title}</text>
    <text x="871" y="446" class="zone-label management">VLAN ${zoneById.get('mgmt').vlan} · Restricted</text>
    <line class="boundary" x1="504" x2="504" y1="110" y2="203"/>
    <text x="707" y="153" class="map-label restricted">External traffic rules</text>
    <text x="707" y="173" class="map-label design">VLAN gateways</text>
    <text x="416" y="248" class="map-label untrusted">DMZ access</text>`}
    ${geometry.map(({ path }, i) => `<path id="link-${i}" class="wire ${links[i].tone}" d="${path}"${links[i].bidirectional ? '' : ' marker-end="url(#arrow)"'}/>`).join('')}
    <g id="trail"></g>
    ${[...ports.values()].map(([x, y]) => `<path class="port" d="M ${x} ${y - 7} l 6 11 h -12 Z"/>`).join('')}
    ${portLabels(view, (id) => positionOf(deviceById.get(id)))}
    <g id="packets" opacity="0">
      <circle class="packet" r="6.5" visibility="hidden"/>
      <circle class="packet" r="5.5" visibility="hidden"/>
      <circle class="packet" r="4.5" visibility="hidden"/>
    </g>
    <g id="stop-marker" visibility="hidden"><g class="stop-symbol">
      <circle r="13"/><path d="M-5 -5 L5 5 M5 -5 L-5 5"/>
    </g></g>`;

  byId('nodes').innerHTML = devices.map((node) => {
    const tone = zoneById.get(node.zone)?.tone || 'design';
    const zoneLabel = zoneById.get(node.zone)?.vlan;
    const [x, y] = positionOf(node);
    const endpoint = endpointConfig.get(node.id);
    const ips = endpoint ? [`${endpoint.ip}/${endpoint.prefix}`] : [];
    if (node.id === 'router') ips.push(`${upstream.edge}/24`);
    if (node.id === 'firewall') ips.push(`${transit.firewall}/30`);
    const addressLabels = ips.map((ip) => `<span class="node-ip">${ip}</span>`).join('');
    return `<button id="device-${node.id}" data-device="${node.id}" class="node ${node.kind === 'pc' || node.id === 'collector' ? 'compact-node' : ''} ${tone}" style="left:${x}px;top:${y}px" type="button" aria-label="${node.title}, ${node.meta}${zoneLabel ? `, VLAN ${zoneLabel}` : ''}${ips.length ? `, ${ips.join(', ')}` : ''}" aria-expanded="false" aria-controls="callout"><span class="node-icon"><svg viewBox="${sprites[node.kind]}" aria-hidden="true"><image href="/assets/network-device-atlas.png" width="1774" height="887" /></svg></span><span class="node-name">${node.title}</span><span class="node-meta">${node.meta}</span>${addressLabels}</button>`;
  }).join('');

  for (const node of devices) {
    const button = byId(`device-${node.id}`);
    button.onclick = (event) => {
      openDevice(node.id);
      if (event.detail === 0 && selected) callout.querySelector('button').focus({ preventScroll: true });
    };
    const highlight = (id) => { hovered = id; renderHighlights(); };
    button.onpointerenter = () => highlight(node.id);
    button.onpointerleave = () => highlight(null);
    button.onfocus = () => highlight(node.id);
    button.onblur = () => highlight(null);
  }
}

function renderHighlights() {
  const briefDevice = view === 'brief' ? briefSteps[briefIndex].device : null;
  const activeNode = selected || briefDevice || hovered;
  const denied = trace && traceIndex === trace.path.length - 1 && !firewallAllows(tracePackets[trace.id]);
  for (const node of devices) {
    const button = byId(`device-${node.id}`);
    button.classList.toggle('dim', Boolean(zoneFilter && node.zone !== zoneFilter && activeNode !== node.id));
    button.classList.toggle('current', trace?.path[traceIndex] === node.id);
    button.classList.toggle('brief-focus', briefDevice === node.id);
    button.classList.toggle('transferring', activeHop ? node.id === activeHop.from || node.id === activeHop.to : playing && node.id === trace?.path[traceIndex]);
    button.classList.toggle('denied', Boolean(denied && node.id === trace.path[traceIndex]));
    button.setAttribute('aria-expanded', String(selected === node.id));
  }
  links.forEach((link, i) => {
    const wire = byId(`link-${i}`);
    wire.classList.toggle('emphasis', link.from === activeNode || link.to === activeNode);
    wire.classList.toggle('transferring', activeHop?.wire === wire);
    wire.classList.toggle('dim', Boolean(zoneFilter && ![link.from, link.to].some((id) => deviceById.get(id).zone === zoneFilter)));
  });
}

function openDevice(id) {
  if (calloutPan) { pan = calloutPan; calloutPan = null; writeView(); }
  if (!id || selected === id) {
    selected = null;
    callout.hidden = true;
  } else {
    selected = id;
    const node = deviceById.get(id);
    const zone = zoneById.get(node.zone);
    const doctrine = doctrineByDevice[id];
    const endpoint = endpointConfig.get(id);
    const address = endpoint ? `${endpoint.ip}/${endpoint.prefix}${endpoint.gateway ? ` · Gateway ${endpoint.gateway}` : ''}`
      : id === 'firewall' ? `${transit.firewall}/30 transit · VLAN gateways in IP plan` : '';
    const [x, y] = positionOf(node);
    const center = Math.min(WIDTH - 137, Math.max(137, x));
    callout.hidden = true;
    callout.className = `callout ${zone?.tone || 'design'}`;
    callout.style.left = `${center}px`;
    callout.style.top = `${y - 34}px`;
    callout.style.setProperty('--tail-offset', `${(x - center) * zoom}px`);
    callout.innerHTML = `<div class="callout-body" role="region" aria-labelledby="callout-title"><button class="callout-close" aria-label="Close component details">×</button><span class="eyebrow">${zone ? `VLAN ${zone.vlan} · ${zone.title}` : node.meta}</span><h3 id="callout-title">${node.title}</h3>${address ? `<p class="device-address">${address}</p>` : ''}<p>${node.detail}</p>${doctrine ? `<a href="${doctrine.href}" target="_blank" rel="noopener">${doctrine.title}</a>` : ''}</div>`;
    callout.querySelector('button').onclick = () => { openDevice(null); byId(`device-${id}`).focus(); };
    callout.hidden = false;
    keepCalloutVisible();
  }
  renderHighlights();
}

function keepCalloutVisible() {
  if (!selected) return;
  const bounds = viewport.getBoundingClientRect();
  const bubble = callout.getBoundingClientRect();
  const original = { ...pan };
  if (bubble.left < bounds.left + 8) pan.x += bounds.left + 8 - bubble.left;
  if (bubble.right > bounds.right - 8) pan.x -= bubble.right - bounds.right + 8;
  if (bubble.top < bounds.top + 8) pan.y += bounds.top + 8 - bubble.top;
  if (bubble.bottom > bounds.bottom - 42) pan.y -= bubble.bottom - bounds.bottom + 42;
  if (pan.x !== original.x || pan.y !== original.y) calloutPan = original;
  writeView();
}

function findWire(from, to) {
  const index = links.findIndex((link) => (link.from === from && link.to === to) || (link.from === to && link.to === from));
  if (index < 0) throw new Error(`No diagram link for ${from} and ${to}`);
  return { wire: byId(`link-${index}`), reverse: links[index].from !== from };
}

function stopOffset(length) {
  return Math.min(18, length * .25);
}

function hideFirewallToast() {
  clearTimeout(firewallToastTimer);
  firewallToast.hidden = true;
}

function showFirewallToast(denied) {
  const [x, y] = positionOf(deviceById.get('firewall'));
  firewallToast.style.left = `${x}px`;
  firewallToast.style.top = `${y - 34}px`;
  firewallToast.dataset.decision = denied ? 'deny' : 'allow';
  firewallToastLabel.textContent = denied ? 'Deny' : 'Allow';
  firewallToast.hidden = false;
  firewallToastTimer = setTimeout(hideFirewallToast, 1700);
}

function renderStopMarker(show, animateStop) {
  const marker = byId('stop-marker');
  marker.setAttribute('visibility', show ? 'visible' : 'hidden');
  marker.classList.toggle('appearing', show && animateStop);
  if (!show) return;
  const { wire, reverse } = findWire(trace.path.at(-2), trace.path.at(-1));
  const length = wire.getTotalLength();
  const offset = stopOffset(length);
  const point = wire.getPointAtLength(reverse ? offset : length - offset);
  marker.setAttribute('transform', `translate(${point.x} ${point.y})`);
}

function renderTrace(animateStop = false) {
  byId('trace-panel').hidden = view === 'brief' && !trace;
  byId('trace-view').hidden = !trace;
  byId('packets').setAttribute('opacity', '0');
  byId('trail').innerHTML = '';
  const end = trace && traceIndex === trace.path.length - 1;
  const packet = tracePackets[trace?.id];
  const denied = Boolean(packet && !firewallAllows(packet));
  renderStopMarker(Boolean(end && denied), animateStop);
  if (trace) {
    const source = endpointConfig.get(packet.from);
    const target = endpointConfig.get(packet.to);
    byId('trace-packet').textContent = `${packet.service} · ${packet.protocol.toUpperCase()}/${packet.port}\n${source.ip} → ${target.ip}`;
    byId('trace-status').textContent = `${traceIndex + 1}/${trace.path.length} · ${trace.steps[traceIndex]}`;
    byId('trace-play').textContent = playing ? 'Pause' : end ? 'Replay' : 'Play';
    byId('trace-step').disabled = end || playing || Boolean(activeHop);
    byId('trail').innerHTML = trace.path.slice(1, traceIndex + 1).map((id, i) => {
      const { wire, reverse } = findWire(trace.path[i], id);
      if (denied && i + 1 === trace.path.length - 1) {
        return `<path class="wire trace-trail trace-blocked" d="${wire.getAttribute('d')}"/>`;
      }
      return `<path class="wire trace-trail ${trace.tone}" d="${wire.getAttribute('d')}" marker-${reverse ? 'start' : 'end'}="url(#arrow)"/>`;
    }).join('');
  }
  document.querySelectorAll('[data-trace]').forEach((button) => button.setAttribute('aria-pressed', String(traces[button.dataset.trace] === trace)));
  renderHighlights();
}

function stopMotion() {
  cancelAnimationFrame(animationFrame);
  clearTimeout(packetMotion);
  hideFirewallToast();
  packetMotion = null;
  activeHop = null;
  playing = false;
}

function selectTrace(next) {
  stopMotion();
  trace = next;
  traceIndex = 0;
  if (next) { setZone(null); openDevice(null); }
  renderTrace();
}

function advance() {
  if (!trace || activeHop || traceIndex >= trace.path.length - 1) return;
  const from = trace.path[traceIndex];
  const to = trace.path[traceIndex + 1];
  const { wire, reverse } = findWire(from, to);
  const packetGroup = byId('packets');
  const packets = [...packetGroup.children];
  const length = wire.getTotalLength();
  const denied = to === 'firewall' && !firewallAllows(tracePackets[trace.id]);
  const distance = denied ? length - stopOffset(length) : length;
  const duration = Math.min(2100, Math.max(1150, distance * 4));
  const stagger = 140;
  const start = performance.now();
  let decisionShown = false;
  activeHop = { from, to, wire };
  byId('trace-step').disabled = true;
  renderHighlights();
  function animate(now) {
    const elapsed = now - start;
    packetGroup.setAttribute('opacity', '1');
    packets.forEach((packet, index) => {
      const position = (elapsed - index * stagger) / duration;
      const visible = position >= 0 && position < 1;
      packet.setAttribute('visibility', visible ? 'visible' : 'hidden');
      if (visible) {
        const point = wire.getPointAtLength(reverse ? length - position * distance : position * distance);
        packet.setAttribute('cx', point.x);
        packet.setAttribute('cy', point.y);
      }
    });
    if (to === 'firewall' && !decisionShown && elapsed >= duration) {
      decisionShown = true;
      showFirewallToast(denied);
    }
    if (elapsed < duration + (packets.length - 1) * stagger) {
      animationFrame = requestAnimationFrame(animate);
      return;
    }
    traceIndex++;
    activeHop = null;
    if (traceIndex === trace.path.length - 1) playing = false;
    renderTrace(denied);
    if (playing) packetMotion = setTimeout(() => { packetMotion = null; advance(); }, 720);
  }
  animationFrame = requestAnimationFrame(animate);
}

function togglePlayback() {
  if (!trace) return;
  if (playing) {
    stopMotion();
    renderTrace();
    return;
  }
  stopMotion();
  if (traceIndex === trace.path.length - 1) traceIndex = 0;
  playing = true;
  renderTrace();
  advance();
}

function setZone(zone) {
  zoneFilter = zone;
  document.querySelectorAll('[data-zone]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.zone === zoneFilter)));
  renderHighlights();
}

// Adapted from G Market Staff PlanningFlowchartView: transform-based pan,
// constrained fit scale, and wheel/button zoom. Connectors use PlanningCanvas.orthoPath.
let pan = { x: 24, y: 24 };
let zoom = 0.92;
let drag;
let calloutPan = null;
let fullscreenOverlay = false;

function syncFullscreen() {
  const expanded = fullscreenOverlay || document.fullscreenElement === planner;
  planner.classList.toggle('presentation', expanded);
  planner.classList.toggle('presentation-overlay', fullscreenOverlay);
  document.documentElement.classList.toggle('presentation-lock', fullscreenOverlay);
  fullscreenButton.textContent = expanded ? 'Exit full screen' : 'Full screen';
  fit();
}

async function toggleFullscreen() {
  if (fullscreenOverlay) {
    fullscreenOverlay = false;
  } else if (document.fullscreenElement === planner) {
    await document.exitFullscreen();
  } else if (planner.requestFullscreen && document.fullscreenEnabled) {
    try {
      await planner.requestFullscreen();
    } catch {
      fullscreenOverlay = true;
    }
  } else {
    fullscreenOverlay = true;
  }
  syncFullscreen();
}

function writeView() {
  world.style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
  world.style.setProperty('--detail-scale', 1 / zoom);
  world.style.setProperty('--detail-width', `${Math.min(265, viewport.clientWidth - 18)}px`);
  if (selected) {
    const [x] = positionOf(deviceById.get(selected));
    const center = Number.parseFloat(callout.style.left);
    callout.style.setProperty('--tail-offset', `${(x - center) * zoom}px`);
  }
  byId('zoom-status').textContent = `${Math.round(zoom * 100)}%`;
}

function fit() {
  calloutPan = null;
  const maxZoom = planner.classList.contains('presentation') ? 3.5 : 1.4;
  zoom = Math.max(.05, Math.min(maxZoom, (viewport.clientWidth - 16) / WIDTH, (viewport.clientHeight - 16) / HEIGHT));
  pan = { x: (viewport.clientWidth - WIDTH * zoom) / 2, y: (viewport.clientHeight - HEIGHT * zoom) / 2 };
  writeView();
  if (selected) keepCalloutVisible();
}

function zoomBy(multiplier, x = viewport.clientWidth / 2, y = viewport.clientHeight / 2) {
  calloutPan = null;
  const maxZoom = planner.classList.contains('presentation') ? 3.5 : 2;
  const next = Math.min(maxZoom, Math.max(.05, zoom * multiplier));
  pan = { x: x - (x - pan.x) * next / zoom, y: y - (y - pan.y) * next / zoom };
  zoom = next;
  writeView();
}

renderDiagram();
byId('trace-options').innerHTML = traces.map((item, index) => `<button type="button" class="trace-option ${item.tone}" data-trace="${index}" aria-pressed="false"><span class="trace-symbol" aria-hidden="true">${firewallAllows(tracePackets[item.id]) ? '◇' : '⊘'}</span><span><strong>${item.title}</strong><small>${item.label}</small></span></button>`).join('');
byId('zone-options').innerHTML = zones.map((zone) => `<button type="button" class="zone-option ${zone.tone}" data-zone="${zone.id}" aria-pressed="false"><span class="zone-mark" aria-hidden="true"></span>${zone.title}<small>VLAN ${zone.vlan}</small></button>`).join('');

const viewTabs = [...document.querySelectorAll('[data-view]')];

function renderBrief() {
  const step = briefSteps[briefIndex];
  const node = deviceById.get(step.device);
  const zone = zoneById.get(node?.zone);
  const title = node?.title ?? step.title;
  briefCaption.innerHTML = `<div class="brief-subtitle"><div><h2>${title}</h2>${zone ? `<p>${zone.title} · VLAN ${zone.vlan}</p>` : ''}</div><ul>${step.points.map((point) => `<li>${point}</li>`).join('')}</ul></div>`;
  byId('brief-progress').textContent = `${briefIndex + 1} of ${briefSteps.length}`;
  byId('brief-previous').disabled = briefIndex === 0;
  byId('brief-next').textContent = briefIndex === briefSteps.length - 1 ? 'Restart brief' : 'Next';
  briefDemos.hidden = !step.demos;
  briefDemos.innerHTML = (step.demos ?? []).map((id) => `<button type="button" class="button" data-brief-trace="${id}">Run ${traceById.get(id).title}</button>`).join('');
  renderHighlights();
}

function goToBriefStep(index) {
  selectTrace(null);
  openDevice(null);
  briefIndex = index;
  renderBrief();
}

function selectView(tab) {
  if (tab.dataset.view === view) return;
  stopMotion();
  openDevice(null);
  hovered = null;
  view = tab.dataset.view;
  const briefing = view === 'brief';
  planner.classList.toggle('briefing-view', briefing);
  byId('brief-controls').hidden = !briefing;
  briefCaption.hidden = !briefing;
  byId('trace-options').hidden = briefing;
  byId('zones-panel').hidden = briefing;
  if (briefing) {
    trace = null;
    traceIndex = 0;
    setZone(null);
  }
  viewport.setAttribute('aria-labelledby', tab.id);
  for (const option of viewTabs) {
    option.setAttribute('aria-selected', String(option === tab));
    option.tabIndex = option === tab ? 0 : -1;
  }
  renderDiagram();
  renderTrace();
  if (briefing) renderBrief();
  fit();
}

for (const [index, tab] of viewTabs.entries()) {
  tab.onclick = () => {
    selectView(tab);
    if (view === 'brief' && !planner.classList.contains('presentation')) toggleFullscreen();
  };
  tab.onkeydown = (event) => {
    const last = viewTabs.length - 1;
    const destinations = { ArrowLeft: index === 0 ? last : index - 1, ArrowRight: index === last ? 0 : index + 1, Home: 0, End: last };
    if (!(event.key in destinations)) return;
    event.preventDefault();
    const next = viewTabs[destinations[event.key]];
    selectView(next);
    next.focus();
  };
}

byId('brief-previous').onclick = () => goToBriefStep(briefIndex - 1);
byId('brief-next').onclick = () => goToBriefStep((briefIndex + 1) % briefSteps.length);
briefDemos.onclick = (event) => {
  const button = event.target.closest('[data-brief-trace]');
  if (!button) return;
  selectTrace(traceById.get(button.dataset.briefTrace));
  togglePlayback();
};
byId('trace-options').onclick = (event) => {
  const button = event.target.closest('[data-trace]');
  if (button) selectTrace(traces[button.dataset.trace]);
};
byId('zone-options').onclick = (event) => {
  const button = event.target.closest('[data-zone]');
  if (button) { selectTrace(null); setZone(zoneFilter === button.dataset.zone ? null : button.dataset.zone); }
};
byId('trace-play').onclick = togglePlayback;
byId('trace-step').onclick = advance;
byId('trace-reset').onclick = () => selectTrace(null);
byId('fit').onclick = fit;
byId('zoom-in').onclick = () => zoomBy(1.2);
byId('zoom-out').onclick = () => zoomBy(1 / 1.2);
byId('open-brief').onclick = () => byId('brief').showModal();
setupIpPanel();
fullscreenButton.onclick = toggleFullscreen;
document.addEventListener('fullscreenchange', syncFullscreen);
document.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]')) return;
  if (view === 'brief' && !event.target.closest('[role="tablist"]') && !event.altKey && !event.ctrlKey && !event.metaKey) {
    if (event.key === 'ArrowRight' && briefIndex < briefSteps.length - 1) {
      event.preventDefault();
      goToBriefStep(briefIndex + 1);
    } else if (event.key === 'ArrowLeft' && briefIndex > 0) {
      event.preventDefault();
      goToBriefStep(briefIndex - 1);
    }
  }
  if (event.key !== 'Escape') return;
  if (selected) {
    const id = selected;
    openDevice(null);
    byId(`device-${id}`).focus();
  } else if (fullscreenOverlay) {
    fullscreenOverlay = false;
    syncFullscreen();
    fullscreenButton.focus();
  }
});

viewport.addEventListener('wheel', (event) => {
  if (!(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  const rect = viewport.getBoundingClientRect();
  zoomBy(event.deltaY > 0 ? 0.9 : 1.12, event.clientX - rect.left, event.clientY - rect.top);
}, { passive: false });
viewport.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || event.target.closest('button, .callout')) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, ox: pan.x, oy: pan.y, moved: false };
  viewport.setPointerCapture(event.pointerId);
});
viewport.addEventListener('pointermove', (event) => {
  if (drag?.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;
  calloutPan = null;
  drag.moved = true;
  viewport.classList.add('dragging');
  pan = { x: drag.ox + dx, y: drag.oy + dy };
  writeView();
});
function finishDrag(event) {
  if (drag?.id !== event.pointerId) return;
  if (!drag.moved && event.type === 'pointerup') openDevice(null);
  drag = null;
  viewport.classList.remove('dragging');
}
viewport.addEventListener('pointerup', finishDrag);
viewport.addEventListener('pointercancel', finishDrag);
new ResizeObserver(() => fit()).observe(viewport);
fit();
