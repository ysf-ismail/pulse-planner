"""Windows only, and only if you turn it on (see "Keep Pulse on.ps1"): starts server.py with no window,
and starts it again when it stops.

pythonw keep.py            does nothing if a keeper is already on, or after Stop Pulse
pythonw keep.py --start    forget an earlier Stop first (Start Pulse and sign-in do this)

The server still listens on 127.0.0.1 only; this file opens no port of its own.
"""
import ctypes
import datetime as dt
import socket
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
PORT = 4870


def only_one(port):
    """A Windows handle while this is the only keeper for the port, else None. Windows frees it when we die."""
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateMutexW.restype = ctypes.c_void_p
    kernel.CloseHandle.argtypes = [ctypes.c_void_p]
    handle = kernel.CreateMutexW(None, False, "Local\\PulsePlannerKeeper-%d" % port)
    if handle and ctypes.get_last_error() != 183:       # 183: it exists already
        return handle
    if handle:
        kernel.CloseHandle(handle)
    return None


def free(port):
    with socket.socket() as s:
        try:
            s.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False


def note(folder, text):
    log = folder / "keep.log"
    with log.open("a" if log.exists() and log.stat().st_size < 100_000 else "w", encoding="utf-8") as out:
        out.write("%s %s\n" % (dt.datetime.now().isoformat(timespec="seconds"), text))


def keep(command, port, stopped, tick=1.0):
    """Runs `command` over and over until the file `stopped` appears."""
    folder, pause = stopped.parent, 1
    while not stopped.exists():
        if not free(port):          # one started by hand is answering: leave it, take over when it goes
            time.sleep(tick)
            continue
        began = time.monotonic()
        try:
            child = subprocess.Popen(command, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        except OSError as e:
            note(folder, "could not start: %s" % e)
        else:
            note(folder, "started %d" % child.pid)
            while child.poll() is None:
                if stopped.exists():
                    child.kill()
                    child.wait()
                    note(folder, "stopped")
                    return
                time.sleep(tick)
            note(folder, "ended with %s" % child.returncode)
        # One second after a long run; slower and slower (up to a minute) if it keeps falling over.
        pause = 1 if time.monotonic() - began > 60 else min(pause * 2, 60)
        until = time.monotonic() + pause
        while time.monotonic() < until and not stopped.exists():
            time.sleep(min(tick, pause))


def main(argv, command=None, port=PORT, data=HERE / "data"):
    data.mkdir(exist_ok=True)
    stopped, start = data / "stopped", "--start" in argv
    if start and stopped.exists():
        stopped.unlink()
    handle = only_one(port)
    for _ in range(10 if start else 0):      # an old keeper may still be on its way out after Stop
        if handle:
            break
        time.sleep(.5)
        handle = only_one(port)
    if handle:
        keep(command or [sys.executable, str(HERE / "server.py")], port, stopped)


if __name__ == "__main__":
    main(sys.argv[1:])
