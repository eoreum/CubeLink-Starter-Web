[Setup]
AppId=CubeLinkStarterOfflineBridge
AppName=CubeLink Starter Bridge
AppVersion=1.3.2
DefaultDirName={localappdata}\CubeLinkStarter\OfflineBridge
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
OutputBaseFilename=CubeLink-Starter-Bridge-1.3.2-x64
UninstallDisplayName=CubeLink Starter Bridge 1.3.2

[Files]
Source: "payload\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{userstartup}\CubeLink Starter Offline Bridge"; Filename: "{app}\CubeLinkBridge.exe"
Name: "{userprograms}\CubeLink Starter\Start Bridge"; Filename: "{app}\CubeLinkBridge.exe"
[Run]
Filename: "{app}\CubeLinkBridge.exe"; Flags: nowait
