@echo off
cd /d "%~dp0"
python app.py --port 18765 --db "data\reports-pilot.sqlite" --open
if errorlevel 1 pause
