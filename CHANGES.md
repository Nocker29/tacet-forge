# Changes in Tacet Forge

Tacet Forge is a modified version of [Wuthering Tools](https://github.com/ryanbenson/wuthering-waves-optimizer)
by @LavaSnake and contributors, forked from upstream commit `4d8d068` (2026-10-19).
It is distributed under the same license, the GNU GPL v3 or later (see [LICENSE](./LICENSE)).
This file lists the changes made in the fork, as required by GPL-3.0 §5(a).

## 2026-10-21

- Renamed the app to Tacet Forge (page titles, Info, Legal); export/backup file
  format identifiers are unchanged so existing Wuthering Tools backups still load.
- Credits: added a "based on Wuthering Tools" notice with links to the original and
  to this fork's source. Original credits are kept.
- Removed Umami analytics (script injector and the `vercel.json` proxy rewrites);
  the Privacy page now says the app has no analytics.
- Replaced the upstream Discord links with this fork's GitHub repository/issues.
- Removed `public/sitemap.xml` and the sitemap line in `robots.txt` (they pointed
  at the upstream domain).
- Disabled the screen-share/video echo scanner, the Wavescan settings section and the
  published `scanner-data.json`/`scanner-assets.json` (switch: `src/utils/forkFeatures.ts`).
  The production build no longer needs `SCANNER_DATA_SIGNING_KEY`. The scanner code is kept.
- Added `start.bat` and `scripts/serve-dist.mjs` to run the built app locally on
  http://localhost:4317, and `docs/fork-hosting.md` (hosting options, image hotlink vs mirror).
- **F1 – dark theme only.** DaisyUI ships just the `dark` theme; the theme list was
  removed from the top-bar menu (now "Display options": density + classic/v3 UI).
  A theme saved by upstream's picker (light, black, synthwave…) is rewritten to `dark`
  on load (`applyAppTheme`, `src/composables/useTheme.ts`).
- **F2 – Characters page** (`/characters`, grid icon in the top bar; in the "…" menu on
  phones). A card for every character with a saved record: avatar, level, sequence,
  status, weapon, active echo sets, ATK/HP/Crit/ER/DEF and Build Score. Search, element
  and weapon filters, sort (name, element, weapon type, level, sequence, rarity) and the
  shared "Hide Won't build" toggle. Clicking a card opens a read-only view (weapon, 5
  echoes with main/substats, full stats, sets) with "Open in calculator" / "Open in
  optimizer" (`/?screen=optimizer`). Stats use the build card's rules (equipment +
  permanent bonuses). Reads the existing stores only; no new persisted data.
- Build card image watermark now reads "TACET FORGE" instead of the upstream domain.
- **F3 – Protected characters** replace "Ignore echoes equipped by other resonators" in
  the optimizer's advanced settings. An avatar grid of every other character that has
  echoes equipped or a preset assigned: protected (lock, echoes excluded) or donor
  (dimmed, echoes usable), with Protect all / Unlock all / Invert. Everyone is protected by
  default, including characters that get echoes later. An echo shared by several
  characters is excluded if any of them is protected. A summary shows how many echoes are
  available/excluded and by whom (also as a chip next to Run Optimizer), results show
  which characters a loadout takes echoes from, and an empty run explains when protection
  removed every matching echo. Stored once in `inventory.optimizerProtection`, so it's in
  the JSON backup. Data version 10: migration seeds it from the old toggle (on anywhere →
  all protected; explicitly off → all donors; never set → all protected); importing an
  older backup does the same.
- Fix: importing a backup now restores which character uses which echo preset
  (`equippedPresets` was dropped by the inventory import).
- **F4 – Select all echo sets.** The optimizer's set filter (classic and v3) gets a
  "N/M sets" counter with Select all and Clear; set buttons now have their set name as
  label/tooltip and expose their on/off state to screen readers. Both UIs still require at
  least one set (the counter says so when none is picked); the run-bar chip from F3 shows
  how many echoes the chosen sets leave.
- Fix: removing an echo set, main echo or stat floor in the optimizer setup now always
  saves (lodash `merge` never shortened the stored lists).
- Added `npm run package:offline` (sources + prebuilt `dist/` in one zip) and
  `npm run serve:dist`.
- **Remove a character** from the Characters page: "Remove character" in its details
  (with a confirmation) deletes the saved record with all builds, buffs and rotations.
  Its echoes stay in the inventory, just unequipped; its preset is unassigned, not deleted.
  Removing the character open in the calculator switches the calculator to your first
  favorite still saved, else the first remaining character by name.
- Character Buffs: Enable all / Max all / Disable all moved to their own row under the
  heading, above Stat Bonuses (v3 and classic).
- Weapon: the header buttons (Enable all / Max all / Browse / Equip signature) sit right after
  the heading instead of at the far right (v3 and classic).

## 2026-10-22

