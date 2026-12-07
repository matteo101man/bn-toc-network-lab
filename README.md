# BN TOC Network Lab

The BN TOC Network Lab is an interactive classroom model of a battalion tactical operations center. It shows how eight workstations use shared services and how a firewall controls traffic between network zones.

## Source code

The web app uses HTML, CSS, SVG, and JavaScript modules. The browser loads the modules directly. Python supports local hosting and Packet Tracer lab generation. The Windows installer uses Inno Setup.

### Web app

| File | What it contains and does |
| --- | --- |
| [`public/index.html`](public/index.html) | Defines the page, view tabs, controls, and dialogs. Loads `app.mjs`. |
| [`public/styles.css`](public/styles.css) | Sets the layout, colors, device labels, and animations for packet movement and firewall decisions. |
| [`app.mjs`](public/scripts/app.mjs) | Draws the devices and links, changes views, and handles zoom, pan, and full screen. Runs the trace controls and shows where the firewall allows or blocks a packet. |
| [`network.mjs`](public/scripts/network.mjs) | Defines the zones, devices, logical connections, and five trace paths. It also holds the text shown at each trace step. |
| [`address-plan.mjs`](public/scripts/address-plan.mjs) | Defines the IP addresses, VLAN gateways, port assignments, and firewall rules. Matches each sample packet against those rules. |
| [`floor-plan.mjs`](public/scripts/floor-plan.mjs) | Defines the TOC rooms, device positions, and cable routes for the physical view. |
| [`port-labels.mjs`](public/scripts/port-labels.mjs) | Places backbone and access port labels on both diagram views. Reads the access port assignments from the address plan. |
| [`brief.mjs`](public/scripts/brief.mjs) | Holds the briefing sequence, card text, and the traces available from each card. |
| [`ip-panel.mjs`](public/scripts/ip-panel.mjs) | Builds the IP plan tables and the controls for viewing and downloading the IOS configuration. |
| [`ios-config.mjs`](public/scripts/ios-config.mjs) | Uses the address plan and firewall rules to generate Cisco IOS commands for the edge router, firewall, core switch, and access switch. |
| [`public/assets/`](public/assets/) | Holds the device artwork used in the logical and physical views. |

### Hosting, installer, and Packet Tracer

| File | What it contains and does |
| --- | --- |
| [`firebase.json`](firebase.json) | Tells Firebase Hosting to serve `public/` and sets response headers for the site. |
| [`serve.py`](serve.py) | Serves `public/` on the local computer with Python's standard library. Sets the JavaScript media type so browsers can load the modules. |
| [`installer/windows.iss`](installer/windows.iss) | Builds the Windows installer. Sets the installation folder, checks the required tools, creates `.venv`, and adds the launch shortcut to the lab folder. |
| [`installer/launch-firebase.py`](installer/launch-firebase.py) | Starts the Firebase Hosting emulator on port 5000 with a demo project. Opens the lab in the browser when the server is ready. |
| [`packet-tracer/build-packet-tracer.py`](packet-tracer/build-packet-tracer.py) | Reads the topology and IOS commands through Node.js. Uses them to generate the `.pkt` file and checks the saved device and link counts. |
| [`packet-tracer/requirements.txt`](packet-tracer/requirements.txt) | Pins the Python dependency that writes the Packet Tracer file. |

To change a device or trace path, edit `network.mjs`. To change which traffic the firewall permits, edit `address-plan.mjs`. The browser traces and IOS export use that same rule data. See the [network design notes](docs/network-design.md) for the VLAN and traffic tables.

## Get started

### Open the lab in your browser

