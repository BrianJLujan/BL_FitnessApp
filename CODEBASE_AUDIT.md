# NAVI — Codebase Audit (v193 → v194)

Audit date: 14 December 2026 · Baseline: v193 (`navi-backup-v193.html`) · Result: v194

This file records what the end-to-end audit found, what was changed, what was verified, and what is still open. It also records the independent second-pass review of the audit's own diff (section 13). Future sessions should read it before changing the app.

## 1. Executive summary

NAVI is a single-file progressive web app: `index.html` holds all HTML, CSS and JavaScript (about 6,400 lines), with a service worker, a manifest, icons, 51 art images and three static pages beside it. There is no backend, no database, no build step and no third-party dependency. All user data lives in the browser's `localStorage` on the user's phone. The only network call the app can make is to the Anthropic API, and only when the user links their own key.

The code was in better shape than its size suggests. It was already lint-clean apart from seven unused variables, had no duplicate DOM ids, no leaking timers, and rendered every tab in under 2 ms. The serious problems were not style problems. They were places where the prototype still **invented data and presented it as real**, plus two security gaps and several ways to lose a user's data silently. Those are fixed. The remaining risk is concentrated in things that cannot be tested from a desktop browser (real GPS hardware, iOS install behaviour) and in a handful of product decisions that need the owner's approval (section 11).

## 2. Major issues discovered

**Fabricated data (P0).** Five code paths produced numbers or analysis that were not real:

- A meal photo uploaded without an API key was logged as a "grilled chicken bowl — 730 kcal, 48 g protein", labelled "AI vision", and added to the day's totals, whatever the photo showed.
- A physique photo got a canned "analysis" (chest developing well, lats need width) regardless of the image, after a fake 1.4 s "thinking" delay.
- Outdoor runs and rides labelled "LIVE · GPS" never read the phone's location. Distance was generated from a fixed base pace with a sine wobble, and that invented distance fed lifetime kilometres, the cardio charts, split times and race-goal achievements.
- Once a watch had ever been synced, every finished set and cardio session was stamped with a random heart rate (136–176 bpm), which drew the Max HR charts.
- Calories per set carried random jitter.

**Data loss (P0).** A save that failed to parse was discarded without a word and then overwritten by the next autosave. Restoring a backup overwrote the current save with no way back. A profile photo was stored at full resolution as base64, so one large photo could fill storage and make every later save fail. The CSV/PDF export stamped the live session "Jul 8, 2026", appended ", 2026" to every history date, exported a recorded session twice, and silently dropped both sessions of any two-a-day.

**Security (P1).** Replies from the language model were inserted into the page as raw HTML. With a content-security policy that has to allow inline script (single-file app), a reply containing markup could execute. Backup files were trusted completely on import, so a crafted backup could inject markup through any text field. API calls had no timeout, so a dead connection left the "typing" indicator spinning forever.

**Offline gap (P1).** The service worker precached the app shell but none of the art. A freshly installed app taken offline showed broken images for any coach it had not already displayed.

## 3. Improvements implemented

**No more invented data.** A meal photo without a linked key logs nothing; the coach says it cannot read photos without the live coach and asks for a description instead. A physique photo gets a real vision reply when a key is linked and an honest "I can't" when not. Outdoor distance now comes from `navigator.geolocation.watchPosition`: fixes worse than 35 m accuracy are ignored, movement under 5 m is treated as standing-still jitter, impossible speeds (over 12 m/s on foot, 25 m/s on a bike) are rejected as GPS jumps, and movement while paused does not count. If permission is refused the session is honestly "timing only" and the finish screen offers manual distance entry as before. Heart rate is never generated; it is zero unless real data exists. Per-set calorie estimates are fixed values, not random.

**Saves are protected.** An unreadable save is copied to `navi-solo-v1-corrupt` instead of being thrown away, the previous day's save is loaded in its place from a new rollback slot (`navi-solo-v1-prev`), and the user is told. The rollback slot is refreshed once per launch (the last save from an earlier day) and whenever a backup is restored (the save that was replaced). "Erase all my data" clears the rollback copies too. The profile photo is downscaled to a 256 px JPEG (a 3.7 MB photo becomes about 29 KB). Export now uses real dates, exports each session once, and includes two-a-days.

