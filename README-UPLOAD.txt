NAVI v216 — PWA upload bundle
=============================

WHAT THIS IS
A complete, installable Progressive Web App: the whole app is index.html,
plus the service worker, manifest, icons, coach art and three public pages.
No build step, no server, no dependencies.

HOW TO DEPLOY (about 2 minutes)
1. Go to github.com/brianjlujan/BL_FitnessApp
2. "Add file" -> "Upload files"
3. Drag EVERYTHING in this folder in (including the art and shots folders).
   It replaces the old files.
4. Commit. GitHub Pages republishes in about a minute.
Phones pick up the new version the next time the app is opened online
(the service worker version is bumped every release).

FILES
  index.html            the app (HTML + CSS + JS in one file)
  sw.js                 service worker: offline support, precaches all art
  manifest.json         install name, colours, icons
  icon-*.png            app icons (navi-icon.png is the home-screen copy)
  art/navi-logo.png     the N mark in the header (turns black in light mode)
  art/portraits/        10 dialogue portraits   <persona>-<m|f>.png
  art/sprites/          40 coach views          <persona>-<m|f>-<view>.png
  art/shake/            10 protein-shake strips <persona>-<m|f>.png  (8 frames each, Workout complete)
  art/cook/             10 cooking strips       <persona>-<m|f>.png  (10 frames each, Fuel recommendations)
  welcome.html          public landing page (uses the shots/ screenshots)
  privacy.html, terms.html

PUBLIC PAGES
- App:      https://brianjlujan.github.io/BL_FitnessApp/
- Landing:  https://brianjlujan.github.io/BL_FitnessApp/welcome.html
- Privacy:  https://brianjlujan.github.io/BL_FitnessApp/privacy.html
- Terms:    https://brianjlujan.github.io/BL_FitnessApp/terms.html

STILL TO FILL IN BY HAND (search for the text in quotes)
- privacy.html + terms.html: "[your contact email]"
- welcome.html: the Community link ("#" -> your invite link)

GOOD TO KNOW
- All user data stays in the browser's storage on the phone. Updating the
  app never touches it. "Back up my data" in Profile -> Data makes a file.
- Outdoor runs ask for location permission the first time (real GPS).
- The AI coach is optional: it only talks to Anthropic when a key is linked.
