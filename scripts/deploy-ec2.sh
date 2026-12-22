#!/bin/bash
# PetSpot Backend — AWS EC2 Ubuntu 24.04 Setup & Deployment Script
# Optimized for t2.micro (100% Free Tier Eligible with 2GB Swap)

set -e

echo "=== 1. Setting up 2GB Swap Space (Prevents t2.micro OOM during build) ==="
if [ ! -f /swapfile ]; then
    sudo fallocate -l 2G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile
    sudo swapon /swapfile
    echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
    echo "Swap space created successfully!"
else
    echo "Swap space already exists."
fi

echo "=== 2. Updating System & Installing Prerequisites ==="
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential nginx certbot python3-certbot-nginx

echo "=== 3. Installing Node.js 20 LTS & PM2 ==="
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt install -y nodejs
fi

node -v
npm -v

sudo npm install -g pm2

echo "=== 4. Setting up Project Repository ==="
mkdir -p ~/apps
cd ~/apps

if [ ! -d "petSpot-dev" ]; then
    git clone https://github.com/YElessawy/petSpot-dev.git
    cd petSpot-dev
else
    cd petSpot-dev
    git checkout master || git checkout main
    git pull
fi

cd petspot-backend

echo "=== 5. Installing Dependencies & Building Backend ==="
npm install
npx nest build

echo "=== 6. Managing PM2 Application Process ==="
pm2 describe petspot-backend > /dev/null 2>&1
if [ $? -eq 0 ]; then
    pm2 reload petspot-backend --update-env
else
    pm2 start dist/src/main.js --name petspot-backend --env production
fi

pm2 save

echo "=== Deployment Completed Successfully! ==="
echo "Next step: Configure Nginx using scripts/nginx-petspot.conf and run Certbot for SSL."
