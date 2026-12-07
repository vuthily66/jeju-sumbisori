# 앱 전체(HTML·CSS·JS·이미지)를 HTML 파일 하나로 묶습니다.
# 실행: powershell -ExecutionPolicy Bypass -File tools\build-single.ps1
# 결과: dist\jeju-sumbisori.html (더블클릭으로 열림. 위성 지도·글꼴·날씨·영상은 인터넷이 있어야 보임)
param([string]$Out = '')

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$pub = Join-Path $root 'public'
if (-not $Out) { $Out = Join-Path $root 'dist\jeju-sumbisori.html' }
$utf8 = New-Object System.Text.UTF8Encoding $false
function Read-Text($rel) { [IO.File]::ReadAllText((Join-Path $pub $rel), $utf8) }

# 1) 앱이 쓰는 이미지를 data URI 로
$mime = @{ '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.webp' = 'image/webp'; '.svg' = 'image/svg+xml' }
$assets = [ordered]@{}
$files = @(Get-ChildItem (Join-Path $pub 'img\guide') -Filter *.png) + @(Get-ChildItem (Join-Path $pub 'img\spots') -File) + @(Get-Item (Join-Path $pub 'img\village.svg')) + @(Get-Item (Join-Path $pub 'img\login-bg.jpg')) + @(Get-Item (Join-Path $pub 'img\splash-bg.jpg'))
foreach ($f in $files) {
  $rel = $f.FullName.Substring($pub.Length + 1).Replace('\', '/')
  $type = $mime[$f.Extension.ToLower()]
  if (-not $type) { continue }
  $assets[$rel] = "data:$type;base64," + [Convert]::ToBase64String([IO.File]::ReadAllBytes($f.FullName))
}
$assetJson = ($assets.GetEnumerator() | ForEach-Object { '"' + $_.Key + '":"' + $_.Value + '"' }) -join ",`n"
$assetScript = "window.__ASSETS={`n$assetJson`n};`nwindow.__A=function(p){return window.__ASSETS[p]||('../'+p);};"

# 2) app.js 안의 ../img 경로를 __A() 로 바꿈
$app = Read-Text 'app\app.js'
$before = $app
$app = $app.Replace('const src = `../img/guide/${pose}.png`;', 'const src = __A(`img/guide/${pose}.png`);')
$app = $app.Replace('src="../img/guide/${p}.png"', 'src="${__A(`img/guide/${p}.png`)}"')
$app = $app.Replace('src="../img/village.svg"', 'src="${__A(''img/village.svg'')}"')
$app = $app.Replace('src="../img/login-bg.jpg"', 'src="${__A(''img/login-bg.jpg'')}"')
$app = $app.Replace('src="../img/splash-bg.jpg"', 'src="${__A(''img/splash-bg.jpg'')}"')
$app = [regex]::Replace($app, '\.\./\$\{esc\(([\w.]+)\)\}', '${__A($1)}')
$left = [regex]::Matches($app, '\.\./(img|\$\{)').Count
if ($left -gt 0) { throw "app.js 에 바꾸지 못한 ../ 경로가 $left 개 남음" }

# 3) index.html 에 CSS·JS 를 넣음
$html = Read-Text 'app\index.html'
$css = Read-Text 'app\app.css'
$css = [regex]::Replace($css, "url\('\.\./(img/[^']+)'\)", {
  param($m)
  $f = Join-Path $pub ($m.Groups[1].Value.Replace('/', '\'))
  "url('data:" + $mime[[IO.Path]::GetExtension($f).ToLower()] + ';base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes($f)) + "')"
})
if ($css -match "url\('\.\./") { throw 'app.css 에 묶지 못한 ../ 경로가 남음' }
function Script-Tag($code) { "<script>`n" + ($code -replace '</script', '<\/script') + "`n</script>" }
$html = $html.Replace('<link rel="stylesheet" href="app.css" />', "<style>`n$css`n</style>")
$html = $html.Replace('<script src="../js/data.js"></script>', (Script-Tag $assetScript) + "`n  " + (Script-Tag (Read-Text 'js\data.js')))
foreach ($js in 'i18n', 'illustmap', 'mood') {
  $html = $html.Replace("<script src=""../js/$js.js""></script>", (Script-Tag (Read-Text "js\$js.js")))
}
$html = $html.Replace('<script src="app.js"></script>', (Script-Tag $app))
if ($html -match 'src="\.\./js/|href="app\.css"|src="app\.js"') { throw 'index.html 에 묶지 못한 파일이 남음' }

New-Item -ItemType Directory -Force (Split-Path $Out) | Out-Null
[IO.File]::WriteAllText($Out, $html, $utf8)
"{0}  {1:N1} MB  (이미지 {2}개 포함)" -f $Out, ((Get-Item $Out).Length / 1MB), $assets.Count
