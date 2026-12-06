# Installer entry point: run as the target Windows user, after extracting the bridge.
param()
$ErrorActionPreference = 'Stop'
$source = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Join-Path $env:LOCALAPPDATA 'CubeLinkStarter\Bridge'
$logRoot = Join-Path $env:LOCALAPPDATA 'CubeLinkStarter\InstallLogs'
New-Item -ItemType Directory -Path $logRoot -Force | Out-Null
$log = Join-Path $logRoot 'bridge-install.log'
$mutex = New-Object System.Threading.Mutex($false, 'Local\CubeLinkStarterBridgeSetup')
$locked = $false
function Test-Bridge {
  try {
    $health = Invoke-RestMethod -Uri 'http://127.0.0.1:32145/health' -Headers @{Origin='https://eoreum.github.io'} -TimeoutSec 3
    return ($health.ok -eq $true)
  } catch { return $false }
}
try {
  try { $locked = $mutex.WaitOne([TimeSpan]::FromMinutes(10)) }
  catch [System.Threading.AbandonedMutexException] { $locked = $true }
  if (-not $locked) { throw 'Another bridge installation is still running.' }
  Start-Transcript -Path $log -Append | Out-Null
  $installedStart = Join-Path $root 'start-bridge.ps1'
  $node = Join-Path $root 'runtime\node\node.exe'
  $cli = Join-Path $root 'tools\arduino-cli.exe'
  $startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'CubeLink Starter Bridge.lnk'
  $ready = (Test-Path -LiteralPath $installedStart) -and (Test-Path -LiteralPath $node) -and (Test-Path -LiteralPath $cli) -and (Test-Path -LiteralPath $startup)
  if ($ready) {
    if (-not (Test-Bridge)) {
      & powershell.exe -NoProfile -File $installedStart
      if ($LASTEXITCODE -ne 0) { throw 'Existing bridge failed to start; see bridge logs.' }
    }
  } else {
    & powershell.exe -NoProfile -File (Join-Path $source 'setup-bridge.ps1')
    if ($LASTEXITCODE -ne 0) { throw 'Bridge setup failed; see installation log.' }
  }
  if (-not (Test-Bridge)) { throw 'Bridge health verification failed.' }
  Write-Host 'Bridge is ready.'
  exit 0
} catch {
  Write-Error -ErrorAction Continue $_
  exit 1
} finally {
  try { Stop-Transcript | Out-Null } catch {}
  if ($locked) { $mutex.ReleaseMutex() }
  $mutex.Dispose()
}
