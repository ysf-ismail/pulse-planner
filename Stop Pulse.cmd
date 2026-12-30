@echo off
rem First tells the keeper (keep.py, only there if you turned it on) to stay off, until Start Pulse or the next sign-in.
if not exist "%~dp0data" mkdir "%~dp0data"
echo stopped> "%~dp0data\stopped"
rem Stops only the program that answers on Pulse's own port, and only if it is Pulse.
powershell -NoProfile -Command "$c = Get-NetTCPConnection -LocalPort 4870 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if ($c) { $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $c.OwningProcess); if ($p.CommandLine -match 'server.py') { Stop-Process -Id $p.ProcessId; 'Pulse stopped.' } } else { 'Pulse was not running.' }"
timeout /t 3 >nul