**Untrusted input is treated as untrusted.** Model output passes through `llmSafe()` (escape everything, then re-allow only bold and italic). Imported backups pass through `sanitizeImported()` (no `<`, no attribute-breaking quotes, no prototype keys, avatar must be a well-formed image data URL). Saved custom workouts are validated on load (`normalizeCustomWorkouts`). All three API call sites now go through one `llmCall()` with a 25-second abort. The content-security policy gained `object-src 'none'`, `base-uri 'self'` and `form-action 'none'`.

**Offline.** The service worker precaches the logo, all 10 portraits and all 40 sprites, best-effort, so one failed image cannot block installation.

**Owner-requested changes made during the audit.** Per-exercise form checks for all 84 library lifts (previously 16 muscle-group sets shared across exercises, so "Assisted Pull-up" and "Incline Dumbbell Press" showed generic or barbell cues). Bro split and full-body days rebuilt to the same standard as the PPL: 18 working sets, rep ranges, compounds first, timed cardio. Custom workouts start from an empty list, are saved under the user's own name, can be reloaded from the picker, the Change-workout popup, the backfill picker or by typing the name in chat, and can be edited or deleted. A "share how that felt" box on the post-exercise report: answered by the live model (with the logged sets as context) when a key is linked, and by a rule-based reply built on the app's own progression rules otherwise. Toasts wrap instead of truncating and stay up longer when they are longer. Three-option menus render as three equal bubbles. Light mode: black logo mark and a contrast pass (52 low-contrast text items reduced to 0). Medals removed; the section is "Personal Records". Max HR removed as a progress metric; "Miles" is "Distance". Begin-workout countdown is 5 seconds. Bro days are "Chest & Triceps" and "Back & Biceps".

## 4. Files modified

`index.html` (the app), `sw.js` (art precache, version `navi-v194`), `privacy.html` (location, photos, rollback copy, "Profile" naming), `terms.html` and `welcome.html` (naming, medals mention), `README-UPLOAD.txt` and the two `art/*/README.txt` files (rewritten; they described features that no longer exist). New: `CODEBASE_AUDIT.md`. Art, manifest and icons are unchanged.

## 5. Dead code, assets and dependencies removed

The medal engine and its 46-entry achievements table (about 8.5 KB). The vector-sprite palette machinery that outlived the sprites: `THEME_DEFAULTS`, `DEFAULT_SPR`, `SPR_PERSONAL`, `sprKeep`, `athShirt`, `ATH_DEFS`, `sprTheme`, `contrastText`, about 30 palette keys in `state.spr` (only `sex` still means anything) and five hair/skin save migrations. Two no-op stubs and their 14 call sites (`renderSprite`, `setChips`). Seven unused variables. Three unused icons. Sprite-era CSS (`sciScan`, `smokeRise`, `cigGlow` keyframes and their classes, `rect.sh`, `.spr-slide`, `.badge .b-s`). The duplicated fetch blocks and the duplicated image-downscale code were consolidated.

Three CSS classes the static analysis flagged as dead (`.r1`, `.r2`, `.r3`) were checked and **kept**: they are built at run time (`' r' + rated.rate`) for the training calendar.

There are no package dependencies to remove. `icon-1024.png` is not referenced by anything but was left in place in case it is used for store listings.

## 6. Performance

Measured in headless Chromium against a local server; sub-2 ms figures are within run-to-run noise.

| Measure | v193 | v194 |
|---|---|---|
| Page requests on first load | 12 | 5 |
| DOMContentLoaded | 200 ms | 177 ms |
| Render time per tab | 0.7–1.9 ms | 0.6–1.9 ms |
| Save payload after one session | 27.1 KB | 22.4 KB |
| `index.html` (raw / gzip) | 434 KB / 130 KB | 467 KB / 141 KB |
| Lint warnings | 7 | 0 |

The request count fell because the four-view Profile strip and the Train empty-state image are now lazy-loaded; they used to load at startup while their tabs were hidden. `index.html` **grew** by about 33 KB: roughly 13 KB of dead code came out, but the 84-exercise cue table (about 21 KB), real GPS, custom workouts and the feedback box went in. No rendering bottleneck was found, so no memoisation or caching was added. Trade-off to know about: the service worker now downloads all art (about 2.5 MB) once, in the background, on first install. A lossless re-encode of the art would save only 1.9 %, so the art was not touched.

