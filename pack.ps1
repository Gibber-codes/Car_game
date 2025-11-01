# Packs the Drift_Game directory into Drift_Game.zip one level up (ready for Netlify Drop)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here
$zip = Join-Path $here '..\Drift_Game.zip'
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path * -DestinationPath $zip -Force -CompressionLevel Optimal
Write-Output "Created: $zip"
