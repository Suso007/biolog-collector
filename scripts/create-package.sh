#!/bin/bash
# Create Distribution Package Script
# This script creates a client-ready package without source code

set -e

VERSION=$(node -p "require('./package.json').version")
PACKAGE_NAME="data-collector-v${VERSION}"
DIST_DIR="dist-package"

echo "======================================"
echo "Creating Distribution Package"
echo "Version: ${VERSION}"
echo "======================================"
echo ""

# Clean previous builds
if [ -d "$DIST_DIR" ]; then
    echo "Cleaning previous builds..."
    rm -rf "$DIST_DIR"
fi

# Create dist directory
mkdir -p "${DIST_DIR}/${PACKAGE_NAME}"

# Build the project
echo "Building TypeScript project..."
npm run build

# Install production dependencies only
echo "Installing production dependencies..."
npm install --production

# Generate Prisma client
echo "Generating Prisma client..."
npm run prisma:generate

# Copy required files
echo "Copying files to package..."

cp -r dist "${DIST_DIR}/${PACKAGE_NAME}/"
cp -r prisma "${DIST_DIR}/${PACKAGE_NAME}/"
cp -r node_modules "${DIST_DIR}/${PACKAGE_NAME}/"
cp package.json "${DIST_DIR}/${PACKAGE_NAME}/"
cp package-lock.json "${DIST_DIR}/${PACKAGE_NAME}/"
cp ecosystem.config.js "${DIST_DIR}/${PACKAGE_NAME}/"
cp deploy.sh "${DIST_DIR}/${PACKAGE_NAME}/"
cp deploy.ps1 "${DIST_DIR}/${PACKAGE_NAME}/"
cp deploy.cmd "${DIST_DIR}/${PACKAGE_NAME}/"
cp .env.example "${DIST_DIR}/${PACKAGE_NAME}/"
cp -r deploy "${DIST_DIR}/${PACKAGE_NAME}/"

# Create empty logs directory
mkdir -p "${DIST_DIR}/${PACKAGE_NAME}/logs"

# Create README in package root
cat > "${DIST_DIR}/${PACKAGE_NAME}/README.md" << 'EOF'
# Data Collector Application

## Quick Start

1. Create your `.env` file (you should have received this from your administrator)
2. Run the deployment script:
   - **Windows**: Double-click `deploy.cmd` or run `.\deploy.ps1` in PowerShell
   - **Linux/macOS**: Run `./deploy.sh`

For detailed instructions, see `deploy/README.md`

## Support

Contact your system administrator for support.
EOF

# Create archive
echo "Creating archive..."
cd "$DIST_DIR"
tar -czf "${PACKAGE_NAME}.tar.gz" "${PACKAGE_NAME}"
cd ..

# Show package info
PACKAGE_SIZE=$(du -sh "${DIST_DIR}/${PACKAGE_NAME}.tar.gz" | cut -f1)

echo ""
echo "======================================"
echo "Package Created Successfully!"
echo "======================================"
echo "Location: ${DIST_DIR}/${PACKAGE_NAME}.tar.gz"
echo "Size: ${PACKAGE_SIZE}"
echo ""
echo "Next steps:"
echo "1. Create client-specific .env file"
echo "2. Send package and .env to client"
echo "3. See deploy/DISTRIBUTE.md for details"
echo "======================================"
