# Build my own daily planner

**How to use:** open an empty folder in Antigravity, drop `design.png` into it, then paste everything below the line.

---

You are building my own personal daily planner, a web app I will open every day. `design.png` in this folder shows the look I want for the main screen; its name, tasks, times and numbers are invented examples. If you cannot open `design.png`, stop and tell me.

## Step 1. Interview me first

Before writing any code, ask me these questions one at a time, in plain words, and wait for each answer. Offer an example answer with each.

1. What should the app be called, and what name should it greet me with?
2. What does a normal day look like (school, university, work, gym, sport)?
3. Which of these do I want to track: sleep, water, workouts, reading, study, spending, prayers, habits, supplements, steps? Anything else?
4. Do I have a Fitbit or another tracker? If not, everything about health (sleep, steps, heart rate) stays switched off and hidden, and I log my workouts by hand.
5. What are my daily or weekly goals for the ones I chose?
6. Which colour do I want? (The picture is dark green.)
7. Laptop only, or my phone too? Tell me before I answer: in this simple version each device keeps its own separate data, and I move it with Export and Import, which replaces what is on the other device. If I want automatic sync, tell me it needs an online account and database, and plan that with me before building.

Then write a short plan listing the screens and what each one does, and wait for my OK.

## Step 2. Build it

**Rules**
- Plain HTML, CSS and JavaScript. No framework and no build step. On the laptop it must work by double-clicking `index.html`, so do not use JavaScript modules or anything else that needs a server. If I said I want my phone too, also make it installable (web manifest, home screen icons, and a service worker that runs only when the app is on https), then, after asking me, walk me click by click through putting it on a free https static host and adding it to my home screen. Warn me that this needs a free account and that the app's code may be public, and never put my data in those files.
- My data stays on my device (IndexedDB or localStorage). Ask the browser for persistent storage. Add "Export my data" and "Import my data" buttons; Import must check the file, show what it will replace and ask me before replacing anything. Show the date of my last export and remind me when it is more than 7 days old. Tell me to always open the app from the same address, because each address and browser keeps separate data.
- Only build the trackers I chose. The words and numbers in `design.png` are examples, so never copy them into the app. Steps, sleep and workouts are typed in by me; tell me this app cannot read them from a watch or phone, and do not show a recovery score. If I chose prayers, ask for my city and calculation method, calculate the times on the device, and have me compare today's times with a source I trust. An empty tracker shows 0 or "not logged yet".
- Add a switch in Settings called "Fitbit and health". It is **off** unless I said I have a tracker. Off hides sleep, steps, heart rate and any health page or number everywhere: Today, the menu, goals, habits, totals and history. It only hides: nothing is deleted, and turning it on brings it all back. Workouts stay visible either way, because I tick them by hand (for example Run, Football, Gym). Turning it on shows those cards for me to type into; it does not connect to a tracker.
- If something needs a paid service, an account or a key, ask me first.

**Today screen (the most important)**
- Date and a short greeting, with arrows and a date box to **open and edit any earlier day**. Everything ticked or added while looking at a past day saves to that day, never to today. Future days cannot be ticked.
- One clear list: "3 left", with tick boxes, times, and one box to add something by typing, for example "dentist tue 4pm".
- One compact section per tracker, each with its own controls: glasses and bottles of water, plus and minus for pages, five tiles for prayers, a row of workout buttons, and a small grid of numbers for sleep, steps and spending. Every control must really work.

**Other screens:** Week (calendar), Goals, Notes, Settings, plus one screen for any tracker that needs history. Keep the menu short.

**Look (match `design.png`)**
- One flat, very dark background (in the picture: deep green, #0c1411). No gradients, no glass, no blur, no glow.
- Flat cards one shade lighter (#131e1a), each with a thin border and corners of about 14 px. One bright accent colour (#4ade80) for the main button, ticks and progress; late things in a soft coral.
- One wide "now" panel at the top with the thing to do right now, its Done button and the minutes left. Under it the list on the left and the trackers on the right.
- Narrow side menu on the laptop with an icon over a word, the current page on a filled tile; bottom tab bar on the phone.
- Big, plain, bold numbers, a friendly rounded font (Outfit or similar), and text that stays easy to read.
- Colours come from CSS variables, so the accent colour is changed in one place.
- Buttons and ticks are at least 44 px high.
- Draw your own icons. Do not copy another app's name, logo or icons.

## Step 3. Check it before you say it is done

Open the app in your browser and test it yourself. For each check below, report what you did, what you saw, and pass or fail, with a screenshot. If you cannot open a browser, say so, mark the checks "not tested", and give me the steps to do them myself; never report a check as passed if you did not run it. Also export my data, clear the app in a test browser profile, import the file, and confirm everything came back. A phone-sized window is not a phone test: say "phone not tested" until I confirm it opens on my real phone and still works in airplane mode.
- Every button does what it says, and data is still there after a reload.
- Tick something on yesterday, then confirm today did not change.
- Dates I type ("tomorrow", "tue") always count from the real today, even while I am looking at a past day. Test this from a past day: the task must land on the right future date, unticked.
- At 390 px wide there is no sideways scrolling and the tab bar hides nothing.
- With "Fitbit and health" off, no word or number about sleep, steps or heart rate is left on any screen, and I can still log a workout. Turn it on, then off again: nothing I saved is lost.
- No errors in the console.

Show me screenshots of every screen at laptop and phone size, list what works, and say honestly what is not done.

Work in small steps: Today screen first, show me, then the rest.
