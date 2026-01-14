# Deployment Guide - Biometric Data Collector Service

This guide provides comprehensive instructions for deploying the Data Collector service across different platforms and environments.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Deployment Methods Overview](#deployment-methods-overview)
- [Method 1: Distribution Package (Recommended for Production)](#method-1-distribution-package-recommended-for-production)
- [Method 2: Git Clone (Development/Testing)](#method-2-git-clone-developmenttesting)
- [Platform-Specific Instructions](#platform-specific-instructions)
- [Cloud Deployment with Docker](#cloud-deployment-with-docker)
- [Post-Deployment Verification](#post-deployment-verification)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

Before deploying the service, ensure the following are installed on your target system:

### Required Software

| Software | Minimum Version | Purpose | Download Link |
|----------|----------------|---------|---------------|
| **Node.js** | v18.0.0+ | JavaScript runtime | https://nodejs.org |
| **PostgreSQL** | v12.0+ | Database server | https://www.postgresql.org |
| **Redis** | v6.0+ | Message queue | https://redis.io |

### Optional Software

| Software | Purpose | When Needed |
|----------|---------|-------------|
| **PM2** | Process manager | Production deployments (auto-installed by scripts) |
| **Git** | Version control | Git clone deployment method |
| **Docker** | Containerization | Cloud/containerized deployments |
| **Docker Compose** | Multi-container orchestration | Full stack deployment |

### System Requirements

- **CPU**: 2+ cores recommended
- **RAM**: 2GB minimum, 4GB recommended
- **Disk**: 1GB free space (plus space for logs and images)
- **Network**: Internet access for initial setup; internal network for operation
- **Ports**: 8088 (configurable) must be available

---

## Deployment Methods Overview

There are **two primary deployment methods**:

### 🎁 Method 1: Distribution Package (Production)
- **Best for**: Client deployments, production environments
- **Pros**: Pre-built, ready to deploy, smaller download
- **Cons**: Requires package creation step
- **File size**: ~70-100MB (compressed)

### 🔄 Method 2: Git Clone (Development)
- **Best for**: Development, testing, contributing
- **Pros**: Easy updates, full source access
- **Cons**: Requires build step, larger download
- **File size**: Varies with full repository

---

## Method 1: Distribution Package (Recommended for Production)

### Step 1: Creating the Distribution Package (Developer)

If you're the developer preparing the package for deployment:

**On Windows:**
```powershell
# Navigate to project directory
cd e:\datacollector\listener

# Run package creation script
powershell -File scripts\create-package.ps1
```

**On Linux/macOS:**
```bash
# Navigate to project directory
cd /path/to/datacollector/listener

# Make script executable (first time only)
chmod +x scripts/create-package.sh

# Run package creation script
./scripts/create-package.sh
```

This creates a package at `dist-package/data-collector-v1.0.0.zip` (version number may vary).

### Step 2: Prepare Environment Configuration

Create a `.env` file with the client's specific configuration:

```env
# Server Configuration
PORT=8088

# Database Connection (PostgreSQL)
DATABASE_URL='postgresql://username:password@host:5432/database?sslmode=require'

# Redis Connection
REDIS_HOST=localhost
REDIS_PORT=6379

# Table Strategy: SINGLE, PARTITIONED, or BOTH
TABLE_STRATEGY=PARTITIONED

# Image Storage
IMAGE_STORAGE_PATH=/app/data/images
SAVE_IMAGES=true
```

### Step 3: Deploy to Client System

#### Windows Deployment

1. **Extract the Package:**
   ```powershell
   # Extract to desired location
   Expand-Archive -Path data-collector-v1.0.0.zip -DestinationPath C:\DataCollector
   cd C:\DataCollector\data-collector-v1.0.0
   ```

2. **Add Configuration:**
   ```powershell
   # Copy your prepared .env file to the package directory
   Copy-Item path\to\prepared\.env .\.env
   ```

3. **Run Deployment Script:**
   
   **Option A: Using Command Prompt (simplest)**
   ```cmd
   deploy.cmd
   ```
   
   **Option B: Using PowerShell**
   ```powershell
   .\deploy.ps1
   ```

4. **Setup Auto-Start (Optional but Recommended):**
   ```powershell
   # Run as Administrator
   pm2-startup install
   pm2 save
   ```

#### Linux Deployment

1. **Extract the Package:**
   ```bash
   # Extract to desired location
   unzip data-collector-v1.0.0.zip -d /opt
   cd /opt/data-collector-v1.0.0
   ```

2. **Add Configuration:**
   ```bash
   # Copy your prepared .env file
   cp /path/to/prepared/.env ./.env
   ```

3. **Make Scripts Executable:**
   ```bash
   chmod +x deploy.sh
   ```

4. **Run Deployment Script:**
   ```bash
   ./deploy.sh
   ```

5. **Setup Auto-Start (if prompted):**
   ```bash
   # The deploy script will provide a command like:
   sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u $USER --hp $HOME
   pm2 save
   ```

#### macOS Deployment

1. **Extract the Package:**
   ```bash
   # Extract to desired location
   unzip data-collector-v1.0.0.zip -d ~/Applications
   cd ~/Applications/data-collector-v1.0.0
   ```

2. **Add Configuration:**
   ```bash
   # Copy your prepared .env file
   cp /path/to/prepared/.env ./.env
   ```

3. **Make Scripts Executable:**
   ```bash
   chmod +x deploy.sh
   ```

4. **Run Deployment Script:**
   ```bash
   ./deploy.sh
   ```

5. **Setup Auto-Start (if prompted):**
   ```bash
   # Follow the instructions provided by the deploy script
   pm2 startup
   pm2 save
   ```

---

## Method 2: Git Clone (Development/Testing)

### Step 1: Clone the Repository

```bash
# Clone the repository
git clone https://<your-git-repo-url>/datacollector/listener.git
cd listener
```

### Step 2: Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit .env with your configuration
# On Windows: notepad .env
# On Linux/macOS: nano .env or vim .env
```

### Step 3: Deploy Based on Platform

#### Windows (Git Clone Method)

```powershell
# Ensure you're in the project directory
cd path\to\listener

# Run deployment script
.\deploy.ps1
```

#### Linux/macOS (Git Clone Method)

```bash
# Ensure you're in the project directory
cd /path/to/listener

# Make script executable (first time only)
chmod +x deploy.sh

# Run deployment script
./deploy.sh
```

### Updating via Git Clone

When updates are available:

```bash
# Pull latest changes
git pull origin main

# Rebuild and restart
# On Windows:
.\deploy.ps1

# On Linux/macOS:
./deploy.sh
```

---

## Platform-Specific Instructions

### Windows-Specific Notes

#### Prerequisites Installation

1. **Node.js:**
   - Download installer from https://nodejs.org
   - Run installer (includes npm)
   - Verify: `node -v` and `npm -v`

2. **PostgreSQL:**
   - Download from https://www.postgresql.org/download/windows/
   - Use default port 5432
   - Remember credentials for `.env` file

3. **Redis:**
   - Option A: Use Redis on Windows from https://github.com/tporadowski/redis/releases
   - Option B: Use WSL2 with Linux Redis
   - Option C: Use cloud Redis service

#### Firewall Configuration

```powershell
# Allow port 8088 (run as Administrator)
New-NetFirewallRule -DisplayName "Data Collector" -Direction Inbound -LocalPort 8088 -Protocol TCP -Action Allow
```

#### Running as Windows Service

```powershell
# Install PM2 Windows service helper
npm install -g pm2-windows-service

# Install as service (run as Administrator)
pm2-startup install

# After running deploy script
pm2 save
```

### Linux-Specific Notes

#### Prerequisites Installation (Ubuntu/Debian)

```bash
# Update package list
sudo apt update

# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# Install Redis
sudo apt install -y redis-server

# Start services
sudo systemctl start postgresql
sudo systemctl start redis-server
sudo systemctl enable postgresql
sudo systemctl enable redis-server
```

#### Prerequisites Installation (RHEL/CentOS/Fedora)

```bash
# Install Node.js 20.x
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo yum install -y nodejs

# Install PostgreSQL
sudo yum install -y postgresql-server postgresql-contrib

# Initialize PostgreSQL (first time only)
sudo postgresql-setup initdb
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Install Redis
sudo yum install -y redis
sudo systemctl start redis
sudo systemctl enable redis
```

#### Firewall Configuration

```bash
# Ubuntu/Debian (UFW)
sudo ufw allow 8088/tcp

# RHEL/CentOS (firewalld)
sudo firewall-cmd --permanent --add-port=8088/tcp
sudo firewall-cmd --reload
```

#### Running as systemd Service

The deploy script configures PM2 with systemd. To manage manually:

```bash
# Start on boot
pm2 startup systemd

# Save current process list
pm2 save

# View service status
systemctl status pm2-$USER
```

### macOS-Specific Notes

#### Prerequisites Installation

Using Homebrew (recommended):

```bash
# Install Homebrew if not already installed
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Node.js
brew install node

# Install PostgreSQL
brew install postgresql@15
brew services start postgresql@15

# Install Redis
brew install redis
brew services start redis
```

#### Running as macOS Service

```bash
# Follow PM2's startup instructions
pm2 startup

# Save process list
pm2 save
```

---

## Cloud Deployment with Docker

### Option 1: Docker Only

#### Build and Run

```bash
# Build the image
docker build -t data-collector:latest .

# Run the container
docker run -d \
  --name data-collector \
  -p 8088:8088 \
  -e DATABASE_URL='postgresql://user:password@host:5432/db' \
  -e REDIS_HOST=redis-host \
  -e REDIS_PORT=6379 \
  -e TABLE_STRATEGY=PARTITIONED \
  -e SAVE_IMAGES=true \
  -v /path/to/images:/app/data/images \
  data-collector:latest
```

#### Using Environment File

```bash
# Create .env file with your configuration
docker run -d \
  --name data-collector \
  -p 8088:8088 \
  --env-file .env \
  -v /path/to/images:/app/data/images \
  data-collector:latest
```

### Option 2: Docker Compose (Full Stack)

Perfect for testing or self-contained deployments with PostgreSQL and Redis included.

#### Setup

1. **Ensure `docker-compose.yml` exists** (already in repository)

2. **Create environment file:**
   ```bash
   cp .env.example .env
   # Edit .env if needed for production
   ```

3. **Deploy the stack:**
   ```bash
   # Build and start all services
   docker-compose up -d

   # View logs
   docker-compose logs -f

   # Stop all services
   docker-compose down
   ```

4. **Access the service:**
   - Application: http://localhost:3000
   - PostgreSQL: localhost:5432
   - Redis: localhost:6379

#### Production Docker Compose Configuration

For production, update `docker-compose.yml`:

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "8088:8088"  # Production port
    environment:
      - DATABASE_URL=postgresql://postgres:${DB_PASSWORD}@postgres:5432/inrecdb
      - REDIS_HOST=redis
      - REDIS_PORT=6379
      - TABLE_STRATEGY=PARTITIONED
      - SAVE_IMAGES=true
    volumes:
      - ./data/images:/app/data/images
      - ./logs:/app/logs
    depends_on:
      - postgres
      - redis
    restart: always

  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: inrecdb
    volumes:
      - pg_data:/var/lib/postgresql/data
    restart: always

  redis:
    image: redis:alpine
    restart: always

volumes:
  pg_data:
```

### Cloud Platform Deployment

#### AWS (EC2)

1. **Launch EC2 instance** (Ubuntu 22.04 recommended, t3.medium or larger)

2. **SSH into instance:**
   ```bash
   ssh -i your-key.pem ubuntu@your-ec2-ip
   ```

3. **Install Docker:**
   ```bash
   curl -fsSL https://get.docker.com -o get-docker.sh
   sudo sh get-docker.sh
   sudo usermod -aG docker ubuntu
   # Log out and back in
   ```

4. **Deploy using Method 1 or Method 2**, or use Docker Compose

5. **Configure Security Group:**
   - Allow inbound TCP on port 8088
   - Allow PostgreSQL (5432) only from service
   - Allow Redis (6379) only from service

#### Google Cloud Platform (GCP)

1. **Create Compute Engine instance** (Ubuntu, e2-medium or larger)

2. **SSH and deploy:**
   ```bash
   # Install prerequisites
   sudo apt update && sudo apt install -y docker.io docker-compose

   # Deploy using Docker Compose or package method
   ```

3. **Configure Firewall:**
   ```bash
   gcloud compute firewall-rules create data-collector \
     --allow tcp:8088 \
     --source-ranges 0.0.0.0/0 \
     --description "Data Collector Service"
   ```

#### Microsoft Azure

1. **Create Virtual Machine** (Ubuntu 22.04, Standard_B2s or larger)

2. **SSH and deploy using any method**

3. **Configure Network Security Group:**
   - Add inbound rule for TCP/8088

#### DigitalOcean

1. **Create Droplet** (Ubuntu 22.04, 2GB RAM or more)

2. **Use one-click Docker image** or install manually

3. **Deploy using Docker Compose or package method**

4. **Configure Firewall:**
   ```bash
   ufw allow 8088/tcp
   ufw enable
   ```

---

## Post-Deployment Verification

### Health Check

After deployment, verify the service is running:

```bash
# Check via curl
curl http://localhost:8088/health

# Expected response:
# {"status":"UP","timestamp":"2025-12-27T..."}
```

Or visit in browser: `http://your-server-ip:8088/health`

### PM2 Status Check

```bash
# View running processes
pm2 status

# View logs
pm2 logs data-collector

# View real-time monitoring
pm2 monit
```

### Docker Status Check

```bash
# Check running containers
docker ps

# View logs
docker logs data-collector

# Follow logs
docker logs -f data-collector
```

### Database Connection Test

```bash
# If using PM2, check logs for database connection
pm2 logs data-collector --lines 50

# Look for messages like:
# "Database connection successful"
```

### Configure Biometric Devices

Configure your Hikvision biometric devices to send data to:

```
URL: http://your-server-ip:8088/
Method: POST
```

### Test Data Flow

1. Have an employee scan on the biometric device
2. Check logs for incoming data:
   ```bash
   # PM2 deployment
   pm2 logs data-collector
   
   # Docker deployment
   docker logs -f data-collector
   ```

3. Verify data in database:
   ```sql
   -- Connect to PostgreSQL
   SELECT * FROM bio_attendance ORDER BY punch_date_time DESC LIMIT 10;
   ```

---

## Troubleshooting

### Service Won't Start

**Check logs:**
```bash
# PM2
pm2 logs data-collector --err

# Docker
docker logs data-collector
```

**Common issues:**
- Missing `.env` file → Create from `.env.example`
- Database connection failed → Verify `DATABASE_URL` in `.env`
- Redis connection failed → Ensure Redis is running
- Port 8088 already in use → Change `PORT` in `.env` or stop conflicting service

### Database Connection Issues

**Verify PostgreSQL is running:**
```bash
# Linux/macOS
sudo systemctl status postgresql

# Windows
# Check Services app for "postgresql" service

# Docker
docker ps | grep postgres
```

**Test connection:**
```bash
# Using psql
psql "postgresql://user:password@host:5432/database"
```

**Check firewall rules** if PostgreSQL is on another server

### Redis Connection Issues

**Verify Redis is running:**
```bash
# Linux/macOS
sudo systemctl status redis

# Windows
# Check Services app for "Redis" service

# Docker
docker ps | grep redis
```

**Test connection:**
```bash
redis-cli -h localhost -p 6379 ping
# Should respond: PONG
```

### PM2 Process Keeps Restarting

```bash
# Check error logs
pm2 logs data-collector --err --lines 100

# Common causes:
# - Database not accessible
# - Invalid .env configuration
# - Missing dependencies (reinstall with: npm install)
```

### Port Already in Use

**Find process using port:**
```bash
# Linux/macOS
sudo lsof -i :8088

# Windows
netstat -ano | findstr :8088
```

**Kill process or change port in `.env`:**
```env
PORT=8089
```

### Permission Denied Errors (Linux/macOS)

```bash
# Fix file permissions
chmod +x deploy.sh

# Fix directory permissions if needed
sudo chown -R $USER:$USER .
```

### Auto-Start Not Working

**Verify PM2 startup:**
```bash
# Check if configured
pm2 startup

# Save process list
pm2 save

# Verify saved processes
pm2 resurrect
```

### Docker Issues

**Container won't start:**
```bash
# View detailed logs
docker logs data-collector

# Inspect container
docker inspect data-collector

# Remove and recreate
docker rm -f data-collector
# Then run docker run command again
```

**Network issues:**
```bash
# If using Docker Compose, ensure network connectivity
docker-compose exec app ping postgres
docker-compose exec app ping redis
```

### No Data from Devices

1. **Verify device configuration:**
   - Check device can reach server IP
   - Ping server from device network
   - Confirm URL is `http://server-ip:8088/`

2. **Check firewall:**
   ```bash
   # Temporarily disable to test
   # Linux: sudo ufw disable
   # Windows: Turn off Windows Firewall
   # Then re-enable and add proper rules
   ```

3. **Monitor incoming requests:**
   ```bash
   pm2 logs data-collector --lines 100
   # Look for incoming POST requests
   ```

### Getting Help

**Collect diagnostic information:**
```bash
# PM2 deployment
pm2 logs data-collector --lines 200 > diagnostic.txt
pm2 status >> diagnostic.txt

# Docker deployment
docker logs data-collector > diagnostic.txt
docker inspect data-collector >> diagnostic.txt

# System info
node -v >> diagnostic.txt
npm -v >> diagnostic.txt
```

**Include in support request:**
- Deployment method used
- Operating system and version
- Node.js version
- Error messages from logs
- `.env` configuration (redact passwords)
- Diagnostic file

---

## Summary

You now have multiple deployment options:

| Method | Best For | Complexity | Update Process |
|--------|----------|------------|----------------|
| **Distribution Package** | Production, client deployments | Low | Redeploy package |
| **Git Clone** | Development, testing | Medium | `git pull` + redeploy |
| **Docker** | Cloud, containerized | Medium | Rebuild image |
| **Docker Compose** | Quick setup, full stack | Low | `docker-compose up -d` |

### Quick Reference Commands

**PM2 Management:**
```bash
pm2 status                    # View status
pm2 logs data-collector       # View logs
pm2 restart data-collector    # Restart service
pm2 stop data-collector       # Stop service
pm2 start data-collector      # Start service
```

**Docker Management:**
```bash
docker ps                     # View running containers
docker logs -f data-collector # Follow logs
docker restart data-collector # Restart container
docker stop data-collector    # Stop container
docker start data-collector   # Start container
```

**Health Check:**
```bash
curl http://localhost:8088/health
```

---

For additional information, refer to:
- [README.md](file:///e:/datacollector/listener/README.md) - Service overview and features
- [ERROR_HANDLING.md](file:///e:/datacollector/listener/ERROR_HANDLING.md) - Error recovery details

**Support:** Contact your system administrator for deployment assistance.
