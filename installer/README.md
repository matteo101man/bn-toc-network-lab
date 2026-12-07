# Build the Windows installer

Install [Inno Setup 6](https://jrsoftware.org/isinfo.php). Open a terminal in the repository folder and run this command. Use the path to `ISCC.exe` from your installation.

```powershell
& "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe" installer/windows.iss
```

The compiler writes `installer/output/BN-TOC-Network-Lab-Setup.exe`. Setup puts the launch shortcut, `.venv`, and Firebase Hosting tools in the selected folder. It uses the source files already in a downloaded or cloned project folder. For a standalone download, Setup suggests a lab folder next to the installer.

Setup checks Python and Node.js and installs them if needed. The shortcut starts the Firebase Hosting emulator on port 5000 with the demo project ID. The generator tools option checks or installs Git and adds the generator packages to `.venv`.

Setup includes the `.pkt` file. Install Cisco Packet Tracer separately to open it.
