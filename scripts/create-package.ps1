# Create Distribution Package Script (Windows PowerShell)
# This script creates a client-ready package without source code

$ErrorActionPreference = "Stop"

$version = (Get-Content package.json | ConvertFrom-Json).version
$packageName = "data-collector-v$version"
$distDir = "dist-package"

Write-Host "======================================" -ForegroundColor Cyan
Write-Host "Creating Distribution Package" -ForegroundColor Cyan
Write-Host "Version: $version" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""

# Clean previous builds
if (Test-Path $distDir) {
    Write-Host "Cleaning previous builds..." -ForegroundColor Yellow
    Remove-Item -Recurse -Force $distDir
}

# Create dist directory
New-Item -ItemType Directory -Force -Path "$distDir\$packageName" | Out-Null

# Build the project
Write-Host "Building TypeScript project..." -ForegroundColor Cyan
npm run build

# Install production dependencies only
Write-Host "Installing production dependencies..." -ForegroundColor Cyan
npm install --production

# Generate Prisma client
Write-Host "Generating Prisma client..." -ForegroundColor Cyan
npm run prisma:generate

# Copy required files
Write-Host "Copying files to package..." -ForegroundColor Cyan

Copy-Item -Recurse dist "$distDir\$packageName\"
Copy-Item -Recurse prisma "$distDir\$packageName\"
Copy-Item -Recurse node_modules "$distDir\$packageName\"
Copy-Item package.json "$distDir\$packageName\"
Copy-Item package-lock.json "$distDir\$packageName\"
Copy-Item ecosystem.config.js "$distDir\$packageName\"
Copy-Item deploy.sh "$distDir\$packageName\"
Copy-Item deploy.ps1 "$distDir\$packageName\"
Copy-Item deploy.cmd "$distDir\$packageName\"
Copy-Item .env.example "$distDir\$packageName\"
Copy-Item -Recurse deploy "$distDir\$packageName\"

# Create empty logs directory
New-Item -ItemType Directory -Force -Path "$distDir\$packageName\logs" | Out-Null

# Create README in package root
$readme = @"
# Data Collector Application

## Quick Start

1. Create your ``.env`` file (you should have received this from your administrator)
2. Run the deployment script:
   - **Windows**: Double-click ``deploy.cmd`` or run ``.\deploy.ps1`` in PowerShell
   - **Linux/macOS**: Run ``./deploy.sh``

For detailed instructions, see ``deploy/README.md``

## Support

Contact your system administrator for support.
"@

$readme | Out-File -FilePath "$distDir\$packageName\README.md" -Encoding UTF8

# Create archive
Write-Host "Creating archive..." -ForegroundColor Cyan
Compress-Archive -Path "$distDir\$packageName" -DestinationPath "$distDir\$packageName.zip" -Force

# Show package info
$packageSize = (Get-Item "$distDir\$packageName.zip").Length / 1MB
$packageSize = [math]::Round($packageSize, 2)

Write-Host ""
Write-Host "======================================" -ForegroundColor Green
Write-Host "Package Created Successfully!" -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Green
Write-Host "Location: $distDir\$packageName.zip" -ForegroundColor White
Write-Host "Size: $packageSize MB" -ForegroundColor White
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Create client-specific .env file" -ForegroundColor White
Write-Host "2. Send package and .env to client" -ForegroundColor White
Write-Host "3. See deploy/DISTRIBUTE.md for details" -ForegroundColor White
Write-Host "======================================" -ForegroundColor Green
