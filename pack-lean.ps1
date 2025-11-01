# Packs only the minimal web assets for Netlify Drop (smaller upload)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here
$zip = Join-Path $here '..\Drift_Game_lean.zip'
if (Test-Path $zip) { Remove-Item $zip -Force }

# Create a temp staging folder
$tmp = Join-Path $env:TEMP ("driftgame-" + ([guid]::NewGuid().ToString()))
New-Item -ItemType Directory -Path $tmp | Out-Null

$include = @(
  'index.html',
  'index-phone.html',
  'manifest.webmanifest',
  'netlify.toml',
  'assets',
  'src'
)
foreach ($item in $include) {
  if (Test-Path $item) {
    Copy-Item $item -Destination (Join-Path $tmp $item) -Recurse -Force
  }
}

# Remove any accidental junk
Get-ChildItem -Path $tmp -Recurse -Include 'Thumbs.db','.DS_Store' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue

Compress-Archive -Path (Join-Path $tmp '*') -DestinationPath $zip -Force -CompressionLevel Optimal
Remove-Item $tmp -Recurse -Force
Write-Output "Created lean zip: $zip"
