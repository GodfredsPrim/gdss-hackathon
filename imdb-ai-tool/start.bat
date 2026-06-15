@echo off
title IMDB AI Auto-Fill Pro
echo.
echo  ========================================
echo   IMDB AI Auto-Fill Pro  ^|  GDSS 2026
echo  ========================================
echo.
echo  Starting Backend  ^(port 8000^)...
start "IMDB Backend" cmd /k "cd /d "%~dp0backend" && python -m uvicorn app:app --reload --host 0.0.0.0 --port 8000"

echo  Waiting for backend to initialise...
timeout /t 3 /nobreak >nul

echo  Starting Frontend ^(port 5173^)...
start "IMDB Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo  ----------------------------------------
echo   Backend  ^>  http://localhost:8000
echo   Frontend ^>  http://localhost:5173
echo   API Docs ^>  http://localhost:8000/docs
echo  ----------------------------------------
echo.
echo  Both windows are running. Close them to stop.
pause
