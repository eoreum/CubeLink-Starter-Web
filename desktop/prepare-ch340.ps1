$ErrorActionPreference='Stop'
$root=Split-Path -Parent $MyInvocation.MyCommand.Path
$expected='9CF96FDDf474EDA80F2B4C09F8EF19443CF6768429819E4CBA7B869291B7B8B5'.ToUpperInvariant()
# Source candidate is accepted only if the embedded EXE matches the user's uploaded sample byte-for-byte.
$source='https://api.github.com/repos/Xinyuan-LilyGO/CH340K_Driver/git/blobs/eede55e6fac93aa47ac7d36dfa8f10b0a7439944'
$blob=Invoke-RestMethod -Uri $source -Headers @{'User-Agent'='CubeLink-Starter'}
$work=Join-Path $env:RUNNER_TEMP 'cubelink-ch340-sample'
New-Item -ItemType Directory -Force $work | Out-Null
$zip=Join-Path $work 'sample.zip'
[IO.File]::WriteAllBytes($zip,[Convert]::FromBase64String($blob.content))
$unzip=Join-Path $work 'zip'
Expand-Archive -LiteralPath $zip -DestinationPath $unzip -Force
$exe=@(Get-ChildItem $unzip -Recurse -File -Filter 'CH34x_Install_Windows_v3_4.EXE' | Where-Object {(Get-FileHash $_.FullName -Algorithm SHA256).Hash -eq $expected})
if($exe.Count -ne 1){throw 'Public sample does not match user-uploaded EXE SHA256; refusing substitution'}
$target=Join-Path $root 'ch340-payload'
if(Test-Path $target){Remove-Item $target -Recurse -Force}
New-Item -ItemType Directory -Force $target | Out-Null
$seven=Join-Path $env:ProgramFiles '7-Zip\7z.exe'
if(!(Test-Path $seven)){throw '7-Zip not found on Windows build runner'}
& $seven x $exe[0].FullName "-o$target" -y
if($LASTEXITCODE -ne 0){throw 'CH340 SFX extraction failed'}
$inf=@(Get-ChildItem $target -Recurse -File -Filter '*.inf' | Where-Object {(Get-Content $_.FullName -Raw) -match 'VID_1A86&PID_7523'})
if($inf.Count -ne 1){Get-ChildItem $target -Recurse | Select-Object FullName | Out-Host;throw 'Expected one matching CH340 INF'}
$cats=@(Get-ChildItem $inf[0].DirectoryName -Filter '*.cat')
if(!$cats.Count){throw 'Driver catalog missing'}
foreach($cat in $cats){$sig=Get-AuthenticodeSignature $cat.FullName;if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Microsoft'){throw "Driver catalog signature invalid: $($cat.Name) $($sig.Status)"}}
Copy-Item (Join-Path $root 'install-ch340.ps1') $target
$expected | Out-File (Join-Path $target 'SOURCE-SHA256.txt')
$source | Out-File (Join-Path $target 'SOURCE.txt')
Write-Host 'Exact sample hash matched and catalog signature checks passed.'
