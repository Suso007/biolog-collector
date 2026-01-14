#!/bin/bash

# Data Collector Deployment Script (Linux/macOS)
# This script automates the deployment process

set -e  # Exit on any error

echo "======================================"
echo "Data Collector Deployment Script"
echo "======================================"
echo ""

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Function to print colored messages
print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

# Check if .env file exists
if [ ! -f .env ]; then
    print_error ".env file not found!"
    echo "Please create a .env file with required configuration."
    echo "You can use .env.example as a template."
    exit 1
fi
print_success ".env file found"

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed!"
    echo "Please install Node.js v18 or higher from https://nodejs.org"
    exit 1
fi
print_success "Node.js $(node -v) detected"

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    print_error "npm is not installed!"
    exit 1
fi
print_success "npm $(npm -v) detected"

# Install PM2 if not already installed
if ! command -v pm2 &> /dev/null; then
    print_warning "PM2 not found. Installing PM2 globally..."
    npm install -g pm2
    print_success "PM2 installed successfully"
else
    print_success "PM2 $(pm2 -v) detected"
fi

# Install dependencies
echo ""
echo "Installing dependencies..."
npm install --production=false
print_success "Dependencies installed"

# Build the project
echo ""
echo "Building TypeScript project..."
npm run build
print_success "Build completed"

# Generate Prisma client
echo ""
echo "Generating Prisma client..."
npm run prisma:generate
print_success "Prisma client generated"

# Create logs directory if it doesn't exist
mkdir -p logs
print_success "Logs directory created"

# Stop existing PM2 process if running
echo ""
echo "Checking for existing PM2 processes..."
if pm2 describe data-collector &> /dev/null; then
    print_warning "Stopping existing process..."
    pm2 stop data-collector
    pm2 delete data-collector
    print_success "Existing process stopped"
else
    print_success "No existing process found"
fi

# Start the application with PM2
echo ""
echo "Starting application with PM2..."
pm2 start ecosystem.config.js
print_success "Application started"

# Save PM2 process list
echo ""
echo "Saving PM2 process list..."
pm2 save
print_success "Process list saved"

# Setup PM2 to start on boot
echo ""
echo "Setting up PM2 startup script..."
pm2 startup | grep -v "PM2" | bash || true
print_success "Startup script configured"

# Display status
echo ""
echo "======================================"
echo "Deployment Status"
echo "======================================"
pm2 status

echo ""
echo "======================================"
echo "Useful PM2 Commands"
echo "======================================"
echo "  pm2 status           - Show application status"
echo "  pm2 logs             - Show application logs"
echo "  pm2 restart all      - Restart application"
echo "  pm2 stop all         - Stop application"
echo "  pm2 monit            - Monitor application"
echo "======================================"
echo ""
print_success "Deployment completed successfully!"
