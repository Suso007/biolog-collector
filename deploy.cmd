@echo off
REM Data Collector Deployment Script (Windows CMD)
REM This is a simple wrapper that calls the PowerShell script

echo ======================================
echo Data Collector Deployment Script
echo ======================================
echo.

REM Check if PowerShell is available
where powershell >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: PowerShell is not available on this system
    echo Please install PowerShell or use deploy.ps1 directly
    pause
    exit /b 1
)

REM Run the PowerShell deployment script
powershell -ExecutionPolicy Bypass -File "%~dp0deploy.ps1"

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo Deployment failed! Check the errors above.
    pause
    exit /b 1
)

echo.
echo Press any key to exit...
pause >nul
