# Set up Pulse with Antigravity

**How to use:** clone or download this project, open its folder in Google Antigravity, then paste everything below the line.

---

This folder is Pulse, a daily planner that runs on my own laptop. Set it up with me. Read `README.md` first. Do not change any code, do not upload anything, and never open or print the files in `data` or in the `.pulse-planner` folder in my home folder.

1. **Check Python.** Run `python --version` (on a Mac, `python3 --version`, and use `python3` from here on). It must be 3.9 or newer. If it is missing or older, send me to python.org and wait. On Windows, tell me to tick "Add python.exe to PATH".
2. **Start the app.** Run `python server.py` in the background and check that http://localhost:4870 opens. If it says Pulse is already running, use that one. If it fails, show me the exact error.
3. **Tell me the truth before I choose:** this version works on this laptop only. There is no phone app and no phone sync, and it only works while Pulse is running.
4. **Ask me these, one at a time, and wait for each answer:**
   - What name should it greet me with? I may say none.
   - What do I want to track? The to-do list, water, workouts, goals and notes are always there. Prayers, reading, study and money can each be shown or hidden.
   - Do I have a Fitbit? If not, sleep, heart rate, steps and the Body page stay hidden, and I log my workouts myself.
   - Which day does my week start on: Saturday, Sunday or Monday?
   - Only if I chose prayers: my city, and which method my mosque uses (`mwl`, `egypt`, `isna` or `karachi`).
   - Only if I chose money: my currency.
5. **Apply my answers** with `choose.py`, using only what I said. For example: `python choose.py --name "Sam" --fitbit off --hide prayers study --week-start monday`. Run `python choose.py --help` for the rest. For a city, tell me the latitude and longitude you plan to use and let me confirm them first.
6. **If I have a Fitbit,** use `--fitbit on`, then send me to the Me page, "Fitbit" box. I need my own free Google key, and I make it and sign in myself. Never ask me to paste the key, a password or a code into this chat.
7. **Check it.** Open http://localhost:4870 and confirm my name is in the greeting and that what I hid is gone. If I chose prayers, ask me to compare today's times with my mosque. If you cannot open a browser, say so and tell me what to look at.

8. **Ask me** (Windows only) whether Pulse should stay on by itself. Say what it does first: it starts hidden when I sign in and comes back if it stops. Only if I say yes, run `Keep Pulse on.ps1` with `-DryRun`, show me the result, then run it as `README.md` describes.

Finish by telling me how to start and stop Pulse next time, that my data is in the `data` folder and is not encrypted, that copying that folder is my backup, and anything that did not work.
