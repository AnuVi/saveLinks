# Loeb saveLinks/.env ja prindib javascript: järjehoidja rea (või kirjutab .local.js).
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$envFile = Join-Path $root '.env'
if (-not (Test-Path $envFile)) {
  Write-Error ".env puudub. Kopeeri .env.example -> .env ja sea LINGID_DEPLOY_ID."
}
$id = $null
Get-Content $envFile -Encoding UTF8 | ForEach-Object {
  $line = $_.Trim()
  if ($line -eq '' -or $line.StartsWith('#')) { return }
  if ($line -match '^\s*LINGID_DEPLOY_ID\s*=\s*(.+)\s*$') {
    $id = $Matches[1].Trim().Trim('"').Trim("'")
  }
}
if (-not $id) {
  Write-Error "LINGID_DEPLOY_ID puudub failis $envFile"
}
$base = "https://script.google.com/macros/s/$id/exec"
$js = "javascript:(function(){try{var base='$base';var u=location.href;var title=(document.title||'').trim();var url=base+'?url='+encodeURIComponent(u)+'&title='+encodeURIComponent(title);window.open(url,'lingidHub');}catch(err){alert('Lingid viga: '+(err.message||err));}})();"

$out = Join-Path $root 'saveLinks-bookmarklet.local.js'
@(
  '// Genereeritud build-bookmarklet.ps1 abil (.env -> LINGID_DEPLOY_ID). Ära committi.'
  '// Kopeeri allolev javascript: rida brauseri järjehoidja aadressiks (nimi: Lingid).'
  ''
  $js
) | Set-Content -Path $out -Encoding UTF8

Write-Host $js
Write-Host ""
Write-Host "Kirjutatud: $out"