@echo off
chcp 65001 >nul
cd /d "%~dp0"
python -c "import sys; assert sys.version_info >= (3,10)" >nul 2>nul
if errorlevel 1 (
  echo 未找到 Python 3.10 以上版本，请先安装 Python。
  pause
  exit /b 1
)
python app.py --open
if errorlevel 1 (
  echo 启动未成功；若已在运行，请在浏览器打开 http://127.0.0.1:8765/
  pause
)
