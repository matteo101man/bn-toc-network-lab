# BN TOC Network Lab

[Open the live lab](https://bn-toc-network-lab.web.app/)

The BN TOC Network Lab is an interactive classroom model of a battalion tactical operations center. It shows how eight workstations use shared services and how a firewall controls traffic between network zones.

![Logical topology with the TOC workstations, network zones, and traffic trace controls](docs/topology.png)

## Use the lab

| View or control | What it shows |
| --- | --- |
| **Logical topology** | See the devices, links, port labels, and virtual LANs (VLANs). Select a device to see its role. |
| **Physical layout** | See where the same devices sit in the classroom TOC. |
| **Brief** | Present the design in full screen. Step through the design decisions and run selected traffic traces. |
| **Traffic traces** | Play, pause, replay, or step through five sample routes. A red X marks a blocked packet. |
| **IP plan** | See the addresses, gateways, VLANs, and firewall rules. Download the reference Cisco IOS configuration. |

## How it works

The switches keep the seven routed VLANs separate. The firewall is the gateway for each VLAN. It permits traffic that matches an approved rule and blocks other traffic between zones.

The honeypot uses a core switch port on DMZ VLAN 50. The firewall permits HTTP from the upstream test host to the honeypot. It also permits the honeypot to send syslog to the S6 collector on VLAN 60. The **Honeypot to staff** trace shows an attempted connection stopping at the firewall.

The browser animates predefined packet paths and checks them against the firewall rules in the IP plan. The traces are visual models. They send no packets to the addresses in the diagram.

## Technology and files

| File or directory | Purpose |
| --- | --- |
| [`public/`](public/) | Static site built with HTML, CSS, JavaScript modules, and SVG. The browser runs the site without a JavaScript framework, a build step, or an application server. |
| [`network.mjs`](public/network.mjs) and [`floor-plan.mjs`](public/floor-plan.mjs) | Define the devices, links, traffic paths, and room layout. |
| [`address-plan.mjs`](public/address-plan.mjs) and [`ios-config.mjs`](public/ios-config.mjs) | Define IP addresses and firewall rules and generate the reference IOS configuration. |
| [`brief.mjs`](public/brief.mjs) | Defines the presentation cards and links them to traffic traces. |
| [`firebase.json`](firebase.json) | Configures Firebase Hosting for the static site. |
| [`build-packet-tracer.py`](build-packet-tracer.py) | Uses Python and Node.js to generate a Cisco Packet Tracer lab from the same project data. |

## Run locally

Start a static server from the repository root.

```sh
python -m http.server 8000 --directory public
```

Open [localhost:8000](http://localhost:8000/). If the server assigns the wrong media type to `.mjs` files, use the Firebase Hosting emulator.

```sh
npx firebase-tools emulators:start --only hosting --project demo-bn-toc-network-lab
```

## Generate the Packet Tracer lab

Install Git, Node.js, Python 3.10 or later, and Cisco Packet Tracer 9.0.1 with its bundled zone-based firewall exercise. Use `--installation` if Packet Tracer uses a different installation path.

```sh
python -m pip install "packet-tracer-pkt-format @ git+https://github.com/aacanadaa/packet-tracer-pkt-format.git@3edcc65e56a51f381643ccc1a99b63423f0626c1"
python build-packet-tracer.py
```

Open `BN TOC Network Lab.pkt` in Packet Tracer. The generator checks the device and link counts in the saved file. The five packet flows still need verification in Packet Tracer.
