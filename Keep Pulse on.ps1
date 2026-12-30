# Optional. Nothing here happens unless you run this file yourself.
# Pulse starts hidden when you sign in to Windows, and comes back if it stops. No admin rights.
#   Keep Pulse on.ps1            turn it on
#   Keep Pulse on.ps1 -DryRun    only say what would be done
#   Keep Pulse on.ps1 -Undo      turn it off again (add -DryRun to only say what that would do)
# "Stop Pulse.cmd" keeps it off until "Start Pulse.cmd" or the next sign-in.
param([switch]$Undo, [switch]$DryRun)
$ErrorActionPreference = 'Stop'
$task = 'Pulse planner keep on'
$port = 4870
$link = Join-Path ([Environment]::GetFolderPath('Startup', 'DoNotVerify')) 'Pulse planner.lnk'
$data = Join-Path $PSScriptRoot 'data'
$flag = Join-Path $data 'stopped'
$mark = Join-Path $data 'keep-on'      # "Start Pulse.cmd" reads this to know that you turned it on
$found = Get-Command pythonw.exe -ErrorAction SilentlyContinue
if (-not $found) { throw 'Pulse needs Python 3.9 or newer, with "Add python.exe to PATH" ticked when you install it.' }
$pythonw = $found.Source

if ($DryRun) {
    'Dry run: nothing is changed.'
    if ($Undo) {
        "Would remove the scheduled task '$task'."
        "Would remove the sign-in shortcut $link"
        "Would stop Pulse and its keeper (port $port, server.py only), then start server.py once, with nothing watching it."
    } else {
        "Would stop the Pulse running now (port $port, server.py only)."
        "Would make the sign-in shortcut $link : $pythonw keep.py --start   (in $PSScriptRoot)"
        "Would register the scheduled task '$task' for this user (every 5 minutes, limited rights): $pythonw keep.py"
        "Would write $mark and start the keeper now."
    }
    return
}

function Stop-Pulse {
    New-Item -ItemType Directory -Force $data | Out-Null
    'stopped' | Set-Content -Encoding ascii $flag
    Start-Sleep -Seconds 2
    $c = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($c) {
        $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $c.OwningProcess)
        if ($p.CommandLine -match 'server\.py') { Stop-Process -Id $p.ProcessId }
    }
    Start-Sleep -Seconds 2
}

if ($Undo) {
    if (Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue) { Unregister-ScheduledTask -TaskName $task -Confirm:$false }
    if (Test-Path -LiteralPath $link) { Remove-Item -LiteralPath $link }
    Stop-Pulse
    if (Test-Path -LiteralPath $mark) { Remove-Item -LiteralPath $mark }
    Remove-Item -LiteralPath $flag
    Start-Process -FilePath $pythonw -ArgumentList 'server.py' -WorkingDirectory $PSScriptRoot
    'Off: Pulse no longer starts by itself. It is running now, until you stop it or sign out.'
    return
}

Stop-Pulse
Remove-Item -LiteralPath $flag
'on' | Set-Content -Encoding ascii $mark

$s = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
$s.TargetPath = $pythonw
$s.Arguments = 'keep.py --start'
$s.WorkingDirectory = $PSScriptRoot
$s.Description = 'Pulse planner'
$s.Save()

try {
    $action = New-ScheduledTaskAction -Execute $pythonw -Argument 'keep.py' -WorkingDirectory $PSScriptRoot
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Minutes 5)
    $settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
    $who = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
    Register-ScheduledTask -TaskName $task -Action $action -Trigger $trigger -Settings $settings -Principal $who -Force | Out-Null
    "Task '$task' is on."
} catch {
    Write-Warning "The task could not be made ($($_.Exception.Message)). Pulse still starts at sign-in and restarts after a crash."
}

Start-Process -FilePath $pythonw -ArgumentList 'keep.py', '--start' -WorkingDirectory $PSScriptRoot
'On: Pulse starts at sign-in and comes back if it stops. "Stop Pulse.cmd" keeps it off.'
