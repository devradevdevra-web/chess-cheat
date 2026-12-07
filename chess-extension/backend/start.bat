@echo off
REM Chess.com Analyzer Backend Server Launcher
REM This script starts the Node.js backend server

echo.
echo ========================================
echo   Chess.com Analyzer Backend Launcher
echo ========================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Node.js is not installed or not in PATH
    echo.
    echo Please install Node.js from https://nodejs.org/
    echo Then add it to your system PATH
    echo.
    pause
    exit /b 1
)

REM Check if npm is installed
where npm >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: npm is not installed
    echo.
    pause
    exit /b 1
)

REM Check if node_modules exists
if not exist "node_modules\" (
    echo Installing dependencies...
    call npm install
    if %ERRORLEVEL% NEQ 0 (
        echo ERROR: Failed to install dependencies
        pause
        exit /b 1
    )
    echo Dependencies installed successfully!
    echo.
)

REM Check if .env file exists
if not exist ".env" (
    echo Creating .env file...
    (
        echo # Stockfish executable path
        echo STOCKFISH_PATH=C:\Users\timbe\Desktop\Cloudflared\stockfish-windows-x86-64-universal.exe
        echo.
        echo # Server configuration
        echo PORT=3000
        echo NODE_ENV=production
        echo.
        echo # Engine options
        echo ENGINE_THREADS=4
        echo ENGINE_HASH=512
        echo ENGINE_MULTI_PV=3
    ) > .env
    echo .env file created!
    echo.
)

REM Start the server
echo Starting Chess Stockfish Backend Server...
echo.
echo Backend will run on: http://localhost:3000
echo.
echo Extension should auto-detect the backend
echo Press Ctrl+C to stop the server
echo.

call npm start

pause
