@echo off
REM ============================================================================
REM MINUTESMASTER - SETUP VERIFICATION SCRIPT
REM ============================================================================
REM Run this to verify your environment is correctly configured
REM ============================================================================

echo.
echo ============================================================
echo    MINUTESMASTER - ENVIRONMENT CHECK
echo ============================================================
echo.

set ERRORS=0

REM Check Node.js
echo [1/5] Checking Node.js...
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo       [FAIL] Node.js not found
    set /a ERRORS+=1
) else (
    for /f "tokens=*" %%i in ('node -v') do echo       [OK] Node.js %%i
)

REM Check npm
echo [2/5] Checking npm...
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo       [FAIL] npm not found
    set /a ERRORS+=1
) else (
    for /f "tokens=*" %%i in ('npm -v') do echo       [OK] npm %%i
)

REM Check node_modules
echo [3/5] Checking dependencies...
if not exist "node_modules" (
    echo       [FAIL] node_modules not found - run: npm install
    set /a ERRORS+=1
) else (
    echo       [OK] node_modules exists
)

REM Check .env file
echo [4/5] Checking .env configuration...
if not exist ".env" (
    echo       [FAIL] .env file not found
    echo              Create .env file with database credentials
    set /a ERRORS+=1
) else (
    echo       [OK] .env file exists
    
    REM Check for required variables
    findstr /C:"DB_HOST" .env >nul
    if %errorlevel% neq 0 (
        echo       [WARN] DB_HOST not found in .env
    )
    findstr /C:"DB_PASSWORD" .env >nul
    if %errorlevel% neq 0 (
        echo       [WARN] DB_PASSWORD not found in .env
    )
    findstr /C:"JWT_SECRET" .env >nul
    if %errorlevel% neq 0 (
        echo       [WARN] JWT_SECRET not found in .env
    )
)

REM Check PostgreSQL connection
echo [5/5] Testing PostgreSQL connection...
cd /d "%~dp0\.."
call npx tsx scripts/test-db-connection.ts 2>nul
if %errorlevel% neq 0 (
    echo       [FAIL] Database connection failed
    set /a ERRORS+=1
) else (
    echo       [OK] Database connected successfully
)

echo.
echo ============================================================
if %ERRORS% equ 0 (
    echo    ALL CHECKS PASSED - Ready to start!
    echo    Run: scripts\start-all.bat
) else (
    echo    %ERRORS% ERROR(S) FOUND - Please fix before starting
)
echo ============================================================
echo.
pause
