#define AppVersion "1.1.0"
#define FirebaseVersion "15.10.0"

[Setup]
AppId={{9BBA2763-C065-4BFA-8AF2-AFC54D848129}
AppName=BN TOC Network Lab
AppVersion={#AppVersion}
AppPublisher=BN TOC Network Lab
AppPublisherURL=https://github.com/matteo101man/bn-toc-network-lab
DefaultDirName={code:DefaultInstallDirectory}
UsePreviousAppDir=no
DisableDirPage=no
DisableProgramGroupPage=yes
Uninstallable=no
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
MinVersion=10.0.17763
OutputDir=output
OutputBaseFilename=BN-TOC-Network-Lab-Setup
Compression=lzma2
WizardStyle=modern
SetupLogging=yes

[Tasks]
Name: "devtools"; Description: "Install Git and the lab generator packages"; GroupDescription: "Optional Packet Tracer generator tools"

[Files]
Source: "..\public\*"; DestDir: "{app}\public"; Flags: ignoreversion recursesubdirs createallsubdirs; Check: not HasSourceCheckout
Source: "..\packet-tracer\BN TOC Network Lab.pkt"; DestDir: "{app}\packet-tracer"; Flags: ignoreversion; Check: not HasSourceCheckout
Source: "..\packet-tracer\build-packet-tracer.py"; DestDir: "{app}\packet-tracer"; Flags: ignoreversion; Check: not HasSourceCheckout
Source: "..\packet-tracer\requirements.txt"; DestDir: "{app}\packet-tracer"; Flags: ignoreversion; Check: not HasSourceCheckout
Source: "..\serve.py"; DestDir: "{app}"; Flags: ignoreversion; Check: not HasSourceCheckout
Source: "..\firebase.json"; DestDir: "{app}"; Flags: ignoreversion; Check: not HasSourceCheckout
Source: "launch-firebase.py"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{app}\Launch BN TOC Network Lab"; Filename: "{app}\.venv\Scripts\python.exe"; Parameters: """{app}\launch-firebase.py"""; WorkingDir: "{app}"

[Run]
Filename: "{app}\.venv\Scripts\python.exe"; Parameters: """{app}\launch-firebase.py"""; WorkingDir: "{app}"; Description: "Open BN TOC Network Lab"; Flags: postinstall nowait skipifsilent

[Code]
function SetEnvironmentVariable(Name, Value: String): Boolean;
  external 'SetEnvironmentVariableW@kernel32.dll stdcall';

function IsSourceCheckout(const Dir: String): Boolean;
begin
  Result := FileExists(AddBackslash(Dir) + 'README.md') and
    FileExists(AddBackslash(Dir) + 'firebase.json') and
    FileExists(AddBackslash(Dir) + 'public\index.html') and
    FileExists(AddBackslash(Dir) + 'packet-tracer\requirements.txt');
end;

function HasSourceCheckout: Boolean;
begin
  Result := IsSourceCheckout(ExpandConstant('{app}'));
end;

function DefaultInstallDirectory(Param: String): String;
var
  SourceDir: String;
begin
  SourceDir := ExpandConstant('{src}');
  if IsSourceCheckout(SourceDir) then
    Result := SourceDir
  else
    Result := AddBackslash(SourceDir) + 'BN TOC Network Lab';
end;

procedure RefreshPath;
var
  MachinePath, UserPath: String;
begin
  RegQueryStringValue(HKLM, 'SYSTEM\CurrentControlSet\Control\Session Manager\Environment', 'Path', MachinePath);
  RegQueryStringValue(HKCU, 'Environment', 'Path', UserPath);
  SetEnvironmentVariable('Path', GetEnv('Path') + ';' + MachinePath + ';' + UserPath);
end;

function RunCommand(const Command: String; Show: Integer): Boolean;
var
  ResultCode: Integer;
begin
  Result := Exec(ExpandConstant('{cmd}'), '/d /c ' + Command, '', Show, ewWaitUntilTerminated, ResultCode);
  if Result then
    Result := ResultCode = 0;
end;

function EnsureTool(const Check, PackageId, DisplayName: String): Boolean;
var
  WinGet: String;
  ResultCode: Integer;
begin
  Result := RunCommand(Check, SW_HIDE);
  if Result then
    exit;

  WinGet := ExpandConstant('{localappdata}\Microsoft\WindowsApps\winget.exe');
  if not FileExists(WinGet) then
    WinGet := 'winget.exe';
  WizardForm.StatusLabel.Caption := 'Installing ' + DisplayName + ' with Windows Package Manager...';
  if Exec(WinGet, 'install --id ' + PackageId + ' --exact --source winget --silent --no-upgrade ' +
    '--accept-source-agreements --accept-package-agreements --disable-interactivity',
    '', SW_SHOW, ewWaitUntilTerminated, ResultCode) then
    Log(DisplayName + ' WinGet exit code: ' + IntToStr(ResultCode));
  RefreshPath;
  Result := RunCommand(Check, SW_HIDE);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  RefreshPath;
  if not EnsureTool('py -3 -c "import sys; assert sys.version_info >= (3, 10)"', 'Python.Python.3.12', 'Python') then
    Result := 'Setup could not start Python 3.10 or later. Install it through Windows Package Manager or python.org, then run Setup again.'
  else if not EnsureTool('node -e "process.exit(Number(process.versions.node.split(''.'')[0]) < 20 ? 1 : 0)" && npm --version',
    'OpenJS.NodeJS.LTS', 'Node.js') then
    Result := 'Setup needs Node.js 20 or later with npm. Update Node.js through Windows Package Manager or nodejs.org and run Setup again.'
  else if WizardIsTaskSelected('devtools') then
    if not EnsureTool('git --version', 'Git.Git', 'Git') then
      Result := 'Setup could not start Git. Check Windows Package Manager or clear the generator tools option and try again.';
end;

procedure RemoveLegacyShortcut;
var
  LegacyLink, LegacyPython, TargetPath, Arguments: String;
  Shell, Shortcut: Variant;
begin
  LegacyLink := ExpandConstant('{autoprograms}\BN TOC Network Lab.lnk');
  LegacyPython := ExpandConstant('{localappdata}\Programs\BN TOC Network Lab\.venv\Scripts\python.exe');
  if not FileExists(LegacyLink) then
    exit;
  try
    Shell := CreateOleObject('WScript.Shell');
    Shortcut := Shell.CreateShortcut(LegacyLink);
    TargetPath := Shortcut.TargetPath;
    Arguments := Shortcut.Arguments;
    if (CompareText(TargetPath, LegacyPython) = 0) and (Pos('serve.py', Arguments) > 0) then
      DeleteFile(LegacyLink);
  except
    Log('Could not inspect the shortcut from version 1.0.0.');
  end;
end;

procedure CurStepChanged(Step: TSetupStep);
var
  EnvironmentDir, EnvironmentPython: String;
  ResultCode: Integer;
begin
  if Step <> ssPostInstall then
    exit;

  EnvironmentDir := ExpandConstant('{app}\.venv');
  EnvironmentPython := EnvironmentDir + '\Scripts\python.exe';
  WizardForm.StatusLabel.Caption := 'Creating the lab Python environment...';
  if not RunCommand('py -3 -m venv "' + EnvironmentDir + '"', SW_SHOW) then
    RaiseException('Setup could not create the lab Python environment. Run Setup again after repairing Python.');

  WizardForm.StatusLabel.Caption := 'Installing the Firebase Hosting emulator...';
  if not RunCommand('npm install --prefix "' + ExpandConstant('{app}\.firebase-tools') +
    '" --no-audit --no-fund --no-package-lock firebase-tools@{#FirebaseVersion}', SW_SHOW) then
    RaiseException('Setup could not install the Firebase Hosting emulator. Check your internet connection and run Setup again.');

  if WizardIsTaskSelected('devtools') then
  begin
    WizardForm.StatusLabel.Caption := 'Installing the lab generator packages...';
    if not Exec(EnvironmentPython, '-m pip install --disable-pip-version-check -r "' +
      ExpandConstant('{app}\packet-tracer\requirements.txt') + '"', '', SW_SHOW,
      ewWaitUntilTerminated, ResultCode) then
      RaiseException('Setup could not start pip in the lab Python environment.');
    if ResultCode <> 0 then
      RaiseException('Setup could not install the generator packages. Check your internet connection and run Setup again.');
  end;
  RemoveLegacyShortcut;
end;
