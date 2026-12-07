#!/bin/bash

# Chess.com Analyzer Backend Server Launcher
# This script starts the Node.js backend server for Mac/Linux

echo ""
echo "========================================"
echo "  Chess.com Analyzer Backend Launcher"
echo "========================================"
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js is not installed"
    echo ""
    echo "Please install Node.js from https://nodejs.org/"
    echo ""
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "ERROR: npm is not installed"
    echo ""
    exit 1
fi

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
    if [ $? -ne 0 ]; then
        echo "ERROR: Failed to install dependencies"
        exit 1
    fi
    echo "Dependencies installed successfully!"
    echo ""
fi

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "Creating .env file..."
    cat > .env << EOF
# Stockfish executable path (macOS/Linux)
STOCKFISH_PATH=/usr/local/bin/stockfish

# Server configuration
PORT=3000
NODE_ENV=production

# Engine options
ENGINE_THREADS=4
ENGINE_HASH=512
ENGINE_MULTI_PV=3
EOF
    echo ".env file created!"
    echo ""
    echo "⚠️  Please update STOCKFISH_PATH in .env if needed"
    echo ""
fi

# Start the server
echo "Starting Chess Stockfish Backend Server..."
echo ""
echo "Backend will run on: http://localhost:3000"
echo ""
echo "Extension should auto-detect the backend"
echo "Press Ctrl+C to stop the server"
echo ""

npm start
