$ErrorActionPreference='Stop'
$root=Split-Path -Parent $MyInvocation.MyCommand.Path
$release=Invoke-RestMethod 'https://api.github.com/repos/WCH-IC/download/releases/tags/CH341' -Headers @{'User-Agent'='CubeLink-Starter'}
$assets=@($release.assets | Where-Object {$_.name -match '^CH341SER\.ZIP$'})
if($assets.Count -ne 1){throw 'Official WCH CH341SER ZIP asset missing or ambiguous'}
$zip=Join-Path $env:RUNNER_TEMP 'cubelink-ch341ser.zip'
Invoke-WebRequest -Uri $assets[0].browser_download_url -OutFile $zip
$target=Join-Path $root 'ch340-payload'
if(Test-Path $target){Remove-Item $target -Recurse -Force}
Expand-Archive -LiteralPath $zip -DestinationPath $target
$inf=@(Get-ChildItem $target -Recurse -Filter CH341SER.INF)
if($inf.Count -ne 1){throw 'Expected one CH341SER.INF'}
if((Get-Content $inf[0].FullName -Raw) -notmatch 'VID_1A86&PID_7523'){throw 'CH340 hardware ID missing'}
$cats=@(Get-ChildItem $inf[0].DirectoryName -Filter '*.cat')
if(!$cats.Count){throw 'Driver catalog missing'}
foreach($cat in $cats){$sig=Get-AuthenticodeSignature $cat.FullName;if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Microsoft Windows Hardware Compatibility Publisher'){throw 'Driver catalog signature invalid'}}
Copy-Item (Join-Path $root 'install-ch340.ps1') $target
Get-FileHash $zip -Algorithm SHA256 | Out-File (Join-Path $target 'SOURCE-SHA256.txt')
'https://github.com/WCH-IC/download/releases/tag/CH341' | Out-File (Join-Path $target 'SOURCE.txt')
