# Renders Archive cards in headless Edge on this PC's GPU, into archive-new/ (git-ignored), then copies them
# into the site. See tools/render/README.md.
#   .\tools\render\render.ps1                 all cards, normal size (960 x 1200)
#   .\tools\render\render.ps1 -hd 4k          all cards, 4K (3072 x 3840)
#   .\tools\render\render.ps1 -ids a,b,c      only these cards
#   .\tools\render\render.ps1 -gentle         the card rests between batches (about half load): for a PC that crashes at full load
#   .\tools\render\render.ps1 -ids shape-cl-sc01,...   the empty containers of the Design page: copy them by
#                                             hand to assets/models/photos/<model>.webp and bump ?v= in js/data/models.js
#   .\tools\render\render.ps1 -install        copy finished pictures into assets/archive and bump their ?v=
# Pictures already in archive-new are skipped, so a rerun picks up where it stopped. The browser is
# restarted when it stalls, errors or closes.
param([string]$ids = "", [string]$hd = "", [int]$samples = 320, [int]$stallMin = 12, [int]$port = 8090, [switch]$gentle, [switch]$install)
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$out = Join-Path $repo 'archive-new'
if (-not (Test-Path $out)) { New-Item -ItemType Directory $out | Out-Null }

if ($install) {
  # normal pictures -> assets/archive/<id>.webp, 4K -> assets/archive/4k/<id>.webp; bump the stamps of their addresses
  $n = 0; $n4 = 0
  foreach ($f in Get-ChildItem (Join-Path $out '*.webp')) {
    if ($f.BaseName -like 'zz-*' -or $f.BaseName -like 'shape-*' -or $f.BaseName -match '-\d+x$') { continue }
    if ($f.BaseName -like '*-4k') { Copy-Item $f.FullName (Join-Path $repo "assets\archive\4k\$($f.BaseName -replace '-4k$', '').webp"); $n4++ }
    else { Copy-Item $f.FullName (Join-Path $repo "assets\archive\$($f.Name)"); $n++ }
  }
  # raises the ?v= after an address in a file; an address that moved elsewhere is an error, or visitors would keep the old pictures
  function Step-Stamp($file, $address) {
    $path = Join-Path $repo $file; $s = [IO.File]::ReadAllText($path); $what = '(' + [regex]::Escape($address) + '\?v=)(\d+)'
    if (-not [regex]::IsMatch($s, $what)) { throw "$file has no ${address}?v=: raise the stamp by hand and correct this script" }
    [IO.File]::WriteAllText($path, [regex]::Replace($s, $what, { param($m) $m.Groups[1].Value + ([int]$m.Groups[2].Value + 1) }))
  }
  if ($n) { Step-Stamp 'js/data/templates.js' 'assets/archive/${id}.webp'; Step-Stamp 'index.html' 'js/data/templates.js' }
  if ($n4) { Step-Stamp 'js/pages/gallery.js' 'assets/archive/4k/${id}.webp'; Step-Stamp 'index.html' 'js/pages/gallery.js' }
  "installed $n normal and $n4 4K pictures; now check them, then commit and push"
  exit 0
}

$suffix = if ($hd -eq "4k") { "-4k" } elseif ($hd) { "-${hd}x" } else { "" }
$hdq = $(if ($hd) { "&hd=$hd" }) + $(if ($gentle) { "&gentle=1" })
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { "Microsoft Edge not found"; exit 1 }
$prof = Join-Path $env:TEMP "coslab-render-prof-$port"
$log = Join-Path $out "render-log.txt"
# every Archive card by default (one picture per card in assets/archive)
$all = if ($ids) { @($ids -split '[,\s]+' | Where-Object { $_ }) } else { @(Get-ChildItem (Join-Path $repo 'assets\archive\*.webp') | ForEach-Object { $_.BaseName }) }

[IO.File]::WriteAllText((Join-Path $out 'render-ids.txt'), ($all -join ',')) # what this run makes, for the dashboard

$up = { try { (Invoke-WebRequest "http://localhost:$port/__render" -UseBasicParsing -TimeoutSec 5).StatusCode -eq 200 } catch { $false } }
if (-not (& $up)) {
  Start-Process powershell -WindowStyle Hidden -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSScriptRoot\serve.ps1`" -Port $port"
  for ($i = 0; $i -lt 20 -and -not (& $up); $i++) { Start-Sleep 1 }
  if (-not (& $up)) { "server did not start on port $port"; exit 1 }
}
"dashboard: http://localhost:$port/tools/render/dashboard.html"

function Stop-Render {
  Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like "*coslab-render-prof-$port*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}
for ($round = 1; $round -le 30; $round++) {
  $todo = @($all | Where-Object { -not (Test-Path (Join-Path $out "$_$suffix.webp")) })
  if ($todo.Count -eq 0) { "ALL DONE ($($all.Count) pictures)"; break }
  Stop-Render
  Remove-Item $log -ErrorAction SilentlyContinue
  $url = "http://localhost:${port}/render.html?ids=$($todo -join ',')&samples=$samples$hdq#/design"
  "round ${round}: $($todo.Count) to do"
  Start-Process $edge -ArgumentList @("--headless=new", "--user-data-dir=$prof", "--window-size=1280,900", "--no-first-run",
    "--ignore-gpu-blocklist", "--use-angle=d3d11", "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", $url) | Out-Null
  $last = Get-Date
  while ($true) {
    Start-Sleep 5
    if (Test-Path $log) {
      $w = (Get-Item $log).LastWriteTime
      if ($w -gt $last) { $last = $w }
      $txt = Get-Content $log -Raw
      if ($txt -match 'ALL DONE') { break }
      if ($txt -match 'no graphics card') { "the browser lost the graphics card: restart the PC, then run this again"; Stop-Render; exit 1 }
      if ($txt -match 'ERROR') { "error in round ${round}:"; ($txt -split "`n" | Select-Object -Last 4); break }
    }
    if (((Get-Date) - $last).TotalMinutes -gt $stallMin) { "stalled in round ${round}"; break }
    $alive = Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like "*coslab-render-prof-$port*" }
    # it needs little of the processor but at once: with other programs filling it, the graphics card stood waiting
    if (-not $gentle) { foreach ($p in $alive) { try { $q = Get-Process -Id $p.ProcessId -ErrorAction Stop; if ($q.PriorityClass -ne 'High') { $q.PriorityClass = 'High' } } catch {} } }
    if (-not $alive) { "browser closed in round ${round}"; break }
  }
  if (Test-Path $log) { Get-Content $log | Where-Object { $_ -match 'gpu:| done ' } }
}
Stop-Render
