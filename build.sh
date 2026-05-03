#!/usr/bin/env bash
# Exit on error
set -o errexit

# Install backend dependencies
echo "Installing backend dependencies..."
cd backend
pip install -r requirements.txt

# Install frontend dependencies and build
echo "Building frontend..."
cd ../frontend
npm install
npm run build

echo "Build complete!"
