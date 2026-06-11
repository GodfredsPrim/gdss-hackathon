@echo off
echo Starting IMDB AI Auto-Fill Pro Backend...
cd /d "%~dp0backend"
python -m uvicorn app:app --reload --host 0.0.0.0 --port 8000
pause
