"""Build the TOC topology offline using Node.js and packet-tracer-pkt-format 3.1.1."""

import argparse
import ipaddress
import json
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET

from pkt_core import decode
from pkt_core.builder import Lab
from pkt_core.models import Lab as SavedLab


LAB_DIR = Path(__file__).resolve().parent
ROOT = LAB_DIR.parent
DEFAULT_INSTALL = Path('C:/Program Files/Cisco Packet Tracer 9.0.1')
TOC_MODELS = {
    'cloud': ('Server-PT', 'Upstream Test Host'),
    'router': ('2911', 'Edge Router'),
    'firewall': ('1941', 'Boundary Firewall'),
    'core': ('2960-24TT', 'Core Switch'),
    'access': ('2960-24TT', 'Staff Access Switch'),
    'services': ('Server-PT', 'TOC Services'),
    'decoy': ('Server-PT', 'Honeypot'),
    'collector': ('Server-PT', 'Log Collector'),
}
UPLINK_PORTS = {
    ('cloud', 'router'): ('FastEthernet0', 'GigabitEthernet0/1'),
    ('router', 'firewall'): ('GigabitEthernet0/0', 'GigabitEthernet0/1'),
    ('firewall', 'core'): ('GigabitEthernet0/0', 'GigabitEthernet0/1'),
    ('core', 'access'): ('GigabitEthernet0/2', 'GigabitEthernet0/1'),
}


def planner():
    source = '''
      import { devices, links } from './public/scripts/network.mjs';
      import { endpoints, vlanPlan, staffTrunk, transit, upstream } from './public/scripts/address-plan.mjs';
      import { iosConfigurations } from './public/scripts/ios-config.mjs';
      console.log(JSON.stringify({ devices, links, endpoints, vlanPlan, staffTrunk,
        transit, upstream, configs: iosConfigurations().map(([, commands]) => commands) }));
    '''
    result = subprocess.run(
        ['node', '--input-type=module', '-e', source], cwd=ROOT, check=True,
        capture_output=True, encoding='utf-8',
    )
    return json.loads(result.stdout)


def firewall_template(installation, clean_template):
    # Copy the 1941 simulated security feature set from Cisco's bundled ZBF lab.
    sample = installation / 'saves/03 Cybersecurity/Zone Based Firewall (ZFW)/ZfwIpv6.pkt'
    networks = ET.fromstring(decode(sample).xml)
    for device in networks.findall('NETWORK/DEVICES/DEVICE'):
        if device.find('ENGINE/TYPE').get('model') == '1941':
            clean = ET.fromstring(clean_template)
            engine = clean.find('ENGINE')
            engine.remove(engine.find('LICENSE_MANAGER'))
            engine.append(device.find('ENGINE/LICENSE_MANAGER'))
            return ET.tostring(clean, encoding='utf-8')
    raise ValueError(f'Cisco ZBF sample has no 1941 model: {sample}')


def running_config(commands):
    """Write show-running-config syntax and expand the reference CLI ranges."""
    lines = ['!']
    index = 2
    while index < len(commands):
        command = commands[index]
        port_range = re.fullmatch(r'interface range FastEthernet0/(\d+) - (\d+)', command)
        if port_range:
            first, last = map(int, port_range.groups())
            end = commands.index(' exit', index + 1)
            for port in range(first, last + 1):
                lines.extend([f'interface FastEthernet0/{port}', *commands[index + 1:end], '!'])
            index = end + 1
            continue
        if command == ' exit':
            lines.append('!')
        elif not command.lstrip().startswith(('exit', '!')):
            lines.append(command)
        index += 1
    return lines


def add_end_device_services(engine, role):
    for tag, field, enabled in (
        ('HTTP_SERVER', 'ENABLED', role == 'decoy'),
        ('HTTPS_SERVER', 'HTTPSENABLED', role in ('cloud', 'services')),
        ('SYSLOG_SERVER', 'ENABLED', role == 'collector'),
        ('DNS_SERVER', 'ENABLED', False),
        ('TFTP_SERVER', 'ENABLED', False),
        ('FTP_SERVER', 'ENABLED', False),
        ('NTP_SERVER', 'ENABLED', False),
        ('ACS_SERVER', 'ENABLED', False),
        ('EMAIL_SERVER', 'SMTP_ENABLED', False),
        ('EMAIL_SERVER', 'POP3_ENABLED', False),
    ):
        setting = engine.find(f'{tag}/{field}')
        if setting is not None:
            setting.text = str(int(enabled))
    for path in ('ACS_SERVER/USERS', 'ACS_SERVER/ACS_CLIENTS', 'FTP_SERVER/USER_ACCOUNT_MNGR',
                 'DHCP_SERVERS/ASSOCIATED_PORTS'):
        container = engine.find(path)
        if container is not None:
            del container[:]


