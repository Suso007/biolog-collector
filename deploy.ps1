# Data Collector Deployment Script (Windows PowerShell)
# This script automates the deployment process
# Run with: .\deploy.ps1

$ErrorActionPreference = "Stop"

Write-Host "======================================" -ForegroundColor Cyan
Write-Host "Data Collector Deployment Script" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""

function Print-Success {
    param($Message)
    Write-Host "OK $Message" -ForegroundColor Green
}

function Print-Warning {
    param($Message)
    Write-Host "WARN $Message" -ForegroundColor Yellow
}

function Print-Error {
    param($Message)
    Write-Host "FAIL $Message" -ForegroundColor Red
}

# Check if .env file exists
if (-Not (Test-Path ".env")) {
    Print-Error ".env file not found!"
    Write-Host "Please create a .env file with required configuration."
    Write-Host "You can use .env.example as a template."
    exit 1
}
Print-Success ".env file found"

# Check if Node.js is installed
try {
    $nodeVersion = node -v
    Print-Success "Node.js $nodeVersion detected"
} catch {
    Print-Error "Node.js is not installed!"
    Write-Host "Please install Node.js v18 or higher from https://nodejs.org"
    exit 1
}

# Check if npm is installed
try {
    $npmVersion = npm -v
    Print-Success "npm $npmVersion detected"
} catch {
    Print-Error "npm is not installed!"
    exit 1
}

# Install PM2 if not already installed
try {
    $pm2Version = pm2 -v
    Print-Success "PM2 $pm2Version detected"
} catch {
    Print-Warning "PM2 not found. Installing PM2 globally..."
    npm install -g pm2
    npm install -g pm2-windows-startup
    Print-Success "PM2 installed successfully"
}

# Install dependencies
Write-Host ""
Write-Host "Installing dependencies..." -ForegroundColor Cyan
npm install --production=false
Print-Success "Dependencies installed"

# Build the project
Write-Host ""
Write-Host "Building TypeScript project..." -ForegroundColor Cyan
npm run build
Print-Success "Build completed"

# Generate Prisma client
Write-Host ""
Write-Host "Generating Prisma client..." -ForegroundColor Cyan
npm run prisma:generate
Print-Success "Prisma client generated"

# Create logs directory if it doesn't exist
if (-Not (Test-Path "logs")) {
    New-Item -ItemType Directory -Path "logs" | Out-Null
}
Print-Success "Logs directory created"

# Stop existing PM2 process if running
Write-Host ""
Write-Host "Checking for existing PM2 processes..." -ForegroundColor Cyan
try {
    pm2 describe data-collector 2>$null | Out-Null
    Print-Warning "Stopping existing process..."
    pm2 stop data-collector
    pm2 delete data-collector
    Print-Success "Existing process stopped"
} catch {
    Print-Success "No existing process found"
}

# Start the application with PM2
Write-Host ""
Write-Host "Starting application with PM2..." -ForegroundColor Cyan
pm2 start ecosystem.config.js
Print-Success "Application started"

# Save PM2 process list
Write-Host ""
Write-Host "Saving PM2 process list..." -ForegroundColor Cyan
pm2 save
Print-Success "Process list saved"

# Setup PM2 to start on boot (Windows)
Write-Host ""
Write-Host "Setting up PM2 startup for Windows..." -ForegroundColor Cyan
try {
    pm2-startup install
    Print-Success "PM2 will now start on Windows boot"
} catch {
    Print-Warning "Could not configure auto-startup. You may need to run this as Administrator."
    Print-Warning "To setup auto-startup manually, run: pm2-startup install (as Administrator)"
}

# Display status
Write-Host ""
Write-Host "======================================" -ForegroundColor Cyan
Write-Host "Deployment Status" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
pm2 status

Write-Host ""
Write-Host "======================================" -ForegroundColor Cyan
Write-Host "Useful PM2 Commands" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
Write-Host "  pm2 status           - Show application status"
Write-Host "  pm2 logs             - Show application logs"
Write-Host "  pm2 restart all      - Restart application"
Write-Host "  pm2 stop all         - Stop application"
Write-Host "  pm2 monit            - Monitor application"
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""
Print-Success "Deployment completed successfully!"
