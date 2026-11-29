param([switch]$Installed)
$ErrorActionPreference = 'Stop'
$bridgeRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Installed) {
  $installRoot = Join-Path $env:LOCALAPPDATA 'CubeLinkStarter\Bridge'
  New-Item -ItemType Directory -Path $installRoot -Force | Out-Null
  # Copy source files only. Keep previously installed runtimes and logs on upgrade.
  if ([IO.Path]::GetFullPath($bridgeRoot) -ne [IO.Path]::GetFullPath($installRoot)) {
    foreach ($item in Get-ChildItem -LiteralPath $bridgeRoot) {
      if ($item.Name -notin @('tools','runtime','logs')) { Copy-Item -LiteralPath $item.FullName -Destination $installRoot -Recurse -Force }
    }
  }
  & (Join-Path $installRoot 'setup-bridge.ps1') -Installed
  exit
}
$toolsRoot = Join-Path $bridgeRoot 'tools'
$runtimeRoot = Join-Path $bridgeRoot 'runtime\node'
$downloadRoot = Join-Path ([IO.Path]::GetTempPath()) ('cubelink-starter-bridge-' + [guid]::NewGuid().ToString('N'))
try {
  New-Item -ItemType Directory -Path $toolsRoot -Force | Out-Null
  New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null
  New-Item -ItemType Directory -Path $downloadRoot -Force | Out-Null
  if (-not (Test-Path -LiteralPath (Join-Path $runtimeRoot 'node.exe'))) {
    Write-Host '브리지용 Node.js 공식 LTS 휴대용 버전을 준비합니다...'
    $nodeReleases = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json' -Headers @{ 'User-Agent'='CubeLink-Starter-Bridge' }
    $nodeRelease = $nodeReleases | Where-Object { $_.lts -and ($_.files -contains 'win-x64-zip') } | Select-Object -First 1
    if (-not $nodeRelease) { throw 'Windows 64비트 Node.js LTS 버전을 찾지 못했습니다.' }
    $nodeZipName = "node-$($nodeRelease.version)-win-x64.zip"
    $nodeBase = "https://nodejs.org/dist/$($nodeRelease.version)"
    $nodeZip = Join-Path $downloadRoot $nodeZipName
    $nodeChecksums = Join-Path $downloadRoot 'SHASUMS256.txt'
    Invoke-WebRequest -Uri "$nodeBase/$nodeZipName" -OutFile $nodeZip
    Invoke-WebRequest -Uri "$nodeBase/SHASUMS256.txt" -OutFile $nodeChecksums
    $nodeExpectedLine = Get-Content -LiteralPath $nodeChecksums | Where-Object { $_ -match [regex]::Escape($nodeZipName) } | Select-Object -First 1
    if (-not $nodeExpectedLine) { throw 'Node.js 공식 체크섬을 찾지 못했습니다.' }
    $nodeExpectedHash = ($nodeExpectedLine -split '\s+')[0].ToUpperInvariant()
    $nodeActualHash = (Get-FileHash -LiteralPath $nodeZip -Algorithm SHA256).Hash.ToUpperInvariant()
    if ($nodeActualHash -ne $nodeExpectedHash) { throw 'Node.js 다운로드 파일의 SHA-256 검증에 실패했습니다.' }
    $nodeExtract = Join-Path $downloadRoot 'node-extract'
    Expand-Archive -LiteralPath $nodeZip -DestinationPath $nodeExtract -Force
    $nodeFolder = Get-ChildItem -LiteralPath $nodeExtract -Directory | Select-Object -First 1
    if (-not $nodeFolder) { throw 'Node.js 압축 해제에 실패했습니다.' }
    Copy-Item -Path (Join-Path $nodeFolder.FullName '*') -Destination $runtimeRoot -Recurse -Force
  }
  Write-Host 'Arduino CLI 최신 공식 버전을 확인합니다...'
  $release = Invoke-RestMethod -Uri 'https://api.github.com/repos/arduino/arduino-cli/releases/latest' -Headers @{ 'User-Agent'='CubeLink-Starter-Bridge' }
  $asset = $release.assets | Where-Object { $_.name -match 'Windows_64bit\.zip$' } | Select-Object -First 1
  if (-not $asset) { throw 'Windows 64비트 Arduino CLI 파일을 찾지 못했습니다.' }
  $checksumAsset = $release.assets | Where-Object { $_.name -match 'checksums\.txt$' } | Select-Object -First 1
  if (-not $checksumAsset) { throw 'Arduino CLI 공식 체크섬 파일을 찾지 못했습니다.' }
  $zip = Join-Path $downloadRoot $asset.name
  $checksumFile = Join-Path $downloadRoot $checksumAsset.name
  Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $zip
  Invoke-WebRequest -Uri $checksumAsset.browser_download_url -OutFile $checksumFile
  $expectedLine = Get-Content -LiteralPath $checksumFile | Where-Object { $_ -match [regex]::Escape($asset.name) } | Select-Object -First 1
  if (-not $expectedLine) { throw '다운로드 파일의 공식 체크섬을 찾지 못했습니다.' }
  $expectedHash = ($expectedLine -split '\s+')[0].ToUpperInvariant()
  $actualHash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToUpperInvariant()
  if ($actualHash -ne $expectedHash) { throw 'Arduino CLI 다운로드 파일의 SHA-256 검증에 실패했습니다.' }
  Expand-Archive -LiteralPath $zip -DestinationPath $toolsRoot -Force
  $cli = Join-Path $toolsRoot 'arduino-cli.exe'
  if (-not (Test-Path -LiteralPath $cli)) { throw 'arduino-cli.exe 압축 해제에 실패했습니다.' }
  Write-Host 'Arduino AVR 보드 지원을 설치합니다...'
  $logDir = Join-Path $bridgeRoot 'logs'
  New-Item -ItemType Directory -Path $logDir -Force | Out-Null
  $logFile = Join-Path $logDir 'setup-index.log'
  $indexReady = $false
  for ($attempt = 1; $attempt -le 3; $attempt++) {
    Write-Host "Arduino board index: attempt $attempt of 3"
    $stdout = Join-Path $downloadRoot "index-$attempt.stdout"
    $stderr = Join-Path $downloadRoot "index-$attempt.stderr"
    $proc = Start-Process -FilePath $cli -ArgumentList 'core','update-index','--log' -Wait -PassThru -NoNewWindow -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    $header = "$(Get-Date -Format s) core update-index attempt $attempt, exit $($proc.ExitCode)"
    Add-Content -LiteralPath $logFile -Value $header -Encoding UTF8
    foreach ($stream in @($stdout,$stderr)) {
      Get-Content -LiteralPath $stream | ForEach-Object {
        Write-Host $_
        Add-Content -LiteralPath $logFile -Value $_ -Encoding UTF8
      }
    }
    if ($proc.ExitCode -eq 0) { $indexReady = $true; break }
    if ($attempt -lt 3) { Start-Sleep -Seconds (3 * $attempt) }
  }
  if (-not $indexReady) {
    Write-Warning "Index refresh failed. Trying AVR installation with the available index. Log: $logFile"
  }
  & $cli core install arduino:avr
  if ($LASTEXITCODE -ne 0) { throw "AVR 보드 지원 설치 실패. 보드 목록 갱신 기록: $logFile" }
  Write-Host 'DHT11 수업용 라이브러리를 설치합니다...'
  & $cli lib install 'DHT sensor library'
  if ($LASTEXITCODE -ne 0) { throw 'DHT sensor library 설치에 실패했습니다.' }
  & $cli lib install 'Adafruit Unified Sensor'
  if ($LASTEXITCODE -ne 0) { throw 'Adafruit Unified Sensor 설치에 실패했습니다.' }
  & $cli lib install 'Servo'
  if ($LASTEXITCODE -ne 0) { throw 'Servo library installation failed.' }
  Write-Host ''
  # Stop only an older bridge launched from this installation before restarting.
  $serverPath = Join-Path $bridgeRoot 'server.mjs'
  Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object {
    $_.CommandLine -and $_.CommandLine.Contains($serverPath)
  } | ForEach-Object { Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }
  $shortcutPath = Join-Path ([Environment]::GetFolderPath('Startup')) 'CubeLink Starter Bridge.lnk'
  $shell = New-Object -ComObject WScript.Shell
  $shortcut = $shell.CreateShortcut($shortcutPath)
  $shortcut.TargetPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $shortcut.Arguments = '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + (Join-Path $bridgeRoot 'start-bridge.ps1') + '"'
  $shortcut.WorkingDirectory = $bridgeRoot
  $shortcut.WindowStyle = 7
  $shortcut.Save()
  & (Join-Path $bridgeRoot 'start-bridge.ps1')
  Write-Host '설치 완료. 브리지가 실행 중이며 Windows 로그인 때 자동 실행됩니다.' -ForegroundColor Green
  Write-Host ('설치 위치: ' + $bridgeRoot)
  Write-Host '자동 실행 해제: 설치 폴더의 disable-autostart.cmd'
} finally {
  if (Test-Path -LiteralPath $downloadRoot) { Remove-Item -LiteralPath $downloadRoot -Recurse -Force }
}
