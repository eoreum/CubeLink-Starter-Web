@echo off
setlocal
title CubeLink Starter Bridge Setup
echo Preparing CubeLink Starter Bridge for this Windows account...
powershell.exe -NoProfile -Command ^
  "$ErrorActionPreference = 'Stop';" ^
  "$tempDir = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString());" ^
  "try {" ^
  "  [void](New-Item -ItemType Directory -Path $tempDir);" ^
  "  $zip = Join-Path $tempDir 'bridge.zip';" ^
  "  Invoke-WebRequest -UseBasicParsing -Uri 'https://eoreum.github.io/CubeLink-Starter-Web/preview-1.9.8/downloads/CubeLink-Starter-Bridge-Windows-1.3.1-setup2.zip' -OutFile $zip;" ^
  "  if ((Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash -ne '3fee096303e7a2f502e9bcecd0596a8e969114b438a9b978b36731b674815149') { throw 'Bridge package verification failed.' };" ^
  "  $files = Join-Path $tempDir 'files'; Expand-Archive -LiteralPath $zip -DestinationPath $files;" ^
  "  $setup = Join-Path $files 'setup-bridge.ps1';" ^
  "  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $setup;" ^
  "  if ($LASTEXITCODE -ne 0) { throw 'Bridge setup did not complete.' }" ^
  "} catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 } finally {" ^
  "  if (Test-Path -LiteralPath $tempDir) { Remove-Item -LiteralPath $tempDir -Recurse -Force }" ^
  "}"
set "setupResult=%errorlevel%"
if "%setupResult%"=="0" echo Setup finished. Return to CubeLink Starter and check the board.
if not "%setupResult%"=="0" echo Setup failed. Review the error above.
pause
exit /b %setupResult%