- **Updates on launch.** `start.bat` runs `scripts/update.mjs`: it checks this fork and Wuthering
  Tools on GitHub (skipped when offline), lists what's new and asks before installing. Installing
  merges both, reinstalls dependencies if needed, runs the tests and the build, then pushes; any
  failure rolls back to the previous version (code and `dist/`) and points to `UPDATE-AI.md`.
- `UPDATE-AI.md`: how an AI assistant updates the fork from upstream by hand (remotes, conflict
  areas, migration rule, checks).
- Fork data migrations moved to their own timeline (`src/migrations/fork.ts`, key
  `tacetForgeDataVersion`) so upstream's next migration merges unchanged. Profiles and backups
  from the first fork release (stamped data version 10) are read as 9, so nothing is skipped;
  exports now also carry `meta.forkDataVersion`.
- Tests: one walks every character and echo set through the fork's features; the damage-peek
  test no longer depends on the computer's number format.
- Merged Wuthering Tools up to `1982e518`: Suoming released, Unspoken Rue weapon details
  restored. Kept `public/sitemap.xml` removed.
- **Remove duplicates** (Inventory → Echoes, next to Find duplicates): deletes extra copies of
  exact duplicates after a confirmation listing them. One copy per group stays; copies on a
  character, in a preset or locked are always kept, otherwise a favorite, else the oldest.
- **Duplicate question on import.** Importing echoes (Settings → Backup & Restore → Import echoes,
  and the image importer) asks "N possible duplicates found — Skip duplicates / Import anyway"
  (the image importer also offers Review…). Copies repeated inside one import count too. A full
  backup restore replaces all data, so it doesn't ask.

## 2026-10-23

- **Danger Zone → Delete all echoes**: deletes only the echo inventory. Echo slots in every
  character build are emptied and echo presets removed (the confirmation lists this and suggests
  a backup first); characters, weapons, buffs, rotations, teams, settings and protected
  characters stay.
- **Import echoes → Choose JSON file…**: loads a .json file into the import box (checked for
  valid JSON, max 20 MB); importing is still a separate click. Both the new and classic Settings.
- **Safer updates.** `start.bat` now installs updates only from this fork (fast-forward of
  `origin/master`, where changes arrive through reviewed PRs), with `npm ci --ignore-scripts`, and
  never pushes. New Wuthering Tools changes are only announced: an AI assistant merges them in a
  PR after reviewing the diff. `UPDATE-AI.md` rewritten as a self-contained brief (rules, review
  checklist before running upstream code, conflict map, red flags).
- **Safer backup import.** A backup is read, migrated and checked as a whole before anything
  is written (size limit, valid JSON, no prototype keys, right shapes for characters, builds,
  echoes, presets and teams, numbers where numbers belong). A bad file changes nothing and the
  message says what's wrong. Applying is all-or-nothing, and the data from before the import is
  kept: **Undo last import** (and a download of it) in Backup & Restore.
- **Import echoes** leaves out entries that aren't echoes and always gives imported echoes new ids
  (an import could previously overwrite an existing echo with the same id).
- **Recovery screen**: if saved data is damaged (or the app crashes while loading it), a screen
  offers downloading the raw data, restoring the pre-import copy, or resetting, instead of a
  blank page.
- Tooltip HTML is sanitized (allowlisted formatting tags only), so text from imported data
  can't inject markup.
- Protected characters only lists characters holding echoes in the optimizer's eligible echo
  sets (all sets when none is picked); the others don't affect the run. Their protected/donor
  state is kept, and Protect all / Unlock all / Invert only change the characters shown.

## 2026-11-11

- **Find duplicates finds more.** Exact duplicates are now matched regardless of substat order,
  empty vs missing slots and number formatting. It also finds **older copies**: the same echo
  (echo, set, cost, main stat) whose substats are all included in a more upgraded copy, typically
  echoes imported before and after upgrading. They're listed next to the upgraded copy with a
  "Likely older copy" label. **Remove duplicates** offers them separately ("Delete duplicates +
  older copies"); equipped, preset and locked copies are never removed. Imports use the same
  matching.
- **Merged Wuthering Tools up to `186c54f6`** (34 commits): new side-rail navigation and
  Info/Guides pages, build card layouts (Columns, Hero, Showcase) with curated art, frame-data
  rotation timing and DPS, team optimizer (Labs), "Already equipped" labels in optimizer
  results, echo search box, drag-and-drop echo slots, Suoming presets/rotation, data migration
  v10 (renames mistyped keys). Adapted for the fork: Characters page added to the new
  navigation; dark-only theme kept in the new display menu; Tacet Forge name in the nav, build
  card watermark, credits, legal and privacy pages (no analytics); upstream Discord links
  replaced with this fork's GitHub; Wavescan and the screen/video scanner stay off (the new
  Scanners page only offers the Discord build card import); `public/sitemap.xml` stays removed.

## 2026-11-13

