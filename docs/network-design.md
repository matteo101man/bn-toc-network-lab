# Network design

The classroom topology has eight workstations, two switches, one zone-based firewall, and one edge router. An upstream test host represents the higher headquarters network in Packet Tracer.

## VLANs

| VLAN | Zone | Members |
| --- | --- | --- |
| 10 | S1 and S4 support | Administration and sustainment |
| 20 | S2 intelligence | Intelligence and support |
| 30 | S3 operations | Operations 1, Operations 2, and fires support |
| 50 | Deception (DMZ) | Honeypot |
| 60 | S6 signal | Signal workstation, log collector, and switch management interfaces |
| 70 | Services | Shared TOC services |
| 80 | Command group | Mission command workstation |

Each routed VLAN uses `10.42.<VLAN ID>.0/27`. The firewall uses address `.1` in each VLAN. The core-to-firewall trunk carries all seven routed VLANs. The staff trunk excludes the DMZ and Services VLANs.

## Traffic traces

| Source | Destination | Traffic | Firewall decision |
| --- | --- | --- | --- |
| Operations 1 | TOC Services | HTTPS | Allow |
| Mission Command | Upstream test host | HTTPS | Allow |
| Honeypot | S6 log collector | Syslog | Allow |
| Honeypot | Operations 1 | HTTPS | Deny |
| S1 workstation | Core switch management interface | SSH | Deny |

The web app defines the trace paths in [`network.mjs`](../public/scripts/network.mjs). It checks the source, destination, protocol, and port against the rules in [`address-plan.mjs`](../public/scripts/address-plan.mjs). The [reference IOS configuration](../public/scripts/ios-config.mjs) uses the same rule data.
