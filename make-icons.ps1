# 앱 아이콘(public/app/icons/*.png)을 만듭니다: 분홍~보라 바탕 + 숨비 가이드(welcome.png)
# 실행: powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $root 'public\app\icons'
New-Item -ItemType Directory -Force $dir | Out-Null
$guide = [System.Drawing.Image]::FromFile((Join-Path $root 'public\img\guide\welcome.png'))

function New-Icon([int]$size, [double]$fill, [string]$name) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
  $br = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.Color]::FromArgb(245, 132, 214)), ([System.Drawing.Color]::FromArgb(138, 107, 255)), 45.0
  $blend = New-Object System.Drawing.Drawing2D.ColorBlend 3
  $blend.Colors = @([System.Drawing.Color]::FromArgb(245, 132, 214), [System.Drawing.Color]::FromArgb(192, 101, 245), [System.Drawing.Color]::FromArgb(138, 107, 255))
  $blend.Positions = @(0.0, 0.5, 1.0)
  $br.InterpolationColors = $blend
  $g.FillRectangle($br, $rect)
  # 아래쪽 바다 물결
  $sea = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(70, 255, 255, 255))
  $g.FillEllipse($sea, [int](-0.2 * $size), [int](0.74 * $size), [int](1.4 * $size), [int](0.6 * $size))
  # 캐릭터: 아이콘의 $fill 비율 안에 맞춤
  $box = $size * $fill
  $scale = [Math]::Min($box / $guide.Width, $box / $guide.Height)
  $w = $guide.Width * $scale; $h = $guide.Height * $scale
  $g.DrawImage($guide, [float](($size - $w) / 2), [float](($size - $h) / 2 + $size * 0.03), [float]$w, [float]$h)
  $g.Dispose()
  $bmp.Save((Join-Path $dir $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  $name
}

New-Icon 192 0.86 'icon-192.png'
New-Icon 512 0.86 'icon-512.png'
New-Icon 512 0.66 'maskable-512.png'   # 안드로이드가 동그랗게 잘라도 얼굴이 남도록 작게
New-Icon 180 0.86 'apple-touch-icon.png'
$guide.Dispose()