## 7. Security vulnerabilities addressed

Model-output HTML injection; backup-import injection (including a crafted avatar and attribute breakout); missing API timeout; storage exhaustion through the avatar; missing CSP directives. The API key is unchanged in design: memory-only by default, stored unencrypted on the device only if the user opts in, never written to saves or backups.

Inherent to the architecture and not fixable without a server: the key is used directly from the browser, and the policy must allow inline script.

## 8. Architectural improvements

One network function (`llmCall`), one sanitiser for model text, one for imports, one image downscaler, one validator for saved workouts. Coloured text now uses semantic tokens (`--good-ink`, `--warn-ink`, `--bad-ink`, `--burn-ink`) so a theme can restyle text without touching fills. Art manifests were already static. The single-file structure was deliberately kept: it is what makes the upload-to-GitHub deployment work, and splitting it would require a build step (section 11).

## 9. Test, lint and build results

There is no build or type-check step. Lint: ESLint on the extracted script, 0 errors and 0 warnings (7 warnings at baseline). Syntax: `node --check` passes for the app script and the service worker. Static analysis (`audit/analyze.py`): no dead functions, icons or keyframes.

Regression battery (`./run-tests.sh`, Playwright against the real page): **255 checks, 0 failures** across 15 suites. Baseline was 132 checks passing, with one suite (`qa179`) crashing on a stale reference after its first check. New suites: `qa194a` (35: fabricated-data removal, GPS with mocked location, save recovery, hostile backup, model-output escaping, 25 s timeout), `qa194b` (42: form checks, programmes, toasts, metrics, medals, custom workouts, symmetry, light mode, old-save migration), `qa194c` (18: feedback box, full wipe, offline art), `qa194d` (13: export integrity, classifier, name matching, validation, cycling GPS).

Checks in seven existing suites were rewritten because they asserted behaviour that was intentionally removed (vector fallbacks, Max HR toggle, medal tab, group-level cue text, removed internals). None was deleted to make the battery pass, and each rewritten check asserts the replacement behaviour.

## 10. Remaining technical debt

- `index.html` is one 6,400-line file. It works, but navigation and review are slow.
- Version-history comments (`/* v57: … */`) are dense. They were left because they record why code exists.
- `mealCount`, `proteinStreak` and `cardioTypes` are still updated but only the removed medals read them.
- The session summary still shows an "Avg ♥ bpm" tile that will read "—" unless real heart-rate data arrives.
- `state.medals` is the personal-records list; the name is historical.
- `chartScale` and `valFmt` keep dead `bpm`/`kcal` branches.
- Cardio calories are a flat 9.6 kcal/min regardless of body weight or intensity.
- `user-scalable=no` blocks pinch zoom on Android (iOS ignores it). Removing it would bring back zoom-on-focus on small inputs.
- Several controls are under the 44 px touch-target guideline (stats pill, memory delete, water unit, swap).
- Imported strings have `"` encoded, so a legitimate quote in an imported free-text field shows as `&quot;` in the few places that render with `textContent`.

## 11. Needs manual testing or owner approval

**Test on the iPhone (could not be verified here):**

1. Outdoor run with real GPS: permission prompt, distance against a known route, behaviour when the screen locks. GPS was verified only with mocked locations.
2. Install or update from the home screen: new version picked up, art available in airplane mode.
3. Light mode on the real display.
4. The feedback box and photo feedback with a real API key (verified here only against a mocked API).

**Decisions for the owner:**

1. "Sign in / Sign out" on the Profile tab is a toggle that changes nothing. It should either become real or be removed.
2. `privacy.html` and `terms.html` still contain `[your contact email]`; `welcome.html` still has a `#` Community link.
3. The home-screen icons still show the old mark, not the new N.
4. Real per-set heart rate would need a native watch integration. Until then the heart-rate tiles could be removed.
5. Splitting the file into modules needs a build step and a change to how the app is deployed.
6. The form checks and the two rebuilt programmes are coaching content. They follow standard technique guidance, but the owner should read them once.

## 12. Recommended next steps

