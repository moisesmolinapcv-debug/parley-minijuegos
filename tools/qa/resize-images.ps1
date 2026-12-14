# resize-images.ps1 — Derivados optimizados del logo y del isotipo con System.Drawing (incluido en
# Windows). LEE design/ui-kit/assets/ (solo lectura) y ESCRIBE en src/assets/img/; no modifica
# LOGOS/ ni design/. Después recomprime con tools/qa/optimize-png.mjs (q=4 en logo y apple-touch).
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File tools/qa/resize-images.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$img = Join-Path $root 'src\assets\img'
$srcDir = Join-Path $root 'design\ui-kit\assets'

function Save-Resized([string]$src, [string]$dst, [int]$w, [int]$h, [string]$bg = $null) {
  $in = [System.Drawing.Image]::FromFile($src)
  $out = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($out)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  if ($bg) { $g.Clear([System.Drawing.ColorTranslator]::FromHtml($bg)) } else { $g.Clear([System.Drawing.Color]::Transparent) }
  # WrapMode TileFlipXY evita el halo en los bordes al reducir
  $attr = New-Object System.Drawing.Imaging.ImageAttributes
  $attr.SetWrapMode([System.Drawing.Drawing2D.WrapMode]::TileFlipXY)
  $g.DrawImage($in, (New-Object System.Drawing.Rectangle(0, 0, $w, $h)), 0, 0, $in.Width, $in.Height, [System.Drawing.GraphicsUnit]::Pixel, $attr)
  $out.Save($dst, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $out.Dispose(); $in.Dispose()
  '{0,-28} {1,4}x{2,-4} {3,7:N0} bytes (System.Drawing)' -f (Split-Path -Leaf $dst), $w, $h, (Get-Item $dst).Length
}

$logo = Join-Path $srcDir 'parley-logo.png'
$iso = Join-Path $srcDir 'parley-iso.png'
$L = [System.Drawing.Image]::FromFile($logo); $lw = $L.Width; $lh = $L.Height; $L.Dispose()
$h = 110; $w = [int][Math]::Round($lw * $h / $lh)
Save-Resized $logo (Join-Path $img 'logo-110.png') $w $h
Save-Resized $iso (Join-Path $img 'favicon-32.png') 32 32
Save-Resized $iso (Join-Path $img 'favicon-64.png') 64 64
Save-Resized $iso (Join-Path $img 'apple-touch-icon-180.png') 180 180 '#00082C'

$opt = Join-Path $root 'tools\qa\optimize-png.mjs'
node $opt --q=4 (Join-Path $img 'logo-110.png') (Join-Path $img 'apple-touch-icon-180.png')
node $opt (Join-Path $img 'favicon-32.png') (Join-Path $img 'favicon-64.png')
