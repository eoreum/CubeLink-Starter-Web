[Setup]
AppId=CubeLinkStarterOfflineBridge
AppName=CubeLink Starter Bridge
AppVersion=1.3.3
DefaultDirName={localappdata}\CubeLinkStarter\OfflineBridge
CloseApplications=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableWelcomePage=yes
DisableReadyPage=yes
DisableFinishedPage=yes
Compression=lzma2/fast
SolidCompression=yes
OutputDir=out
OutputBaseFilename=CubeLink-Starter-Bridge-1.3.3-x64
UninstallDisplayName=CubeLink Starter Bridge 1.3.3

[Files]
Source: "payload\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{userstartup}\CubeLink Starter Offline Bridge"; Filename: "{app}\CubeLinkBridge.exe"
Name: "{userprograms}\CubeLink Starter\Start Bridge"; Filename: "{app}\CubeLinkBridge.exe"
Name: "{userprograms}\CubeLink Starter\Bridge Log"; Filename: "{app}\bridge.log"; WorkingDir: "{app}"
[Run]
Filename: "{app}\CubeLinkBridge.exe"; Flags: nowait
