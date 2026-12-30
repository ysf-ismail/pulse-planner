@echo off
rem Builds PulseReader.exe with the compiler that comes with Windows. Nothing to install.
setlocal
cd /d "%~dp0"
set F=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319
set M=%WINDIR%\System32\WinMetadata
"%F%\csc.exe" /nologo /optimize /platform:x64 /out:PulseReader.exe /r:"%M%\Windows.Foundation.winmd" /r:"%M%\Windows.Devices.winmd" /r:"%M%\Windows.Storage.winmd" /r:"%F%\System.Runtime.dll" /r:"%F%\System.Runtime.InteropServices.WindowsRuntime.dll" /r:"%F%\System.Threading.Tasks.dll" PulseReader.cs
