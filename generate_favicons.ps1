Add-Type -AssemblyName System.Drawing

function Create-RoundedRectanglePath {
    param(
        [float]$x,
        [float]$y,
        [float]$width,
        [float]$height,
        [float]$radius
    )
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $diameter = $radius * 2
    $rect = New-Object System.Drawing.RectangleF($x, $y, $diameter, $diameter)
    
    $path.AddArc($rect, 180, 90)
    $rect.X = $x + $width - $diameter
    $path.AddArc($rect, 270, 90)
    $rect.Y = $y + $height - $diameter
    $path.AddArc($rect, 0, 90)
    $rect.X = $x
    $path.AddArc($rect, 90, 90)
    $path.CloseFigure()
    return $path
}

function Render-MasterIcon {
    $size = 512
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    
    $g.Clear([System.Drawing.Color]::Transparent)
    
    # Official Marvel Red gradient
    $redTop = [System.Drawing.Color]::FromArgb(230, 36, 41)
    $redBottom = [System.Drawing.Color]::FromArgb(184, 29, 34)
    
    $margin = 12.0
    $w = $size - 24.0
    $h = $size - 24.0
    $radius = 112.0
    
    $path = Create-RoundedRectanglePath $margin $margin $w $h $radius
    $rectGradient = New-Object System.Drawing.RectangleF($margin, $margin, $w, $h)
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rectGradient, $redTop, $redBottom, 90.0)
    $g.FillPath($brush, $path)
    
    # Subtle inner highlight border
    $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(75, 255, 255, 255), 12.0)
    $g.DrawPath($pen, $path)
    
    # Impact font: bold, condensed, comic book title look
    $fontSize = 180.0
    $font = New-Object System.Drawing.Font("Impact", $fontSize, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
    
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
    $sf.FormatFlags = [System.Drawing.StringFormatFlags]::NoWrap
    
    $textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $textRect = New-Object System.Drawing.RectangleF(0, 10.0, $size, $size)
    
    $g.DrawString("D616", $font, $textBrush, $textRect, $sf)
    
    $pen.Dispose()
    $brush.Dispose()
    $textBrush.Dispose()
    $font.Dispose()
    $path.Dispose()
    $g.Dispose()
    
    return $bmp
}

function Downsample-Icon {
    param(
        [System.Drawing.Bitmap]$source,
        [int]$targetSize
    )
    
    $dest = New-Object System.Drawing.Bitmap($targetSize, $targetSize, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($dest)
    
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    
    $g.DrawImage($source, 0, 0, $targetSize, $targetSize)
    $g.Dispose()
    
    return $dest
}

function Save-MultiIconFile {
    param(
        [System.Drawing.Bitmap[]]$bitmaps,
        [string]$icoPath
    )
    
    $pngBytesList = @()
    foreach ($b in $bitmaps) {
        $ms = New-Object System.IO.MemoryStream
        $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $pngBytesList += ,$ms.ToArray()
        $ms.Dispose()
    }
    
    $fs = [System.IO.File]::Create($icoPath)
    $bw = New-Object System.IO.BinaryWriter($fs)
    
    # ICONHEADER: Reserved (2), Type (2 = 1 for icon), Count (2)
    $bw.Write([uint16]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]$bitmaps.Length)
    
    # Header is 6 bytes, each ICONDIRENTRY is 16 bytes
    $offset = 6 + (16 * $bitmaps.Length)
    
    for ($i = 0; $i -lt $bitmaps.Length; $i++) {
        $b = $bitmaps[$i]
        $bytes = $pngBytesList[$i]
        
        $width = if ($b.Width -ge 256) { [byte]0 } else { [byte]$b.Width }
        $height = if ($b.Height -ge 256) { [byte]0 } else { [byte]$b.Height }
        
        $bw.Write($width)           # bWidth
        $bw.Write($height)          # bHeight
        $bw.Write([byte]0)          # bColorCount
        $bw.Write([byte]0)          # bReserved
        $bw.Write([uint16]1)        # wPlanes
        $bw.Write([uint16]32)       # wBitCount
        $bw.Write([uint32]$bytes.Length) # dwBytesInRes
        $bw.Write([uint32]$offset)       # dwImageOffset
        
        $offset += $bytes.Length
    }
    
    # Write image streams
    for ($i = 0; $i -lt $bitmaps.Length; $i++) {
        $bw.Write($pngBytesList[$i])
    }
    
    $bw.Flush()
    $bw.Close()
    $fs.Close()
}

$master = Render-MasterIcon

# Generate 16x16, 32x32, 48x48, 180x180
$bmp16 = Downsample-Icon $master 16
$bmp16.Save("d:\MMRPG\favicon-16x16.png", [System.Drawing.Imaging.ImageFormat]::Png)

$bmp32 = Downsample-Icon $master 32
$bmp32.Save("d:\MMRPG\favicon-32x32.png", [System.Drawing.Imaging.ImageFormat]::Png)

$bmp48 = Downsample-Icon $master 48
$bmp48.Save("d:\MMRPG\favicon-48x48.png", [System.Drawing.Imaging.ImageFormat]::Png)

$bmp180 = Downsample-Icon $master 180
$bmp180.Save("d:\MMRPG\apple-touch-icon.png", [System.Drawing.Imaging.ImageFormat]::Png)

# Build favicon.ico
Save-MultiIconFile @($bmp16, $bmp32, $bmp48) "d:\MMRPG\favicon.ico"

# Clean up
$bmp16.Dispose()
$bmp32.Dispose()
$bmp48.Dispose()
$bmp180.Dispose()
$master.Dispose()

Write-Host "All updated favicons generated successfully with single-line D616!"