Fill in the contact email, then run the four iPhone checks in section 11. After that, in order of value: replace the home-screen icons with the new mark; decide on the Sign-in control; add a small "Restore previous save" control in Profile → Data so the rollback slot is usable without a damaged save; consider a body-weight-aware calorie estimate.

## 13. Independent second-pass review

After the audit, the whole diff against v193 (about 500 lines removed, 740 added) was re-read line by line as if written by someone else, and every item below was checked against running code.

**Defects found in the audit's own changes, and fixed:**

- The GPS glitch filter capped speed at 12 m/s for every activity. That is right for running but would have discarded fast stretches of an outdoor ride. The cap is now 25 m/s for cycling.
- Typing a saved workout's name anywhere in a short message loaded it. With a workout called "Legs", "my legs hurt" would have loaded a workout instead of reaching the coach. Matching now needs the bare name or an explicit verb (do, load, start, run …).
- The feedback classifier matched substrings and ignored negation: "no pain at all, felt great" was treated as an injury report, and "didn't feel good" as a good day. It now uses word boundaries and handles negation.
- A malformed saved workout in a save or backup could throw inside the restore routine and leave the app half-loaded. Saved workouts are now validated first, and `applyPreset` ignores unknown keys.
- The rollback copy introduced by the audit survived "Erase all my data", which contradicted the privacy policy. The wipe now removes it and the policy describes it.
- Workout names lost their "&" ("Chest & Back" became "Chest Back"). Names now keep it.
- Import sanitising covered values but not object keys.
- The light-mode button override would have turned the red "End set" button blue. Caught before release.

**Pre-existing defects the first pass missed, and fixed:** the export bugs described in section 2, and a "Back up my data" button whose icon was never defined.

**Checked and found sound:** removing the medal engine leaves no dangling reference (lint `no-undef` is clean and all eight call sites are gone); old saves with palette keys, achievements and a Max-HR chart selection migrate cleanly and keep the user's coach; the `:has()` rule for three-option menus degrades to the old layout on browsers that lack it; the whitespace tidy-up only touches whitespace adjacent to block elements.

**Judged over-engineered or not worth it, and left out:** lossless art re-encoding (1.9 %), memoising renders (no bottleneck), splitting the file.

**Could not be independently verified:** anything requiring a physical phone, a real GPS receiver, a real Anthropic key, or the GitHub Pages deployment itself.

**Assessment.** The changes are safe to merge. Data-integrity and security posture are materially better than v193, the battery is green, and backward compatibility with existing saves is tested. Residual risk is in real-device GPS behaviour and in the coaching content, both listed for owner review in section 11.

## 14. Changes since the audit

**v195 — the Coach tab never dead-ends.** A notice posted from outside a conversation (changing coach or goal on Profile, tapping an "About" explainer) used to push the prompt the user was on into chat history and leave only "Go back". `offerNext()` now runs after those notices: if the user has no way forward (no message box, no live option on screen), the prompt they were on is moved beneath the notice, still usable and holding anything they had typed; if there was none, the daily menu is shown. The "About" buttons had this problem before the audit; it was missed there. Covered by `qa195` (17 checks). Battery after this change: 272 checks, 0 failures.

**v196 — dropdown arrows, and custom workouts always go into the workout.** Every `select` now draws its own chevron 14 px in from the right edge (one global rule; the native arrow sat against the edge), with a dark chevron in light mode. Saving a custom workout, picking a saved one, or typing its name now always loads it and goes to the Train tab. If an unfinished session has logged sets, `wrapUpLoggedSession()` records it first exactly as "End session" does (history, charts, records) without the summary pop-up, and the coach says where those sets went. This replaces two older behaviours: a refusal to load ("today's session is untouched") and a "tap again — logged sets will be discarded" confirmation that lost the sets from history and charts. Two cases still stay put: editing the workout you are in the middle of, and a running cardio timer. The saved-workout picker rows were also widened to span the bubble. Covered by `qa196` (18 checks). Battery: 290 checks, 0 failures.

