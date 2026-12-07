# BN TOC Network Lab

The BN TOC Network Lab is an interactive classroom model of a battalion tactical operations center. It shows how eight workstations use shared services and how a firewall controls traffic between network zones.

## Get started

### Open the lab in your browser

[Open the live lab](https://bn-toc-network-lab.web.app/) and select **Logical topology**, **Physical layout**, or **Brief**. To watch a packet move through the network, select a traffic trace and click **Play**. You can use the browser version without an account or an installation.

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
| [`network.mjs`](public/scripts/network.mjs) and [`floor-plan.mjs`](public/scripts/floor-plan.mjs) | Define the devices, links, traffic paths, and room layout. |
| [`address-plan.mjs`](public/scripts/address-plan.mjs) and [`ios-config.mjs`](public/scripts/ios-config.mjs) | Define IP addresses and firewall rules and generate the reference IOS configuration. |
| [`brief.mjs`](public/scripts/brief.mjs) | Defines the presentation cards and links them to traffic traces. |
| [`firebase.json`](firebase.json) | Configures Firebase Hosting for the static site. |
| [`public/assets/`](public/assets/) | Device artwork used in the topology and physical views. |
| [`packet-tracer/`](packet-tracer/) | Ready-to-open lab, Python generator, and its pinned dependency. The generator reads the same project data with Node.js. |
| [`docs/`](docs/) | Topology screenshot and [network design notes](docs/network-design.md). |

## Work with the source code

### Run the web app on your computer

1. On the repository page, click **Code → Download ZIP**. Extract the ZIP file and open the extracted folder.
2. Open a terminal in that folder. On Windows, click the address bar in File Explorer, type `powershell`, and press **Enter**. On macOS, open Terminal, type `cd` followed by a space, drag the extracted folder into the Terminal window, and press **Return**.
3. Run the command below. If you need Python, use the [official Python download page](https://www.python.org/downloads/). On Windows, try `py` in place of `python` if needed. On macOS or Linux, try `python3`.

   ```sh
   python -m http.server 8000 --directory public
   ```

4. Open [http://localhost:8000](http://localhost:8000/) in your browser. Keep the terminal open while you use the app. Press **Ctrl+C** in the terminal to stop it.

If the page opens but the diagram stays blank, use the Firebase Hosting emulator instead. This command requires Node.js. Open the local address that the emulator displays.

```sh
npx firebase-tools emulators:start --only hosting --project demo-bn-toc-network-lab
```

## Optional verification with Packet Tracer

Use Cisco Packet Tracer if you want to check the network configuration or test a traffic flow in a simulator. The included lab file was built with Packet Tracer 9.0.1.

### Install Packet Tracer and open the lab

1. Go to the [Cisco Networking Academy download page](https://www.netacad.com/resources/lab-downloads). Sign in or create an account if Cisco asks you to.
2. Download the Packet Tracer installer for your computer. Open it and follow the setup steps. See [Cisco’s installation guide](https://www.netacad.com/skillsforall/files/Cisco_Packet_Tracer_Download_and_Installation_Instructions.pdf) for Windows, macOS, and Ubuntu.
3. Start Packet Tracer. If it asks you to sign in, use the same Cisco account and return to Packet Tracer after sign-in.
4. [Download BN TOC Network Lab.pkt](https://github.com/matteo101man/bn-toc-network-lab/raw/refs/heads/main/packet-tracer/BN%20TOC%20Network%20Lab.pkt) and save it to your **Downloads** folder.
5. In Packet Tracer, choose **File → Open**. Select **BN TOC Network Lab.pkt** from **Downloads**.

### Regenerate the Packet Tracer file

This step is for people who want to build a new `.pkt` file after changing the network data. Install Git, Node.js, Python 3.10 or later, and Cisco Packet Tracer 9.0.1 with its bundled zone-based firewall exercise. Use `--installation` if Packet Tracer uses a different installation path.

```sh
python -m pip install -r packet-tracer/requirements.txt
python packet-tracer/build-packet-tracer.py
```

The generator saves the lab in `packet-tracer/` and checks the device and link counts.
