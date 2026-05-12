#!/bin/bash

# EC2 User Data Script for Cloud Computing Assignment
# This script sets up and runs the entire application on EC2 startup

set -e  # Exit on any error

echo "=========================================="
echo "Starting EC2 Application Setup"
echo "=========================================="

# Update system packages
echo "Updating system packages..."
yum update -y
yum install -y curl wget git nodejs npm

# Create application directory
APP_DIR="/home/ec2-user/app"
mkdir -p $APP_DIR
cd $APP_DIR

echo "Application directory: $APP_DIR"

# Clone the repository (adjust the repository URL as needed)
echo "Cloning repository..."
if [ ! -d ".git" ]; then
    git clone https://github.com/Finnian/Cloud-Computing-Assignment-1-Group-157.git .
else
    git pull origin main
fi

# Install PM2 globally for process management
echo "Installing PM2..."
npm install -g pm2

# ========================================
# Backend Setup
# ========================================
echo ""
echo "=========================================="
echo "Setting up Backend"
echo "=========================================="

cd $APP_DIR/backend

# Install backend dependencies
echo "Installing backend dependencies..."
npm install

# Setup environment variables for backend
echo "Creating .env file for backend..."
cat > .env << 'EOF'
# AWS Configuration
AWS_REGION=us-east-1

# Server Configuration
PORT=80

# You may need to add additional environment variables here
# such as JWT secrets, database credentials, etc.
EOF

# Setup DynamoDB tables and S3 bucket
echo "Setting up DynamoDB tables and S3 bucket..."
npm run setup-db

# ========================================
# Frontend Setup
# ========================================
echo ""
echo "=========================================="
echo "Setting up Frontend"
echo "=========================================="

cd $APP_DIR/ec2\ implementation/frontend

# Install frontend dependencies
echo "Installing frontend dependencies..."
npm install

# Build frontend
echo "Building frontend..."
npm run build

# ========================================
# Start Services with PM2
# ========================================
echo ""
echo "=========================================="
echo "Starting Services"
echo "=========================================="

# Stop any existing PM2 processes
pm2 delete all 2>/dev/null || true

# Start backend service
echo "Starting backend server..."
pm2 start "$APP_DIR/backend/index.js" --name "backend" --log "$APP_DIR/logs/backend.log"

# Wait a moment for backend to start
sleep 2

# Start frontend service
echo "Starting frontend server..."
pm2 start "npm start" --cwd "$APP_DIR/ec2\ implementation/frontend" --name "frontend" --log "$APP_DIR/logs/frontend.log"

# Save PM2 configuration to restart on reboot
pm2 save
pm2 startup systemd -u ec2-user --hp /home/ec2-user

echo ""
echo "=========================================="
echo "Setup Complete!"
echo "=========================================="
echo ""
echo "Backend running on port 80"
echo "Frontend running on port 3000"
echo ""
echo "View logs with:"
echo "  pm2 logs backend"
echo "  pm2 logs frontend"
echo ""
echo "Manage services with:"
echo "  pm2 status"
echo "  pm2 restart all"
echo "=========================================="
