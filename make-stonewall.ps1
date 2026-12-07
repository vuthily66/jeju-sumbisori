# 제주 현무암 돌담 일러스트(img/stonewall.svg)를 만듭니다. 같은 seed 면 늘 같은 그림.
# 실행: powershell -ExecutionPolicy Bypass -File tools\make-stonewall.ps1
param([int]$Seed = 7)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'public\img\stonewall.svg'
$rnd = New-Object System.Random $Seed
function Get-Rnd([double]$a, [double]$b) { $a + $rnd.NextDouble() * ($b - $a) }
function Format-Num([double]$v) { $v.ToString('0.#', [Globalization.CultureInfo]::InvariantCulture) }

$VW = 720; $VH = 300
$sb = New-Object System.Text.StringBuilder
[void]$sb.Append("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 $VW $VH' preserveAspectRatio='xMidYMid slice'>")
[void]$sb.Append(@"
<defs>
<linearGradient id='gap' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#8fb3c9'/><stop offset='1' stop-color='#3d4f5c'/></linearGradient>
<radialGradient id='st' cx='.35' cy='.3' r='.85'><stop offset='0' stop-color='#6b6a6f'/><stop offset='.55' stop-color='#403f44'/><stop offset='1' stop-color='#232226'/></radialGradient>
<radialGradient id='st2' cx='.35' cy='.3' r='.85'><stop offset='0' stop-color='#5c5a5e'/><stop offset='.6' stop-color='#363539'/><stop offset='1' stop-color='#1d1c20'/></radialGradient>
<radialGradient id='st3' cx='.35' cy='.3' r='.85'><stop offset='0' stop-color='#77736f'/><stop offset='.55' stop-color='#47443f'/><stop offset='1' stop-color='#2a2825'/></radialGradient>
</defs>
<rect width='$VW' height='$VH' fill='url(#gap)'/>
"@)

# 줄마다 둥글둥글한 돌을 엇갈려 쌓음 (돌 사이 틈으로 하늘이 비침)
$y = -10.0; $row = 0
while ($y -lt $VH + 30) {
  $rh = Get-Rnd 46 64
  $x = if ($row % 2) { Get-Rnd -40 -10 } else { Get-Rnd -20 0 }
  while ($x -lt $VW + 40) {
    $w = Get-Rnd 58 104
    $h = $rh * (Get-Rnd 0.86 1.08)
    $cx = $x + $w / 2; $cy = $y + $rh / 2 + (Get-Rnd -4 4)
    $n = 11
    $pts = @()
    for ($i = 0; $i -lt $n; $i++) {
      $a = 2 * [Math]::PI * $i / $n + (Get-Rnd -0.12 0.12)
      $k = Get-Rnd 0.84 1.0
      $pts += , @(($cx + [Math]::Cos($a) * $w / 2 * $k), ($cy + [Math]::Sin($a) * $h / 2 * $k))
    }
    # 부드러운 곡선 (중점 이차 베지어)
    $d = ''
    for ($i = 0; $i -lt $n; $i++) {
      $p = $pts[$i]; $q = $pts[($i + 1) % $n]
      $mx = ($p[0] + $q[0]) / 2; $my = ($p[1] + $q[1]) / 2
      if ($i -eq 0) { $p0 = $pts[$n - 1]; $d += 'M' + (Format-Num (($p0[0] + $p[0]) / 2)) + ' ' + (Format-Num (($p0[1] + $p[1]) / 2)) }
      $d += ' Q' + (Format-Num $p[0]) + ' ' + (Format-Num $p[1]) + ' ' + (Format-Num $mx) + ' ' + (Format-Num $my)
    }
    $fill = @('st', 'st2', 'st3', 'st', 'st2')[$rnd.Next(5)]
    [void]$sb.Append("<path d='$d Z' fill='url(#$fill)' stroke='#151417' stroke-width='1.4'/>")
    # 현무암 숨구멍
    $holes = $rnd.Next(4, 10)
    for ($j = 0; $j -lt $holes; $j++) {
      $hx = $cx + (Get-Rnd -0.32 0.32) * $w; $hy = $cy + (Get-Rnd -0.3 0.3) * $h; $hr = Get-Rnd 0.8 2.6
      [void]$sb.Append("<circle cx='$(Format-Num $hx)' cy='$(Format-Num $hy)' r='$(Format-Num $hr)' fill='#141316' opacity='.7'/>")
    }
    # 윗면 빛
    [void]$sb.Append("<path d='M$(Format-Num ($cx - $w * 0.28)) $(Format-Num ($cy - $h * 0.3)) Q$(Format-Num $cx) $(Format-Num ($cy - $h * 0.47)) $(Format-Num ($cx + $w * 0.22)) $(Format-Num ($cy - $h * 0.34))' fill='none' stroke='#9a978f' stroke-opacity='.35' stroke-width='2' stroke-linecap='round'/>")
    $x += $w + (Get-Rnd 4 12)
  }
  $y += $rh - (Get-Rnd 6 12)
  $row++
}
[void]$sb.Append('</svg>')
[IO.File]::WriteAllText($out, $sb.ToString(), (New-Object System.Text.UTF8Encoding $false))
"{0}  {1:N0} KB" -f $out, ((Get-Item $out).Length / 1KB)