def cable_ports(pair, endpoints):
    if pair in UPLINK_PORTS:
        return UPLINK_PORTS[pair]
    for end in pair:
        endpoint = endpoints[end]
        attachment = re.fullmatch(r'(Core|Access) Fa(\d+/\d+)', endpoint['attachment'])
        if attachment:
            switch, address = attachment.groups()
            adjacent = pair[1] if end == pair[0] else pair[0]
            if adjacent == switch.lower():
                access_port = f'FastEthernet{address}'
                return ('FastEthernet0', access_port) if end == pair[0] else (access_port, 'FastEthernet0')
    raise ValueError(f'Missing planner port assignment for {pair}')


def build(installation, output):
    spec = planner()
    endpoints = {row['id']: row for row in spec['endpoints']}
    configs = dict(zip(('firewall', 'router', 'core', 'access'), spec['configs'], strict=True))
    switch_vlans = {'core': spec['vlanPlan'], 'access': spec['staffTrunk']}
    lab = Lab()
    lab.models['1941'] = firewall_template(installation, lab.models['1941'])
    lab.prune_seed_devices()
    ids = {}

    for device in spec['devices']:
        role = device['id']
        model, label = TOC_MODELS.get(role, ('PC-PT', f"{device['meta']} {device['title']}"))
        address = endpoints.get(role)
        host = None
        if model in ('PC-PT', 'Server-PT'):
            mask = str(ipaddress.IPv4Network(f"0.0.0.0/{address['prefix']}").netmask)
            host = (address['ip'], mask, address['gateway'])
        config = running_config(configs[role]) if role in configs else None
        ids[role] = lab.add_device(model, label, device['x'], device['y'], ios_config=config, pc_ip=host)
        engine = lab.devs[-1].find('ENGINE')
        if config:
            startup = engine.find('STARTUPCONFIG')
            startup.clear()
            for line in config:
                ET.SubElement(startup, 'LINE').text = line
        if role in switch_vlans:
            database = engine.find('VLANS')
            for zone in switch_vlans[role]:
                ET.SubElement(database, 'VLAN', number=zone['vlan'], name=zone['iosZone'])
            ET.SubElement(database, 'VLAN', number='999', name='PARKED-NATIVE')
        if role in ('router', 'firewall'):
            ports = engine.findall('MODULE//PORT')
            for port in ports[:2]:
                port.find('POWER').text = 'true'
            transit = spec['transit']
            upstream = spec['upstream']
            if role == 'router':
                routed = [(ports[0], transit['edge'], transit['mask']), (ports[1], upstream['edge'], upstream['mask'])]
            else:
                routed = [(ports[1], transit['firewall'], transit['mask'])]
            for port, ip, mask in routed:
                port.find('IP').text = ip
                port.find('SUBNET').text = mask
        if model == 'Server-PT':
            add_end_device_services(engine, role)

    for link in spec['links']:
        a, b = link['from'], link['to']
        port_a, port_b = cable_ports((a, b), endpoints)
        lab.link(ids[a], port_a, ids[b], port_b)
        if (a, b) in [('cloud', 'router'), ('router', 'firewall'), ('core', 'access')]:
            lab.net.find('LINKS')[-1].find('CABLE/TYPE').text = 'eCrossOver'

    output.parent.mkdir(parents=True, exist_ok=True)
    lab.save(output)
    saved = SavedLab.from_bytes(decode(output).xml)
    if len(saved.devices) != len(spec['devices']) or len(saved.links) != len(spec['links']):
        raise ValueError('Device or cable count changed during the file round trip')
    print(f'{output}\nVerified {len(saved.devices)} devices and {len(saved.links)} cables in the saved .pkt.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--installation', type=Path, default=DEFAULT_INSTALL)
    parser.add_argument('--output', type=Path, default=LAB_DIR / 'BN TOC Network Lab.pkt')
    options = parser.parse_args()
    build(options.installation, options.output)
