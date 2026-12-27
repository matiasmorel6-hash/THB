# Athlete Week

Classes, training, coach plans and homework in one app that installs and works offline.

Data stays on the device. It is never sent here.

- App: https://matiasmorel6-hash.github.io/THB/
- Coach mode: https://matiasmorel6-hash.github.io/THB/#coach-mode

The coach builds a week, then sends a link. The plan is inside the link itself (`#plan=...`), so there is no server.

## Install
- iPhone: Safari, Share, Add to Home Screen
- Android and computer: Chrome or Edge, Install app

## Edit
No build step. After a change, bump `VERSION` in `sw.js` so installed devices receive it.

- `app.js`: schedule, step-by-step workouts, coach plans, weight, log, homework, backups
- `blocks.js`: workout content (running, erg, strength, CrossFit)
- `exos.js`: exercise list and benchmark WODs
- `import.js`: CSV, FIT, ZIP, TCX, GPX and ICS files
- `sw.js`: offline support
