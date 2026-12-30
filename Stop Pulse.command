#!/bin/bash
# Mac: stops only the program that answers on Pulse's own port, and only if it is Pulse.
pid=$(lsof -ti tcp:4870 -sTCP:LISTEN | head -n 1)
if [ -n "$pid" ] && ps -o command= -p "$pid" | grep -q "server.py"; then
  kill "$pid" && echo "Pulse stopped."
else
  echo "Pulse was not running."
fi
