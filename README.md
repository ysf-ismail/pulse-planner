# Pulse

A private daily planner that runs on your own laptop. One page for your day: a to-do list, water, workouts, reading, prayers, study and exams, spending, goals, habits and notes. One look: flat dark green.

![Pulse, the Today page, with made-up data](design.png)

There is no account and nothing to install except Python. If you have a Fitbit, you can also turn on sleep, heart rate and steps. That part is **off** until you turn it on.

## Start it

You need Python 3.9 or newer from [python.org](https://www.python.org/downloads/). On Windows, tick "Add python.exe to PATH" while installing.

| | Start | Stop |
|---|---|---|
| Windows | double-click `Start Pulse.cmd` | double-click `Stop Pulse.cmd` |
| Mac | `bash "Start Pulse.command"` in Terminal | `bash "Stop Pulse.command"` |
| Any computer | `python server.py` (or `python3 server.py`) | Ctrl + C |

Then open <http://localhost:4870>. Look around first with made-up data, where nothing is saved: `python server.py --demo`, then <http://localhost:4871>.

Using Google Antigravity? Paste the text in [SETUP-PROMPT.md](SETUP-PROMPT.md) and it sets Pulse up with you. To build your own planner from nothing instead, use [BUILD-YOUR-OWN-PROMPT.md](BUILD-YOUR-OWN-PROMPT.md) with `design.png`.

## Already have Pulse? Update it

Paste the text in [UPDATE-PROMPT.md](UPDATE-PROMPT.md) into Antigravity, with your Pulse folder open. It makes a backup, changes the code only and runs the tests. Your `data` folder and the `.pulse-planner` folder in your home folder stay as they are, and your old plan opens in the new version.

By hand: stop Pulse, copy the whole folder somewhere safe, then run `git pull --ff-only` in it (or copy the new files over the old ones), and start it again. If Git refuses to pull, the published history may have been started again: get a fresh copy and copy its files over the old ones. Never delete the `data` folder.

The colour choice of older versions is gone: there is one green look now.

## Make it yours

Everything is on the **Me** page:

- **What to show:** switches for Fitbit and health, prayers, reading, study and money. A switch only hides; it deletes nothing.
- **Name:** used in the greeting on Today. Leave it empty for no greeting.
- **Week starts on:** Saturday, Sunday or Monday.
- **City for prayer times:** type the city, its latitude and longitude, and the method your mosque uses. No times show until you do. They are worked out on your laptop, so compare them with your mosque. Very far north or south, Fajr and Isha are estimates.

Study starts empty: open Study and press "Add a subject". The currency is under Money, "Edit budget". The same choices can be made from the command line: `python choose.py --help`.

## Your day starts at 6 in the morning

Until 6 am it is still the day before: what you tick at 1 in the night goes to yesterday evening. Prayers follow the calendar, and the prayer card turns to the new date as soon as its Fajr comes in. Where Isha comes after midnight (far north in summer) it still belongs to the evening before, and it gets the on-time pop-up only.

## Keep it on (Windows, your choice)

If you do nothing, Pulse runs only after you start it. If you want it to start hidden when you sign in, and to come back if it stops, open PowerShell in this folder and run:

```
powershell -ExecutionPolicy RemoteSigned -File "Keep Pulse on.ps1" -DryRun
powershell -ExecutionPolicy RemoteSigned -File "Keep Pulse on.ps1"
```

The first line only says what would be done. The second makes one shortcut in your Startup folder and one scheduled task, "Pulse planner keep on". No admin rights. `Stop Pulse.cmd` still stops it, until you press `Start Pulse.cmd` or sign in again. To turn it off for good, run the second line with `-Undo` at the end. Run it again if you move the folder.

If you downloaded a ZIP and Windows refuses to run the file, right-click it, open Properties and tick Unblock.

On a Mac there is no "keep it on": start Pulse yourself after you sign in or if it stops. A Mac also has no live heart rate over Bluetooth.

## A bar or another program on your laptop

A small program on the same laptop, such as a desktop bar, can show your day at `http://localhost:4870/api/bar`, and tick or change it. It gives the tasks, the study plan, the prayer ticks, your latitude and longitude and how prayer times are worked out, and nothing about your body, notes or money.

- **Read:** `GET /api/bar`. The answer has `today`, `day_start`, `rev` and `plan`. Add `?since=<rev>&wait=<seconds>` (up to 25) and the answer is held until something changes.
- **Write:** `POST /api/bar` with the header `X-Smooth: 1` and `{"changes": [...]}`, 1 to 10 changes, all saved or none.
  - Ticks, each with `"on": true` or `false`: `{"kind":"task","id":...,"date":...}`, `{"kind":"block","id":...}`, `{"kind":"lecture","subject":...,"part":"L1"}`, `{"kind":"prayer","id":"asr","date":...}`
  - `task_add` (`title`, `date`, `time`), `task_edit` and `task_delete` (`id`)
  - `block_add` (`subject`, `title`, `date`, `start`, `end`, `details`, `lectures`, `tutorials`), `block_edit` and `block_delete` (`id`). Exams cannot be changed.
  - `{"kind":"undo"}`, on its own, takes back the last change of the bar (up to 10).

Before a delete, a copy of the plan is kept in `data/backups`. Web pages cannot use this link, but any program running on your laptop can. Pulse listens on this laptop only. If calls to `localhost` take two seconds, use `127.0.0.1` instead.

`http://localhost:4870/#today`, `/#task=<id>` and `/#block=<id>` open the page straight there.

## No Fitbit? Nothing to do

"Fitbit and health" starts off, so there is no sleep, heart rate, steps or Body page. You still log workouts yourself on Today: tap Run, Football or Gym.

## With a Fitbit

1. On the Me page turn on **Fitbit and health**.
2. Follow the steps in the Fitbit box. You make **your own** free Google key (an OAuth client) for the Google Health API. This project does not come with one.
3. Choose the key file you downloaded, then sign in with Google.

The key and your sign-in are kept in a folder called `.pulse-planner` in your home folder, not in this one. Never share them or put them online.

Live heart rate over Bluetooth works on Windows only. Run `reader\build.cmd` once first.

These numbers are for your own interest. They are not medical advice.

## Good to know

- **Laptop only.** There is no phone app and no sync. Only this laptop can open it, and only while Pulse is running.
- **Your data** is in the `data` folder, as plain files that are not encrypted. To back up or move to another laptop, stop Pulse and copy that folder. `.gitignore` keeps it out of Git.
- **What goes online:** nothing, unless you connect a Fitbit (then Pulse talks to Google) or use the microphone on the Money page (your browser may send the sound to its own speech service).
- **Reminders** are pop-ups on the laptop, only while Pulse is running.

## Check that it works

```
python -m unittest
node test_parse.js
```

The second line needs Node.js and is optional. The tests use temporary folders and leave your data alone.

## Licence

The code has **no licence** yet, so nothing here gives you the right to change it or pass it on. Ask the person who shared it with you.

## Font

Outfit, under the SIL Open Font License: see `web/Outfit-OFL.txt`. That licence covers the font only.
