param([switch]$Elevated,[switch]$CheckOnly)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $MyInvocation.MyCommand.Path
$logDir=Join-Path $env:LOCALAPPDATA 'CubeLinkStarter\InstallLogs'
New-Item -ItemType Directory -Force $logDir | Out-Null
function Get-CH340 {
  @(Get-CimInstance Win32_PnPEntity | Where-Object {$_.PNPDeviceID -match '^USB\\VID_1A86&PID_(7523|7522|E523|5523)(?:&|\\)'})
}
try {
  $devices=Get-CH340
  $broken=@($devices | Where-Object {$_.ConfigManagerErrorCode -eq 28})
  if($devices.Count -gt 0 -and $broken.Count -eq 0){exit 0}
  $installed=@(Get-ChildItem "$env:windir\System32\DriverStore\FileRepository" -Directory -Filter 'ch341ser.inf_*' -ErrorAction Stop)
  if($installed.Count -gt 0 -and $broken.Count -eq 0){exit 0}
  if($CheckOnly){exit 10}
  if(-not $Elevated){
    $arg='-NoProfile -File "'+$PSCommandPath+'" -Elevated'
    $proc=Start-Process -FilePath "$env:windir\System32\WindowsPowerShell\v1.0\powershell.exe" -ArgumentList $arg -Verb RunAs -Wait -PassThru
    exit $proc.ExitCode
  }
  $inf=@(Get-ChildItem $root -Recurse -Filter CH341SER.INF)
  if($inf.Count -ne 1){throw 'Bundled CH340 INF missing or ambiguous'}
  $cats=@(Get-ChildItem $inf[0].DirectoryName -Filter '*.cat')
  if(!$cats.Count){throw 'Driver catalog missing'}
  foreach($cat in $cats){$sig=Get-AuthenticodeSignature $cat.FullName;if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Microsoft Windows Hardware Compatibility Publisher'){throw 'Driver catalog signature invalid'}}
  & "$env:windir\System32\pnputil.exe" /add-driver $inf[0].FullName /install 2>&1 | Out-File (Join-Path $logDir 'ch340-install.log') -Append
  $code=$LASTEXITCODE
  if($code -notin @(0,3010)){throw "PnPUtil failed: $code"}
  if($code -eq 3010){exit 3010}
  Start-Sleep -Seconds 2
  if(@(Get-CH340 | Where-Object {$_.ConfigManagerErrorCode -eq 28}).Count){throw 'CH340 device still lacks driver'}
  exit 0
} catch {
  $_ | Out-File (Join-Path $logDir 'ch340-install.log') -Append
  exit 1
}
