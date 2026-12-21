param([string]$Root = (Join-Path $PSScriptRoot '..\..'), [int]$Port = 8090)
$Root = (Resolve-Path $Root).Path
# Pictures the page renders are posted to /__save/<name> and land here (not in the site itself)
$SaveDir = Join-Path $Root 'archive-new'
if (-not (Test-Path $SaveDir)) { New-Item -ItemType Directory $SaveDir | Out-Null }
$mime = @{
  '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8'
  '.css'='text/css; charset=utf-8'; '.json'='application/json'; '.svg'='image/svg+xml'; '.png'='image/png'
  '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.webp'='image/webp'; '.gif'='image/gif'; '.ico'='image/x-icon'
  '.woff'='font/woff'; '.woff2'='font/woff2'; '.ttf'='font/ttf'; '.glb'='model/gltf-binary'; '.gltf'='model/gltf+json'
  '.hdr'='application/octet-stream'; '.txt'='text/plain'; '.xml'='application/xml'; '.mp4'='video/mp4'
}
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
Write-Host "Serving $Root at http://localhost:$Port/"
while ($l.IsListening) {
  $ctx = $l.GetContext(); $res = $ctx.Response
  try {
    $p = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    if ($ctx.Request.HttpMethod -eq 'POST' -and $p.StartsWith('__save/')) {
      $name = $p.Substring(7)
      if ($name -notmatch '^[a-z0-9-]+\.(webp|txt)$') { $res.StatusCode = 400 }
      else {
        $ms = New-Object IO.MemoryStream
        $ctx.Request.InputStream.CopyTo($ms)
        [IO.File]::WriteAllBytes((Join-Path $SaveDir $name), $ms.ToArray())
        $res.StatusCode = 200
        Write-Host "SAVED $name ($($ms.Length) bytes)"
      }
      continue
    }
    # The render dashboard (tools/render/dashboard.html): what is done so far, and the finished pictures themselves
    if ($p -eq '__render' -or $p -match '^__save/[a-z0-9-]+\.webp$') {
      if ($p -eq '__render') {
        $log = Join-Path $SaveDir 'render-log.txt'; $has = Test-Path $log
        $o = @{
          ids = @(Get-ChildItem (Join-Path $Root 'assets\archive\*.webp') | ForEach-Object { $_.BaseName })
          done = @(Get-ChildItem (Join-Path $SaveDir '*.webp') | Sort-Object LastWriteTime | ForEach-Object { @{ id = $_.BaseName; kb = [int]($_.Length / 1KB) } })
          log = if ($has) { [IO.File]::ReadAllText($log) } else { '' }
          idle = if ($has) { [int]((Get-Date) - (Get-Item $log).LastWriteTime).TotalSeconds } else { -1 }
        }
        $bytes = [Text.Encoding]::UTF8.GetBytes(($o | ConvertTo-Json -Depth 4 -Compress)); $res.ContentType = 'application/json'
      } else {
        $pic = Join-Path $SaveDir $p.Substring(7)
        if (-not (Test-Path $pic)) { $res.StatusCode = 404; continue }
        $bytes = [IO.File]::ReadAllBytes($pic); $res.ContentType = 'image/webp'
      }
      $res.AddHeader('Cache-Control', 'no-store'); $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
      continue
    }
    # The render page: index.html with the runner added as its first script, built on each request so it
    # always loads the same script versions as the site itself
    if ($p -eq 'render.html') {
      $lines = [Collections.Generic.List[string]][IO.File]::ReadAllLines((Join-Path $Root 'index.html'))
      $lines.Insert(2, '<script src="tools/render/render.js?t=' + (Get-Date).Ticks + '"></script>')
      $bytes = [Text.Encoding]::UTF8.GetBytes(($lines -join "`n")); $res.ContentType = 'text/html; charset=utf-8'
      $res.AddHeader('Cache-Control', 'no-store'); $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
      continue
    }
    $f = Join-Path $Root $p
    if (Test-Path $f -PathType Container) { $f = Join-Path $f 'index.html' }
    $full = [IO.Path]::GetFullPath($f)
    if (-not $full.StartsWith($Root) -or -not (Test-Path $full -PathType Leaf)) { $full = Join-Path $Root 'index.html' }
    $ext = [IO.Path]::GetExtension($full).ToLower()
    $res.ContentType = if ($mime[$ext]) { $mime[$ext] } else { 'application/octet-stream' }
    $bytes = [IO.File]::ReadAllBytes($full)
    # Videos go out in small Range pieces: one big write blocked this single-threaded server
    # whenever the browser stopped reading a video it had buffered enough of
    $range = $ctx.Request.Headers['Range']
    if ($ext -eq '.mp4' -and $range -match '^bytes=(\d*)-(\d*)$') {
      $start = if ($Matches[1]) { [int64]$Matches[1] } else { 0 }
      $end = if ($Matches[2]) { [int64]$Matches[2] } else { $bytes.Length - 1 }
      $end = [Math]::Min([Math]::Min($end, $start + 1MB - 1), $bytes.Length - 1)
      $res.StatusCode = 206
      $res.AddHeader('Accept-Ranges', 'bytes')
      $res.AddHeader('Content-Range', "bytes $start-$end/$($bytes.Length)")
      $res.ContentLength64 = $end - $start + 1
      $res.OutputStream.Write($bytes, [int]$start, [int]($end - $start + 1))
    } else {
      if ($ext -eq '.mp4') { $res.AddHeader('Accept-Ranges', 'bytes') }
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
    }
    Write-Host "$($ctx.Request.HttpMethod) /$p"
  } catch { Write-Host "ERR $_"; $res.StatusCode = 500 }
  finally { $res.Close() }
}
