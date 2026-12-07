# Build the Windows installer

Install [Inno Setup 6](https://jrsoftware.org/isinfo.php). Open a terminal in the repository folder and run this command. Use the path to `ISCC.exe` from your installation.

```powershell
& "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe" installer/windows.iss
```

The compiler writes `installer/output/BN-TOC-Network-Lab-Setup.exe`. Setup installs the web app, adds a Start menu shortcut, and creates a `.venv` under the lab install folder. It downloads Python if a compatible installation is unavailable. The generator tools option also checks or installs Git and Node.js and adds the generator packages to `.venv`.

Setup includes the `.pkt` file. Install Cisco Packet Tracer separately to open it.
