@echo off
cd /d "%~dp0"
python app.py --simulate --port 18766 --open
if errorlevel 1 pause
