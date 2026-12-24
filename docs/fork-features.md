# Tacet Forge: fork features

Features added in the fork, where they live and the rules they follow. User-facing
history is in [CHANGES.md](../CHANGES.md).

## Characters page (`/characters`)

- Page: `src/pages/CharactersView.vue`; cards `src/components/characters/CharacterOverviewCard.vue`;
  read-only details modal `CharacterOverviewDetails.vue`.
- Pure logic (tested): `src/characters/characterOverview.ts` — which characters are listed
  (`listSavedCharacters`: roster characters with a record in the character store), sequence
  from the `SequenceNode<N>…` chain keys, active sets (same threshold rule as the build card),
  filtering and sorting.
- Stats: `src/composables/useCharacterOverview.ts` calls `buildCharacterCalculationContext`
  with `alwaysEnabledOnly` (the build card's rules), one character at a time through a shared
  queue so 40+ cards don't load every module at once. Nothing is copied into a store.
- "Open in calculator" sets the active character and goes to `/`; "Open in optimizer" adds
  `?screen=optimizer`, read once by `Calculator.vue` via `src/utils/calculatorScreen.ts`.
- "Remove character" (details modal → confirm) calls the character store's `deleteCharacter`:
  drops the record and favorite, clears `activeCharacter` if it was them, unequips their echoes
  (`equipped`), unassigns their preset (`equippedPresets`) and removes them from the optimizer
  donors. No store shape change. If the removed character was the calculator's active one,
  `CharactersView` switches it to `pickNextActiveCharacter` (first saved favorite, else first by
  name), because the calculator creates an empty record for whichever character it opens. Only
  when nobody is left does it fall back to its default (the newest five-star).
- Missing images fall back to initials (`CharacterAvatar.vue`) or a neutral placeholder
  (`src/components/AppImage.vue`).

## Protected characters (optimizer)

- Logic (pure, tested): `src/echoes/optimizerProtection.ts`. Holders of an echo = the
  inventory `equipped` map + echoes of the preset assigned in `equippedPresets`. Only
  **donors** are stored (`inventory.optimizerProtection = { donors }`), so anyone not listed
  — including characters who get echoes later — is protected. An echo is excluded if any
  holder is protected, unless the optimized character holds it too (it's already theirs).
- Store: `src/stores/inventory.js` getters `echoHolders`, `optimizerDonors` (`[]` — everyone
  protected — until set; the legacy toggle is read only when seeding, never at runtime, because
  the optimizer UIs still write it), `protectionCandidates`, `protectedEchoIds`; actions
  `setOptimizerDonors`, `ensureOptimizerProtection`.
- Filter: `Calculator.vue` `handleOptimize` drops `protectedEchoIds(character)`; the old
  `ignoreOtherResonantorEchoes` argument/per-character field is kept for compatibility but no
  longer read there. Empty runs caused by protection report `"all-protected"`.
- UI: `OptimizerProtectedCharacters.vue` (in `CalculatorOptimizerSettings.vue`, both UIs),
  the run-bar chip in `OptimizerWorkspaceRunBar.vue`, and `OptimizerLoadoutDonors.vue` on
  result loadouts.
  The grid takes the optimizer's `setFilters` and lists only candidates holding at least one
  usable echo in those sets (`countHeldEchoes`; all sets when empty). Hidden characters keep
  their stored state; the bulk buttons only change the listed ones.
- Data: migration `010_addOptimizerProtection` seeds the field from localStorage (needs both
  stores, so no per-store transform); `applyImportedDatabase` calls
  `ensureOptimizerProtection()` for imported backups. Tests: `tests/echoes/optimizerProtection.test.ts`,
  `tests/utils/forkBackupCompat.test.ts`.

## Echo-set filter: Select all / Clear

- `src/components/OptimizerSetFilterControls.vue` ("N/M sets", Select all, Clear), used by
  `CalculatorOptimizer.vue` (classic) and `OptimizerWorkspaceSetup.vue` (v3).
- Semantics are unchanged: both UIs require at least one set; `Calculator.vue` still treats an
  empty list as "all sets" (`filterEchoesBySets`) but the UI never sends one.
- `syncOptimizerConfig` in both components now writes `echoSets`/`mainEchoes`/`minStats`
  outright after the merge, because `setCharacterData`'s lodash merge can't shorten arrays.
- No pre-run combination estimate: the count is only known inside the generator workers, and
  "Select all" can't make the search larger than picking every set by hand. The run-bar chip
  shows how many echoes the chosen sets leave.

## Duplicate echoes

- Logic (pure, tested): `src/echoes/duplicateCleanup.ts` — `getDuplicateKey` (normalized exact
  key: substat order, empty slots and number formatting don't matter), `findOlderCopies` (same
  echo/set/cost/rarity/main stat, substats a strict subset of another copy's), `planDuplicateRemoval`
  (keeps held/locked copies, else a favorite, else the oldest; older copies listed separately and
  only when free) and `findIncomingDuplicates` (inventory + repeats in the batch).
- UI: "Remove duplicates" in `InventoryEchoesBrowser.vue` deletes through `removeEchoesFully`
  (clears character slots of deleted echoes; held copies are never in the plan).
- Import question: `useDuplicateImportPrompt` (built on the new `useConfirm().choose`, a
  multi-button `ConfirmDialog`). Used by `importEchoesFromRaw` callers (`SettingsImport.vue`,
  `SettingsBackupRestore.vue`) and `useEchoDuplicateReview` (image importer / scanner, adds
  Review…; cancelling there opens the review list). `applyImportedDatabase` replaces all data
  and doesn't ask.
- Below-level-25 question, asked **before** the duplicates question (duplicates are then looked
  for among what is left): `src/echoes/echoLevel.ts` + `useLowLevelImportPrompt.ts`, in
  `importEchoesFromRaw` and `useEchoDuplicateReview`. Only an explicit level counts (`level`,
  `lvl` or `echoLevel` below 25); the substat count is never used, because scanner exports have
  level-25 echoes with 4 substats on purpose. Today's formats carry no level (echo JSON lists incl.
  wuwa-echo-scanner's Wuthering Tools export, Discord build cards, scans), so they never trigger it.
  Skip / Import anyway / Cancel (cancel imports nothing). On a card import, skipped
  echoes still fill their slot on the character but aren't saved to the inventory.

## Settings: delete all echoes, load import file

- "Delete all echoes" (`SettingsDelete.vue`) → `clearAllEchoes()` in `src/utils/settingsBackup.ts`:
  empties `inventory.echoes`/`equipped`/`echoPresets`/`equippedPresets` (function-form `$patch`,
  object form would merge) and runs `clearEchoesFromCharacters` (`src/echoes/clearEchoes.ts`),
  which resets echo slots and `echoPresetId` on each record and each saved build. Test checks no
  echo/preset id remains anywhere.
- "Choose JSON file…" next to the Import echoes box (`SettingsBackupRestore.vue`,
  `SettingsImport.vue`) uses `readJsonFile` (`src/utils/jsonFile.ts`: FileReader, 20 MB cap,
  JSON check) and fills the box; the full-backup import already had its own file input.

## Import safety

- `src/utils/backupValidation.ts` (pure): structural checks for character/inventory/team states
  and imported echoes; lenient on unknown fields and numeric strings, strict on container types,
  numeric echo fields and `__proto__`/`constructor`/`prototype` keys.
- `src/utils/settingsBackup.ts`: `prepareImport` (parse + migrate + check in memory, throws
  `BackupImportError`), `applyImportedDatabase` (snapshot of the store states → undo copy in
  localStorage `tacetForgeUndoImport` if it fits → apply → restore the snapshot on any error),
  `getUndoImportInfo` / `getUndoImportBackupText` / `undoLastImport`. `importEchoesFromRaw`
  filters with `checkImportedEcho` and assigns fresh ids.
- UI: `src/composables/useBackupImport.ts` (messages, shared by `SettingsBackupRestore.vue` and
  `SettingsImport.vue`); Undo section in `SettingsBackupRestore.vue`.
- Startup: `src/utils/safeMode.ts` — `findStoredDataProblem` (only what stops the app loading:
  JSON and top-level types) and `renderRecoveryScreen` (plain DOM); `main.ts` wraps startup.
- Tooltips: `src/utils/sanitizeHtml.ts`; `main.ts` re-registers `v-tooltip` to sanitize
  `{ content, html: true }` values. `v-html` sites render game data from code, not user data.

- Import preview: `src/utils/importPreview.ts` (`summarizeImport`, `describeImportSummary`);
  `useBackupImport.importBackupText` prepares the backup, shows the changes in the confirm dialog
  and applies only after "Overwrite my data". Builds are matched by id, then by name.

## Agent tool

AI agents can run the calculator/optimizer on an exported backup (CLI and MCP server). Entry
point for agents: [AGENTS.md](../AGENTS.md); internals: [fork-agent.md](fork-agent.md).

## Owned weapons (Inventory → Weapons)

- Data: `inventory.weapons`, one entry per copy `{ weaponId, weapon, refinement, level, equippedBy }`.
  Identical copies are allowed and never treated as duplicates. Fork migration 2
  (`src/migrations/fork/002_addWeaponInventory.ts`) adds the empty list; backups carry it with the
  inventory and `backupValidation.checkInventoryState` checks it (unique ids only).
- Logic (pure): `src/weapons/weaponInventory.ts`: the catalog (type from the module's folder, since
  a few gauntlets are listed with swords), `weaponHolder` (a link counts only while that character
  still uses that weapon, so picking another weapon frees the copy), `missingCharacterWeapons`.
- Store: `addWeapon`, `updateWeapon` (a held copy's character follows), `removeWeapon`,
  `equipWeapon` (sets the character's weapon with the copy's rank/level, frees their other copy),
  `unequipWeapon`; `deleteCharacter` frees the character's copy.
- UI: `InventoryWeaponsBrowser.vue` (list, type filter, search, rank/level, "Put on…", remove, "Add
  your characters' weapons", picker of all weapons); `WorkspaceOwnedWeapons.vue` in the character's
  weapon panel. Moving a copy another character holds asks first (`useWeaponEquip`).
- Characters can still use any weapon; owned copies are what the optimizer can try.

## Optimizer: weapon search ("Include weapons")

- Setting per character: `optimizer.weaponSearch = { include, choices: { weaponId: bool }, passives:
  "auto" | "max" | "off" }` (absent = off; only changes from the default are kept in `choices`).
  Off leaves the optimizer exactly as before (`handleOptimize` takes its usual path).
- Logic: `src/optimizer/weaponOptimizer.ts`.
  - Candidates are owned copies of the character's weapon type, each its own entry. Copies another
    character holds start excluded.
  - Runs: the equipped weapon first, then each included copy, identical ones (weapon + rank + level)
    once.
  - Passives: "auto" keeps the character's saved passive settings for a weapon that has some (the
    equipped one) and turns every passive on at max for one that has none; "max"/"off" for all. They
    are applied as saved settings (what "Max All" writes), and equipping a result saves the same, so
    the calculator then shows the result's number.
  - Merge: all runs' results are ranked together, each tagged with `weapon`.
- Context per weapon: `src/optimizer/storedOptimizerContext.ts` + `calculatorState.ts` (moved from
  `src/agent`, the stored-data pipeline proven equal to Calculator.vue's live context).
- Run: `src/optimizer/weaponRun.ts` runs `runOptimizerWorkers` once per weapon, in turn;
  `weaponRunState.ts` feeds the "Weapon 2 of 3" line in the running view.
- UI: `OptimizerWorkspaceWeapons.vue` (tile, include checkbox, passives, "Choose weapons…" modal
  with grey ✕ / green ✓ icons). Result rows and the spotlight show the weapon, and "Equip loadout"
  puts it on (an owned copy through `useWeaponEquip`, which asks before moving it). While the search
  is on, the stale-results check ignores the weapon (Calculator.vue `currentOptimizerRunInputs`).
- Classic UI: the setting lives on the v3 optimizer screen; classic results don't show the weapon.
- Agent CLI: `optimize --weapons` / `--no-weapons`, `--exclude-weapons`, `--include-weapons`,
  `--weapon-passives`; `apply --weapon <weaponId>`.
- Unicode: `src/echoes/echoTextNormalize.ts` normalises imported echo text fields to NFC
  (`prepareImport` and `importEchoesFromRaw`), so keys like "Jué" from other tools match the app's.

## App text and languages

Upstream's languages (vue-i18n, `src/i18n/ui/`) cover the fork too: fork UI text lives in
`src/i18n/ui/<lang>/fork.json` (English values in every language for now), referenced as
`t("fork.…")`. `common.appName` is "Tacet Forge" in every language.
