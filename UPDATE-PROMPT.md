# Update my Pulse safely

**How to use:** open the folder you already run Pulse from in Google Antigravity (the one with `server.py` and your `data` folder), then paste everything below the line.

---

This folder is Pulse, a daily planner that runs on my own laptop, and it holds my real data. Update the code to the newest version from https://github.com/ysf-ismail/pulse-planner without losing anything.

**Rules for the whole job**

- Never delete, move, edit or overwrite anything in the `data` folder, or in the `.pulse-planner` folder in my home folder. Never open or print what is inside them; counting files and comparing them by size or checksum is fine.
- Never run `git reset --hard`, `git clean`, `git checkout -f` or anything else that throws files away. Do not delete any file in this folder.
- Do not upload, push or publish anything. Do not change any code yourself.
- If a step fails or something is not as described, stop, show me exactly what you saw, and ask me.

**Steps**

1. **Look first.** Confirm this folder has `server.py`. Tell me whether it has a `data` folder, how many files are in it, and whether it is a Git copy (`git rev-parse --is-inside-work-tree`). If there is no `data` folder and I have used Pulse before, stop: this may be the wrong folder.
2. **Stop Pulse.** Windows: `Stop Pulse.cmd`. Mac: `bash "Stop Pulse.command"`. Check that http://localhost:4870 no longer answers.
3. **Back up.** Copy this whole folder, `data` included, to a new folder next to it named `pulse-backup-` plus today's date and time. Compare the two: same number of files, and the same checksums for everything in `data`. Do not go on until they match. Do not copy the `.pulse-planner` folder; the update does not touch it.
4. **Get the new code, code only.**
   - A Git copy: note the version I have (`git log -1 --oneline`) and run `git status --short`. If any line starts with something other than `??`, a code file was changed here: show me the list and stop. Lines starting with `??` are extra files, such as `.git-old` or a file left from an older version (`web/first.js`), and are fine. Run `git log --oneline "@{u}..HEAD"`; if it lists anything, I have changes of my own: show me and stop. Check that `git remote get-url origin` is the address above. Then `git fetch`, then `git merge-base HEAD "@{u}"`.
     - It prints an ID: `git pull --ff-only`.
     - It prints nothing: the published history was started again, so Git cannot pull it. This is expected. Do not merge, reset or force anything. Rename the hidden `.git` folder here to `.git-old` (nothing is deleted), then do "Not a Git copy" below with `git clone`, and copy the new `.git` folder over too, so that the next update can pull as usual.
   - Not a Git copy: download the newest version into a new, empty temporary folder (`git clone https://github.com/ysf-ismail/pulse-planner`, or the ZIP from that page). Copy its files over the ones here. Do not copy a `data` folder from it, and delete nothing here.
5. **Test.** Run `python -B -m unittest` (on a Mac `python3`). If Node.js is installed, also run `node test_parse.js`. The tests use temporary folders. Then compare the checksums of `data` with the backup again: they must still match.
6. **Start and check.** Start Pulse the usual way (`Start Pulse.cmd`, or `bash "Start Pulse.command"`) and open http://localhost:4870. It should be flat dark green. Ask me to confirm that my tasks, goals, notes and money are there. Changes I see that are expected: one green look instead of a choice of colours, and the day now starts at 6 in the morning.
7. **If something is wrong,** stop Pulse, copy the old code files back from the backup folder (not `data`, which did not change), start it, and tell me what happened.
8. **Show me the result:** which version I had and which I have now (`git log -1 --oneline` when it is a Git copy), how many tests passed and failed, whether `data` is unchanged, and where the backup is. Keep the backup; I delete it myself when I am sure.

**Only after that, ask me** whether I want Pulse to stay on by itself (Windows only). Explain that it starts hidden when I sign in and comes back if it stops. Only if I say yes, run `Keep Pulse on.ps1` with `-DryRun` first, show me what it says, and then run it as `README.md` describes.