**v197 — the post-exercise report is stats only.** The "share how that felt" chat added in v194 was removed at the owner's request, with its prompt, classifier and built-in replies (`FEEL_SYS`, `feelContext`, `feelKind`, `feelReply`); references to it in sections 3 and 13 above are historical. The report now shows only changes that carry information: load change when the weight moved, rep change when it did not (the old report showed 50×10 → 50×12 as "0.0%"), and volume change when the previous session's sets are on file (`prevExerciseVolume`). The feedback checks in `qa194c`/`qa194d` were retired with the feature; `qa197` (18 checks) covers the replacement. The privacy page no longer mentions exercise notes.

**v198 — Progress tab: Goal progress and Anatomical Diagnostic.** `state.goals` holds up to eight user-set goals (body weight, a lift's weight, reps in one set, distance in one session, number of workouts) in canonical units (lb, reps, km, count); progress is computed from the user's own logs by `goalNow()`, never stored. Goals from saves and backups pass through `normalizeGoals()`. The diagnostic reads recorded history plus the live session through `trainingLog()`: `diagVolume()` gives working sets per muscle group as a weekly figure over the chosen period (green under 10, yellow 10–20, red over 20, the owner's colour key), and `diagRecovery()` gives an explicitly labelled estimate of time until each muscle is ready (48 h after up to 6 sets, +4 h per extra set, capped at 72 h; green within 12 h, yellow 12–36 h, red over 36 h). Weekly averages divide by the time the user has actually been logging, never less than one week. Only an exercise's main muscle is counted. The body figure is an original SVG drawn in code (`BODY_SHAPES`), one shape per muscle per side. History labels carry no year, so `histDate()` reads a year-less label that would fall in the future as last year. Covered by `qa198` (49 checks). Battery: 343 checks, 0 failures.

**v199 — goals and diagnostic refinements.** New goal kind `time` ("Timed session"): a set distance (1 mile, 5K, 10K, half marathon, marathon) for any distance-capable cardio activity in a target time. `timedRuns()` counts logged sessions that cover the distance (1 % allowance, so a 5K typed as 3.1 mi counts) and times them at the session's average pace; the first qualifying session is the baseline when the goal was set before any existed. Abs / core exercises can only be reps goals (`repsOnly`); a weight goal on one is dropped on load. Diagnostic volume now shows totals for the period, and low / medium / high scale with it: 10 and 20 sets for each week in the period, capped at how long the user has been logging (never under one week). The recovery view is fixed to the last 7 days. Train-tab group headings sit 9 px above their card (was 2 px). Covered by `qa199` (31 checks).

**v200 — coach and shake on "Workout complete"; new sprite sheets.** All 40 coach views were re-sliced from ten sheets the owner supplied (`slice_v200.py`: crop and uniform downscale only; sources kept in `art-src-v200/`). The summary header shows the coach's front sprite with a drawn shaker bottle that shakes at the hand and then tips at the mouth (`shakeHTML`, `SHAKE_POS`, keyframes `shkBottle` / `shkBody`). The sprite art has standing poses only, so the coach's arm does not move; true shake and drink poses would need extra frames from the artist. Ratings read Poor / Solid / Max Resolve (a 1-star rating saved earlier as "Easy" now reads "Poor"). The summary's Done button, which had fallen back to the browser default style, is a primary button again. Covered by `qa200` (15 checks). Battery: 390 checks, 0 failures.

**v201 — thresholds follow the period exactly; wider body figure.** At the owner's direction the cap introduced in v199 (targets limited to how long the user has been logging) was removed: each period has a fixed number of weeks of targets (7 days 1, 14 days 2, 1 month 4, 3 months 12, 6 months 24), so the cut-offs are 10/20, 20/40, 40/80, 120/240 and 240/480. YTD and All use the days they span. `BODY_SHAPES` was redrawn broader and shorter (width-to-height 0.46, was 0.36).

**v202 — recovery period label.** In the Projected recovery view the single period reads "Next 7 days" (the estimate looks ahead; it is still built from the last 7 days of logged sets). Muscles with no sets in that window read "No recent sets — ready".

**v203 — time-only activities.** Boxing, pilates and yoga never show or ask for distance (`NO_DISTANCE`, `tracksDistance`): no Time / Distance toggle on their chart, no distance prompt when a session ends, no distance field when logging a past one. The five race datasets (Mile, 5K, 10K, Half Marathon, Marathon) were already time-only; `qa203` now pins that.

**v204 — Progress tab consolidation.** The Anatomical Diagnostic moved into Snapshot, under the tiles, and lost its own period dropdown: the Snapshot period (`state.progressFilter`, now defaulting to "7 days") drives the tiles and the volume view through `PROG2DIAG` / `diagKey()`. A save from v198–v203 carries its `diagRange` over once. The recovery view is captioned "Next 7 days". The Personal Records section was removed; each Workout progress chart ends with a "PR:" line (`prLineHTML`, `liftBest`): weight × reps for loaded lifts, reps alone for core work, longest session and furthest distance for cardio, fastest time for the race distances. Tapping a lift's PR opens the existing history popup, which now builds a rep history (`repHistory`) for lifts that carry no weight. Progress sections are now Snapshot, Goal progress, Workout progress, Sleep & recovery, Community. Covered by `qa203` (10 checks) and `qa204` (17 checks). Battery: 420 checks, 0 failures.

**v205 — drawn protein-shake animation.** The owner supplied eight animation frames per coach (ten sheets; sources kept in `art-src-v205/`). `slice_v205.py` cuts them into one 1152×184 strip per coach in `art/shake/`, registered on the feet so the body does not jitter, with the black backdrop made transparent (the black connected to the sheet's edge, plus enclosed pure-black pockets below the head such as the gap between the legs; no pixel of the figure is recoloured). "Workout complete" steps through the strip as a CSS sprite sheet (`shkRow` for the eight sheets that start empty-handed, `shkGrid` for the two that start with the bottle in hand), flat on the card with no box. This replaces the v200 stand-in (a drawn bottle moving over a standing sprite), whose code was removed. The service worker precaches the ten strips (about 1.5 MB). Battery: 422 checks, 0 failures.

**v206 — cup in hand from the first frame.** At the owner's request the empty-handed opening frame was dropped from the eight single-row shake strips (they now hold 7 frames, 1008×184; the Encouraging pair keep 8). The frame is still read by `slice_v205.py` to set the scale but is not written. `shkRow` was regenerated for 7 frames.

**v207 — cooking animation in Fuel recommendations; animation strips fetched per coach.** The owner supplied ten cooking frames per coach (sources in `art-src-v207/`). `slice_v207.py` cuts each sheet into a 1600×164 strip in `art/cook/` under the same rules as the shake strips (crop, uniform scale, transparent backdrop, no recolouring). `cookHTML()` puts it at the top of the Recommendations bubble, above the protein line; keyframes `cookLoop` step rest → shake ×2 → flame → toss → catch → settle. Because the two animation sets total about 4 MB for all ten coaches, they are no longer precached at install: `warmCoachArt()` requests the current coach's two strips on launch and on every coach change, and the service worker's cache-first handler keeps them for offline use. A coach never selected while online has no strip offline; the space simply stays empty. Install precache is back to the logo, 10 portraits and 40 sprite views. Covered by `qa207` (10 checks). Battery: 432 checks, 0 failures.

**v208 — faster cooking loop; longer shake animation.** The cooking loop steps every 0.12 s (was 0.17 s), about 2.9 s a loop. At the owner's request the opening standing frame is back in the eight single-row shake strips, now holding the bottle: `slice_v205.py` lifts the bottle-and-hand patch from the following frame (same pose, bottle held low) and lays it over the empty-handed frame, so every strip is 8 frames (1152×184) and `shkRow` runs 5.44 s again. The patched frame is, by construction, close to the frame after it. Battery: 433 checks, 0 failures.

**v209 — Recommendations card restyled; option buttons given room.** The Fuel → Recommendations card dropped its own green gradient for the standard card surface, with one 12 px rhythm between the animation, sentence, filters, recipe, controls and footnote. The recipe card spans the full width with its position ("2 of 7") in the corner; the controls are one row, a 44 px ‹ and › either side of a Shuffle button that reads on one line. Separately, `.opt-btn` (every chat option button) no longer has a fixed 56 px height: it has `min-height:64px`, 13 px padding and a 6 px gap between icon and label, so a two-line label with an icon grows to about 84 px, and buttons in a row still match. Inline `height` overrides on option buttons were removed or turned into `min-height`. Battery: 442 checks, 0 failures.

**v210 — Train header, Fuel wording.** On the Train tab "Reopen session" (and, once reopened, "Save & re-record") now sits beside the date as a chip of the same style, and the vague "⇄ Change" chip became a full-width "Change today's workout" row beneath. The new chip class is `.row-act`; `.act` already existed and silently stripped the chip's border in a first attempt. The header row wraps rather than scrolls if it ever cannot fit. On Fuel, "Energy balance" is "Energy expended" (a folded state saved under the old title carries over), its caption only mentions a wearable when one has been synced, and the Meals note mentions photo upload and what it needs. Covered by `qa210` (16 checks). Battery: 458 checks, 0 failures.

**Open finding (v210, not yet fixed): the recipe list.** `ALL_RECIPES` holds 523 entries, but only 85 are written by hand (`CORE_RECIPES` 40, `ALLRECIPES_CLASSICS` 45). The other 438 are generated: five name templates per cuisine ("X al Forno", "Tandoori X" …) crossed with eight proteins, with protein grams and calories produced by a hash of the name inside a per-protein range, and the one-line reason picked the same way. Those numbers are not nutrition data for any real recipe, and some names are not established dishes. Every link, hand-written or generated, is an Allrecipes *search* URL, not a recipe page. This conflicts with the project rule against invented data and was missed by the v194 audit. Awaiting the owner's decision on scope before changing it.

**v211 — recipe list: first checked pair, generated numbers removed.** The open finding above is now being worked off. `CHECKED_RECIPES` holds recipes whose own page was opened and confirmed, with calories and protein copied from the publisher's nutrition for the serving named. First pair: Italian / Chicken, 25 recipes from Taste of Home (all 25 pages opened on 2026-12-14; every figure matched the publisher's collection page). A pair with checked recipes drops its generated suggestions. For the 87 pairs not done yet, the 516 remaining entries are shown as search suggestions that say so and carry **no** protein or calorie figures; the hash-based generator, its range tables (`RECIPE_PROTS` ranges, `RECIPE_WHY`) and the typed-in macro text on the 85 hand-written entries were deleted from the source. Two coach messages that quoted unsourced figures ("~55g P") now point to the Fuel tab. Method that works for the rest: one web search per pair to find a publisher's collection page, one fetch to list about 30 recipes with their nutrition, then each chosen link opened to confirm (about 14 k tokens per page). Remaining: 87 pairs, up to 2,175 recipes. Covered by `qa211` (13 checks). Battery: 471 checks, 0 failures.

**v212 — Profile → Coach reordered; Training Block switched off for now.** Under Coach the order is now Personality, Goal, Appearance. At the owner's request the Training Block card is removed "for now": a single flag `BLOCKS_ON = false` stops `renderYou()` drawing the card (moved into `blockCardHTML()`) and stops `maybeBlockReport()` grading a block that runs out, so no report card can appear for a feature the user can no longer see or cancel. Nothing is deleted: `startBlock`, the grading logic and the report card are intact, and `state.block` / `state.lastReport` stay untouched in the save, so a block that was running is neither graded nor lost. Turning the flag back on restores the feature (a block whose end date has passed by then would grade on the next launch). The tour text and `welcome.html` no longer advertise training blocks. `qa212` (12 checks) covers order, spacing, both dropdowns still working, the save being preserved across a restart, a control showing the same data would draw a report with the flag on, and 320 px. Full battery: 483 passed, 0 failed.

**v213 — no toast after every set.** Finishing a set used to pop "Set N: load × reps — tap the row to adjust". The owner found it unnecessary: the finished row already reads "✓ Set N — load × reps ✎", is tappable to adjust, and the rest timer opens at the same moment. The toast is removed; a first-set PR still triggers `celebratePR`. `qa213` (9 checks, including a control proving the toast recorder catches a toast) logs sets through the real buttons. A standing image check, `qa-images` (29 checks: every coach's portrait, sprites, shake and cooking strips through the Profile controls, logo, manifest icons, site pages, offline-cache list), joins the battery. Full battery: 521 passed, 0 failed. The prepared recipe release moves to v214.

**v214 — several sessions a day.** Each session recorded today folds into its own dropdown at the top of the Train tab — "Session 1 · Push A", with its time and size, closed by default; tapping it shows the rating, note, exercises and sets (`todaySessions`, `todayDoneHTML`, `wireTodayDone`). A session only becomes a dropdown once it is recorded; the live one beneath is titled "Session N · name". After recording, the finished exercises are no longer shown again: a "Session N" card offers "Choose a workout" (the existing picker, now `openWorkoutPicker()`) or "Cardio" (the coach's cardio flow), so the separate "Change today's workout" row is hidden in that state only. Past dates keep their existing session switcher. Two fixes came with it. (1) Reopen used to delete whatever entry was pushed last today; after "lift, then cardio, then Reopen" it deleted the cardio. Each recorded session now carries an id (`rid`, `state.lastRecId`) and Reopen removes exactly that entry and restores its name; older saves without ids fall back to the old behaviour. (2) Ending a session with an unstarted post-lift cardio block (or "Skip cardio") wrote "Treadmill ✓ complete" into history though no cardio happened; the block is now flagged `skipped`, left out of the record, and comes back unstarted on Reopen. The rating labels/colours are one shared table (`RATE_LABEL`, `RATE_COL`). `qa214` (21 checks) records Push A, Pull A and a treadmill session through the real controls, opens/closes a dropdown, reopens and re-records, restarts the app, and checks an older save and 320 px. `qa172r` and `qa210` were updated where the picker's entry point moved on purpose (the check now also accepts `#ns-workout`). Full battery: 542 passed, 0 failed.

**v215 — delete one of today's sessions.** Each open "Session N" dropdown ends with "Delete this session"; the first tap arms it ("Tap again to delete Session 2 — this can't be undone"), the second deletes (`deleteTodaySession`). Deleting takes back what recording the session added: its chart points (lift points by exercise and weight; the cardio point by type), lifetime volume and distance, calories burned today and its burn-log entry, one from workouts this week, any PR it set (back to the record before it), and today's trained-day mark when nothing else is left; if it was the session "Reopen" pointed at, Reopen goes. New records keep what they added (`vol`, `burn`, `sd`, `prs`, `cd`, `km`), kept in step when the summary's distance is edited and when a lift session ends with its cardio finisher. Records saved before v215 are matched from what they logged: a lift's chart point by its heaviest set, a standalone cardio session by its "✓ N min" line; this is how the test sessions already sitting in the owner's preview can be cleared. Not taken back: achievement flags (early/late/comeback) and plateau counters. Fix made alongside: a lift session that ended with its cardio finisher was saved under the cardio's name ("Treadmill") because the session name was restored only after recording; it is now restored first. `qa215` (18 checks) records Push A (with a PR), a treadmill session, Pull A and a lift-plus-finisher session through the real controls and deletes them, comparing every total with its value before the session; it also covers an older-format record, a restart and 320 px. Full battery: 560 passed, 0 failed. The prepared recipe release moves to v216.

**v216 — recipe list rebuilt from checked recipes only (closes the v210 open finding).** The Fuel → Recommendations picker now holds 1,198 real recipes across 87 of the 88 cuisine-and-protein pairs, from 98 publishers. Every one was opened on 2026-12-14 and confirmed to load as that recipe, and its calories and protein are the figures that page prints for the serving named; nothing is estimated, calculated or generated. Pairs hold up to 25 and are never padded: the thinnest are Vietnamese lamb (2) and Korean shrimp (2); Middle Eastern pork has none and says so plainly. The lists live in `recipes/*.json` (one file per pair, with what was dropped and why) and are compiled into the page by `patch_v216.py` (`CHECKED_DATA`, `CHECKED_PUBS`, `CHECKED_RECIPES`). The hand-written dish names, the 438 template-generated ones and the recipe-search links they opened are removed. Names, servings, publishers and links are escaped when drawn; a recipe filed under two pairs appears once under "Any". Three entries were rejected by the loader's checks (two per-piece figures of 42 and 44 kcal, one name over the length limit, later allowed). Nine links are publishers' print views of the recipe (they loaded and were checked; no canonical address was guessed). The work ran as six multi-agent runs, using about 15.3 million subagent tokens; the first run stopped at a usage limit and later ones were split around per-turn search and hourly page-fetch limits. `qa216` (19 checks) steps through all 1,198 cards and compares each to the source files; `qa211` (which tested the v211 search suggestions) is retired with that feature. Full battery: 566 passed, 0 failed. index.html is now about 660 KB.
