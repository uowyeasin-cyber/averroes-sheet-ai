@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js LTS from nodejs.org first. & pause & exit /b 1)
if not exist node_modules\office-addin-dev-certs call npm install --no-audit --no-fund office-addin-dev-certs
node server.cjs
pause