- Local **project knowledge graph** (graphify, code-only): `graphify-out/` (not in git), opened with
  `Pokaz graf projektu.bat`. `start.bat`'s updater refreshes it after installing an update, and
  CLAUDE.md / UPDATE-AI.md tell an AI assistant to refresh it after merged PRs.

## 2026-11-25

- **Merged Wuthering Tools up to `ef0f1455`** (25 commits): Version 3.8 with **Lily** and the
  **Lullaby** pistol (frame data, rotation and echo presets, substat weights), substat roll value
  in the echo insights, recommended teams with their typical buffs (Labs), optimizer results that
  show stat changes and flag when the setup changed since the run, pinned attacks, remembered
  filters, set icons on echo rows, and buff fixes (Sigrika, Sound of True Name). Kept
  `public/sitemap.xml` removed.
- Every page title now ends in "Tacet Forge" (upstream's per-page titles named its own site).
- Phone bottom bar fits all sections in one row (Characters made it wrap "More").
- Repository files use LF line endings on Windows too (upstream's data generators compare files
  byte for byte); `.bat` files keep CRLF.
- Fixed "Run Optimizer" doing nothing after the merge (the new re-run support referenced the
  removed "ignore other resonators' echoes" setting).
- **Agent tool**: AI agents (Claude Code, Codex, Gemini CLI, MCP clients…) can run the app's
  calculator and optimizer on an exported backup: `node scripts/agent.mjs` or the MCP server
  `npm run mcp`. Start at [AGENTS.md](./AGENTS.md). Results are saved as a new build in a new backup
  file; the input file is never changed.
- **Import preview**: "Import & overwrite" first lists what the backup changes (characters, builds,
  echoes, teams) and asks before replacing your data.
- **Echo import asks about echoes below level 25** when the imported data has a level for them
  (`level`, `lvl` or `echoLevel`): Skip them / Import anyway / Cancel. Asked before the duplicates
  question, which then only looks at the echoes that are left. Echoes without a level (e.g. scanner
  exports, where 4 substats at level 25 is normal) are never flagged. Applies to Import echoes and
  the build card import.

## 2026-11-26

- **Agent tool:** new commands `team-rotation` (team damage, DPS and frame-data timeline from a
  saved team, saved rotations/presets per slot, or actions given as JSON), `rotations` (saved team
  and character rotations, presets) and `frames` (action types/keys with frame data). `batch` runs
  several commands in one process. AGENTS.md documents them and asks agents to get the backup path
  from the user instead of searching for it.
- Fixed a test that could fail on a cold run (it ended before the optimizer screen finished loading
  the character).

## 2026-12-22

- **Owned weapons in the inventory** (Inventory → Weapons): add the weapons you own, one entry per
  copy with its rank and level (identical copies are fine), see who holds each, put a copy on a
  character (asks before moving it from another), or add every weapon your characters use in one
  click. The character's weapon panel lists your copies to equip. Characters can still use any
  weapon. Weapons are part of the backup; older backups load with none. The agent CLI has a
  `weapons` command.
- **The optimizer can pick the weapon too.** The new Weapon tile on the optimizer screen shows the
  equipped weapon. "Include weapons in optimization" (off by default) searches with each of your
  owned weapons of that type, and you pick which ones in "Choose weapons…": excluded weapons are
  greyed out with a red ✕, included ones have a green ✓. Weapons other characters hold start
  excluded. Results show their weapon, and "Equip loadout" puts it on together with the echoes and
  the weapon passive settings the search used. Weapon passives count as your settings (or all at max
  for a weapon you haven't set up), all at max, or off. The agent CLI has `optimize --weapons` and
  `apply --weapon`.

## 2026-12-24

- **Merged Wuthering Tools up to `4a6884d4`** (70 commits): Version 4.0 with **Anna**, the weapons
  **Nightmare's Desire** and **Old Fang**, the echo sets **Vow for Tomorrow** and **Thorns of Ambition**
  and 23 new echoes (Ceto, Polemos, Reminiscence: Satoris, Ibar V2, Iron Roar, Wreck Shark…); enemy
  Defense Levels; the app in other languages (language button in the menu); saved teams per
  character, reordering teammates; a 3-second Cancel before equipping an optimizer result; shared
  enemy settings on the Teams page; main echo values matching the game at every rank; many fixes.
- Kept out of the fork: upstream's invite-only Discord sign-in and AI build assistant (they need
  upstream's server), its analytics proxy and its Discord links (texts now point to this fork's
  GitHub issues). The fork's own text is part of the language system (English in every language).
- Weapon search results equip their weapon through the new countdown too.
- Echo imports accept accented keys in either Unicode form ("Jué" written as e + combining accent
  is stored as the app's "Jué" and counts as a duplicate of it).
- The Guides page no longer links to the Wavescan and in-browser scanner guides, which are off in
  this fork.
- Removed upstream's npm publishing workflows from the repository (the fork never publishes
  upstream's packages), and updated the end-to-end tests to check the fork's own behaviour.
