@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js est requis : https://nodejs.org & pause & exit /b 1)
if not exist node_modules call npm install
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
npm start
pause
