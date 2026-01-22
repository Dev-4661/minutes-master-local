@echo off
REM ============================================================================
REM MINUTESMASTER - STARTUP SCRIPT (Windows)
REM ============================================================================
REM This script starts both the backend API and frontend dev server
REM ============================================================================

echo.
echo ============================================================
echo    MINUTESMASTER - STARTING SERVICES
echo ============================================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

echo [INFO] Node.js version:
node -v
echo.

REM Check if .env exists
if not exist ".env" (
    echo [ERROR] .env file not found!
    echo Please copy .env.example to .env and configure it.
    pause
    exit /b 1
)

echo [INFO] Starting Backend API server...
start "MinutesMaster Backend" cmd /k "npm run server"

REM Wait a few seconds for backend to start
timeout /t 3 /nobreak >nul

echo [INFO] Starting Frontend dev server...
start "MinutesMaster Frontend" cmd /k "npm run dev"

echo.
echo ============================================================
echo    SERVICES STARTED
echo ============================================================
echo.
echo    Backend API:  http://localhost:3001
echo    Frontend:     http://localhost:5173
echo.
echo    Close the terminal windows to stop the services.
echo ============================================================
echo.
pause
