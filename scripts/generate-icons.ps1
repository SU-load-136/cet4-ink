Add-Type -AssemblyName System.Drawing

function New-RoundedRectPath {
  param([float]$x, [float]$y, [float]$w, [float]$h, [float]$r)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function Render-Cet4InkIcon {
  param(
    [int]$Size,
    [string]$OutPath,
    [bool]$Maskable = $false,
    [bool]$Round = $false,
    [bool]$ForegroundOnly = $false
  )

  $bmp = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

  $s = [float]$Size
  $scale = $s / 512.0

  if ($ForegroundOnly) {
    $g.Clear([System.Drawing.Color]::Transparent)
    $pad = $s * 0.16
    $g.TranslateTransform($pad, $pad)
    $g.ScaleTransform(0.68, 0.68)
  } else {
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
      [System.Drawing.PointF]::new(0, 0),
      [System.Drawing.PointF]::new($s, $s),
      [System.Drawing.Color]::FromArgb(255, 30, 41, 59),
      [System.Drawing.Color]::FromArgb(255, 15, 23, 42)
    )

    if ($Maskable) {
      $g.FillRectangle($bgBrush, 0, 0, $s, $s)
      $pad = $s * 0.12
      $g.TranslateTransform($pad, $pad)
      $g.ScaleTransform(0.76, 0.76)
    } elseif ($Round) {
      $g.FillEllipse($bgBrush, 0, 0, $s, $s)
      $pad = $s * 0.06
      $g.TranslateTransform($pad, $pad)
      $g.ScaleTransform(0.88, 0.88)
    } else {
      $bgPath = New-RoundedRectPath -x 0 -y 0 -w $s -h $s -r (112 * $scale)
      $g.FillPath($bgBrush, $bgPath)
      $bgPath.Dispose()
    }
    $bgBrush.Dispose()
  }

  # Paper card
  $paperPath = New-RoundedRectPath -x (92 * $scale) -y (96 * $scale) -w (328 * $scale) -h (320 * $scale) -r (28 * $scale)
  $paperBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 253, 250, 242))
  $g.FillPath($paperBrush, $paperPath)
  $paperBrush.Dispose()
  $paperPath.Dispose()

  # Lines
  $linePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 203, 213, 225), (12 * $scale))
  $linePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $linePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawLine($linePen, (136 * $scale), (168 * $scale), (310 * $scale), (168 * $scale))
  $g.DrawLine($linePen, (136 * $scale), (224 * $scale), (366 * $scale), (224 * $scale))
  $g.DrawLine($linePen, (136 * $scale), (336 * $scale), (330 * $scale), (336 * $scale))
  $linePen.Dispose()

  # Highlighter line
  $hlPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(200, 253, 224, 71), (20 * $scale))
  $hlPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $hlPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawLine($hlPen, (136 * $scale), (280 * $scale), (296 * $scale), (280 * $scale))
  $hlPen.Dispose()

  # Stylus pen body
  $penPts = [System.Drawing.PointF[]]@(
    [System.Drawing.PointF]::new(366 * $scale, 118 * $scale),
    [System.Drawing.PointF]::new(408 * $scale, 160 * $scale),
    [System.Drawing.PointF]::new(280 * $scale, 288 * $scale),
    [System.Drawing.PointF]::new(226 * $scale, 300 * $scale),
    [System.Drawing.PointF]::new(238 * $scale, 246 * $scale)
  )
  $nibBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    [System.Drawing.PointF]::new(226 * $scale, 118 * $scale),
    [System.Drawing.PointF]::new(408 * $scale, 300 * $scale),
    [System.Drawing.Color]::FromArgb(255, 56, 189, 248),
    [System.Drawing.Color]::FromArgb(255, 99, 102, 241)
  )
  $g.FillPolygon($nibBrush, $penPts)
  $nibBrush.Dispose()

  # Nib dot
  $dotBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 253, 250, 242))
  $rDot = 7 * $scale
  $g.FillEllipse($dotBrush, (308 * $scale) - $rDot, (198 * $scale) - $rDot, $rDot * 2, $rDot * 2)
  $dotBrush.Dispose()

  $g.Dispose()
  $dir = Split-Path -Parent $OutPath
  if (-not (Test-Path $dir)) {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
  }
  $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

$root = Split-Path -Parent $PSScriptRoot
Render-Cet4InkIcon -Size 192 -OutPath (Join-Path $root "public\pwa-192x192.png")
Render-Cet4InkIcon -Size 512 -OutPath (Join-Path $root "public\pwa-512x512.png")
Render-Cet4InkIcon -Size 512 -OutPath (Join-Path $root "public\pwa-maskable-512x512.png") -Maskable $true
Render-Cet4InkIcon -Size 180 -OutPath (Join-Path $root "public\apple-touch-icon.png")

$androidRes = Join-Path $root "android\app\src\main\res"
if (Test-Path $androidRes) {
  $densities = @(
    @{ name = "mipmap-mdpi"; launcher = 48; fg = 108 },
    @{ name = "mipmap-hdpi"; launcher = 72; fg = 162 },
    @{ name = "mipmap-xhdpi"; launcher = 96; fg = 216 },
    @{ name = "mipmap-xxhdpi"; launcher = 144; fg = 324 },
    @{ name = "mipmap-xxxhdpi"; launcher = 192; fg = 432 }
  )
  foreach ($d in $densities) {
    $dir = Join-Path $androidRes $d.name
    Render-Cet4InkIcon -Size $d.launcher -OutPath (Join-Path $dir "ic_launcher.png")
    Render-Cet4InkIcon -Size $d.launcher -OutPath (Join-Path $dir "ic_launcher_round.png") -Round $true
    Render-Cet4InkIcon -Size $d.fg -OutPath (Join-Path $dir "ic_launcher_foreground.png") -ForegroundOnly $true
  }
}

Write-Output "Generated PWA and Android launcher PNG icons successfully."
