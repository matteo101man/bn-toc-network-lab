// The order follows the visual rows of the logical topology, from left to right.
export const briefSteps = [
  { device: 'cloud', points: [
    'This cloud represents the higher headquarters network outside the TOC.',
    'The cloud shows the network boundary. The exercise leaves the transmission method open.',
  ] },
  { device: 'router', points: [
    'The edge router forwards traffic between the upstream network and the firewall.',
    'The firewall checks traffic before it can enter the TOC network.',
  ] },
  { device: 'firewall', demos: ['upstream', 'denied'], points: [
    'The firewall applies separate rules to the upstream network, the DMZ, and each TOC VLAN.',
    'The upstream test host can reach the honeypot on TCP port 80. The honeypot can send syslog to the S6 collector on UDP port 514.',
    'The firewall blocks other cross-zone traffic that involves the honeypot.',
  ] },
  { device: 'decoy', demos: ['monitoring', 'dmz-denied'], points: [
    'The honeypot uses a core switch port in DMZ VLAN 50. This keeps it separate from staff devices and uses the existing switch.',
    'The firewall lets the upstream test host reach the decoy. The decoy can record what the host does after it connects. A firewall drop log records only the blocked attempt.',
    'The firewall permits syslog to the S6 collector on VLAN 60. It blocks the decoy if it tries to connect to a staff workstation.',
  ] },
  { device: 'access', points: [
    'Each access port places a staff workstation in its assigned VLAN.',
    'The trunk carries the staff VLANs to the core. More access ports can support more workstations.',
  ] },
  { device: 'core', points: [
    'The core switch connects the access switch, the servers, and the firewall.',
    'The core sends VLAN 50 traffic to the firewall over a tagged link. The staff switch link carries no VLAN 50 traffic.',
  ] },
  { device: 'services', demos: ['services'], points: [
    'This VLAN contains the shared services for the TOC.',
    'Staff use the services their roles require. The firewall checks those requests.',
  ] },
  { device: 'ws01', points: [
    'The first S3 workstation uses approved TOC services to share information.',
    'Both S3 Operations workstations use the same VLAN because they require the same services.',
  ] },
  { device: 'ws02', points: [
    'The second S3 workstation supports the same staff workflow as WS-01.',
    'Both stations use the same access rules. The network can add more S3 workstations under those rules.',
  ] },
  { device: 'ws04', points: [
    'Fires support shares the S3 VLAN for this exercise.',
    'This workstation needs the same approved collaboration services as the two Operations workstations.',
  ] },
  { device: 'ws03', points: [
    'S2 staff use a separate Intelligence VLAN to limit direct access from other staff sections.',
    'S2 staff share information through approved TOC services.',
  ] },
  { device: 'ws05', points: [
    'S4 staff share the Support VLAN with S1. Both sections use approved TOC services.',
    'Traffic between S1 and S4 stays on the switch when both hosts use the same VLAN.',
  ] },
  { device: 'ws06', points: [
    'The commander and staff use a separate Command Group VLAN for approved reporting and external services.',
    'The firewall checks each request before it can go to the upstream network.',
  ] },
  { device: 'ws07', demos: ['denied'], points: [
    'S1 staff share the Support VLAN with S4 and use approved personnel and administrative services.',
    'The firewall blocks Support requests for S6 network device management.',
  ] },
  { device: 'collector', points: [
    'The collector receives honeypot syslog on UDP port 514. The firewall permits this traffic only from the decoy to this collector.',
    'Signal staff review the logs and alerts from a workstation on the same S6 VLAN.',
  ] },
  { device: 'ws08', points: [
    'Signal staff use this workstation to manage network devices and review alerts.',
    'A restricted VLAN separates network management from routine staff access.',
  ] },
  { title: 'Failure and growth', points: [
    'A firewall failure stops traffic through the boundary and between VLANs. Keep a configured spare and practice the restore procedure.',
    'A core switch failure disconnects users and services. Keep a spare core switch and a current configuration.',
    'Add access switches or workstations under the existing VLAN and firewall rules.',
  ] },
  { title: 'Exercise requirements', points: [
    'The diagram shows eight workstations, their section VLANs, the external boundary, and the isolated DMZ.',
    'The traces show permitted service and upstream traffic, alerts to S6, and blocked requests from Support and the DMZ.',
    'The Physical layout tab shows where the same devices sit in the classroom TOC.',
  ] },
];
