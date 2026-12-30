@echo off
rem Windows: starts Pulse and opens it in your browser.
cd /d "%~dp0"
python -c "import sys; sys.exit(sys.version_info < (3, 9))" >nul 2>nul
if errorlevel 1 goto nopython
rem Forget an earlier "Stop Pulse". The keeper is used only if you ran "Keep Pulse on.ps1" yourself.
if exist "data\stopped" del "data\stopped"
if exist "data\keep-on" (start "" pythonw keep.py --start) else (start "" pythonw server.py)
timeout /t 2 /nobreak >nul
start "" http://localhost:4870
exit /b 0
:nopython
echo Pulse needs Python 3.9 or newer. Get it from python.org, tick "Add python.exe to PATH", then open this again.
pause