[Open the live lab](https://bn-toc-network-lab.web.app/) and select **Logical topology**, **Physical layout**, or **Brief**. To watch a packet move through the network, select a traffic trace and click **Play**. You can use the browser version without an account or an installation.

### Install the lab on Windows

1. [Download the Windows installer](https://github.com/matteo101man/bn-toc-network-lab/releases/latest/download/BN-TOC-Network-Lab-Setup.exe).
2. Open **BN-TOC-Network-Lab-Setup.exe** and choose a folder. If you downloaded the installer by itself, Setup suggests a **BN TOC Network Lab** folder beside it. If you put the installer in a downloaded or cloned project folder, Setup suggests that folder and uses its existing source files.
3. Keep **Install Git and the lab generator packages** selected if you want to rebuild the Packet Tracer file.
4. Open **Launch BN TOC Network Lab** in the folder you chose. It starts the Firebase Hosting emulator at [http://127.0.0.1:5000](http://127.0.0.1:5000/) and opens the lab in your browser. Press **Ctrl+C** in the server window to stop it.

Setup uses Windows Package Manager (WinGet) to download missing tools. Keep your internet connection on during setup. Node.js runs the Firebase emulator with a demo project. You can use it without signing in to Firebase. Python creates the lab's `.venv` folder and runs the shortcut. For the simulator itself, see [Optional verification with Packet Tracer](#optional-verification-with-packet-tracer).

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

## Work with the source code

### Run the web app on your computer

The web app is static HTML, CSS, JavaScript, and artwork. For the same local setup as the Windows shortcut, install [Node.js](https://nodejs.org/en/download) and run this command from the project folder. The emulator serves the app at port 5000.

```sh
npx --yes firebase-tools@15.10.0 emulators:start --only hosting --project demo-bn-toc-network-lab
```

#### Lightweight Python option

You can also serve the same web files with Python 3.10 or later and a web browser. This option uses Python's built-in tools.

#### 1. Install Python

**Windows.** Open PowerShell from the Start menu and run this command.

```powershell
winget install --id Python.Python.3.12 --exact --source winget
```

When the installation finishes, close PowerShell and open it again. Run `py --version` to check the installation. If Windows cannot find `winget`, download the Windows installer from [python.org](https://www.python.org/downloads/windows/). Select **Add Python to PATH** if the installer shows that option. If `py` is unavailable, use `python` in the Windows commands below.

**macOS.** Download and open the [Python installer for macOS](https://www.python.org/downloads/macos/). If you already use Homebrew, you can run `brew install python` instead. Open a new Terminal window and run `python3 --version`.

**Ubuntu or Debian.** Open Terminal and run these commands.

```sh
sudo apt update
sudo apt install python3-full
python3 --version
```

#### 2. Download and extract the project

1. On the GitHub repository page, select **Code → Download ZIP**.
2. Extract the ZIP file. Open the folder that contains `README.md` and `serve.py`.
3. Open a terminal in that folder. On Windows, click the File Explorer address bar, type `powershell`, and press **Enter**. On macOS, type `cd` followed by a space in Terminal, drag the extracted folder into Terminal, and press **Return**. On Linux, use your file manager's **Open in Terminal** command if available.

#### 3. Start the app

On Windows, run this command.

```powershell
py serve.py
```

On macOS or Linux, run this command.

```sh
python3 serve.py
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000/) in your browser. Keep the terminal open while you use the app. Press **Ctrl+C** to stop it. If the terminal says port 8000 is in use, add `--port 8001` to the command and open the address it prints.

## Optional verification with Packet Tracer

Use Cisco Packet Tracer if you want to check the network configuration or test a traffic flow in a simulator. The included lab file was built with Packet Tracer 9.0.1.

### Install Packet Tracer and open the lab

1. Go to the [Cisco Networking Academy download page](https://www.netacad.com/resources/lab-downloads). Sign in or create an account if Cisco asks you to.
2. Download the Packet Tracer installer for your computer. Open it and follow the setup steps. See [Cisco’s installation guide](https://www.netacad.com/skillsforall/files/Cisco_Packet_Tracer_Download_and_Installation_Instructions.pdf) for Windows, macOS, and Ubuntu.
3. Start Packet Tracer. If it asks you to sign in, use the same Cisco account and return to Packet Tracer after sign-in.
4. [Download BN TOC Network Lab.pkt](https://github.com/matteo101man/bn-toc-network-lab/raw/refs/heads/main/packet-tracer/BN%20TOC%20Network%20Lab.pkt) and save it to your **Downloads** folder.
5. In Packet Tracer, choose **File → Open**. Select **BN TOC Network Lab.pkt** from **Downloads**.

### Regenerate the Packet Tracer file

Use these steps to build a new `.pkt` file after you change the network data. Install Python as shown above and install Packet Tracer 9.0.1 with its bundled zone-based firewall exercise.

**Windows.** If you need Git or Node.js, open PowerShell and run the applicable commands. Then open a new PowerShell window in the project folder.

```powershell
winget install --id Git.Git --exact --source winget
winget install --id OpenJS.NodeJS.LTS --exact --source winget
git --version
node --version
```

If `winget` is unavailable, use the official [Git for Windows](https://git-scm.com/install/windows) and [Node.js](https://nodejs.org/en/download) installers. Create a project environment and run the generator.

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r packet-tracer/requirements.txt
.\.venv\Scripts\python.exe packet-tracer/build-packet-tracer.py
```

**macOS or Linux.** On macOS, install [Node.js](https://nodejs.org/en/download) and run `xcode-select --install` if Git is unavailable. On Ubuntu or Debian, run `sudo apt install git nodejs`. Run `git --version` and `node --version` to check both installations. Then run these commands in the project folder.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r packet-tracer/requirements.txt
.venv/bin/python packet-tracer/build-packet-tracer.py --installation "/path/to/packet-tracer"
```

Replace `/path/to/packet-tracer` with the folder that contains Packet Tracer's `saves` directory. Add `--installation` on Windows if you used a different installation folder. The generator saves the new lab in `packet-tracer/`.

## License

The project source code and documentation use the [MIT License](LICENSE).
