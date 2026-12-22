/**
 * Tacet Forge: optimizing the weapon together with the echoes.
 *
 * With "Include weapons" on, the optimizer runs its usual echo search once
 * per weapon: the equipped one plus every owned copy of the character's
 * weapon type the user left included. Identical copies (same weapon, rank
 * and level) are searched once. Each search gets the optimizer context built
 * from the stored character with that weapon swapped in
 * (storedOptimizerContext.ts, the same pipeline the agent tool proved equal
 * to Calculator.vue's), then the results are ranked together.
 *
 * Off (the default) leaves the optimizer exactly as before.
 */
import { getWeaponByName } from "../weapons/weapons";
import {
  characterWeaponType,
  normalizeRefinement,
  normalizeWeaponLevel,
  weaponHolder,
  weaponMeta,
  type InventoryWeapon,
  type WeaponMeta,
} from "../weapons/weaponInventory";
import { withCalculatorStateFor } from "./calculatorState";
import { buildStoredOptimizerContext } from "./storedOptimizerContext";

type Plain = Record<string, any>;

/** How weapon passives count while searching. */
export type WeaponPassiveSetting = "auto" | "max" | "off";

export interface WeaponSearchSettings {
  include: boolean;
  /** weaponId → included; absent means the default (see isIncludedByDefault). */
  choices: Record<string, boolean>;
  passives: WeaponPassiveSetting;
}

/** The character's saved weapon-search settings (record.optimizer.weaponSearch). */
export function readWeaponSearchSettings(record: Plain | undefined): WeaponSearchSettings {
  const saved = (record?.optimizer?.weaponSearch ?? {}) as Plain;
  const passives = saved.passives === "max" || saved.passives === "off" ? saved.passives : "auto";
  const choices: Record<string, boolean> = {};
  for (const [id, value] of Object.entries((saved.choices ?? {}) as Plain)) {
    if (typeof value === "boolean") choices[id] = value;
  }
  return { include: saved.include === true, choices, passives };
}

export interface WeaponCandidate {
  item: InventoryWeapon;
  meta: WeaponMeta | null;
  /** Character holding the copy, if any. */
  holder: string | null;
  /** On by default unless another character holds it. */
  includedByDefault: boolean;
  included: boolean;
}

/** Owned copies of the character's weapon type, each its own entry (identical copies too). */
export function listWeaponCandidates(
  items: InventoryWeapon[],
  characters: Record<string, Plain>,
  roster: Array<{ key: string; weapon?: string }>,
  character: string,
  choices: Record<string, boolean>,
): WeaponCandidate[] {
  const type = characterWeaponType(roster, character);
  if (!type) return [];
  return items
    .map((item) => ({ item, meta: weaponMeta(item.weapon) }))
    .filter((entry) => entry.meta?.type === type)
    .map(({ item, meta }) => {
      const holder = weaponHolder(item, characters);
      const includedByDefault = !holder || holder === character;
      return { item, meta, holder, includedByDefault, included: choices[item.weaponId] ?? includedByDefault };
    })
    .sort(
      (a, b) =>
        (b.meta?.rarity ?? 0) - (a.meta?.rarity ?? 0) ||
        (a.meta?.name ?? "").localeCompare(b.meta?.name ?? "") ||
        Number(b.item.refinement) - Number(a.item.refinement),
    );
}

/** One weapon the optimizer searches with. */
export interface WeaponRun {
  weapon: string;
  refinement: string;
  level: string;
  /** The owned copy to equip with this result (null: the equipped weapon, not owned). */
  weaponId: string | null;
  /** The weapon the character has now. */
  isCurrent: boolean;
}

const runKey = (run: Pick<WeaponRun, "weapon" | "refinement" | "level">) => `${run.weapon}|${run.refinement}|${run.level}`;

/**
 * The weapons to search: the equipped one first, then each included copy,
 * identical ones (weapon + rank + level) once.
 */
export function weaponRuns(record: Plain | undefined, candidates: WeaponCandidate[], character: string): WeaponRun[] {
  const runs: WeaponRun[] = [];
  const seen = new Set<string>();
  const current = record?.weapon as string | undefined;
  if (current) {
    const settings = record?.weapons?.[current] ?? {};
    const run = {
      weapon: current,
      refinement: normalizeRefinement(settings.refinement ?? "1"),
      level: normalizeWeaponLevel(settings.weaponLevel ?? "90"),
    };
    const held = candidates.find((candidate) => candidate.holder === character && runKey(candidate.item) === runKey(run));
    runs.push({ ...run, weaponId: held?.item.weaponId ?? null, isCurrent: true });
    seen.add(runKey(run));
  }
  for (const candidate of candidates) {
    if (!candidate.included) continue;
    const run = {
      weapon: candidate.item.weapon,
      refinement: normalizeRefinement(candidate.item.refinement),
      level: normalizeWeaponLevel(candidate.item.level),
    };
    if (seen.has(runKey(run))) continue;
    seen.add(runKey(run));
    runs.push({ ...run, weaponId: candidate.item.weaponId, isCurrent: false });
  }
  return runs;
}

/** Saved passive settings for one weapon, as the calculator stores them (record.weaponPassives). */
export type WeaponPassiveUpdates = Record<string, { isEnabled: boolean; stacks?: number }>;

/** `characters` with the character's weapon (and, when given, that weapon's passive settings) set to the run's. */
export function charactersWithWeapon(
  characters: Record<string, Plain>,
  character: string,
  run: WeaponRun,
  passiveUpdates: WeaponPassiveUpdates | null = null,
) {
  const record = characters[character] ?? {};
  return {
    ...characters,
    [character]: {
      ...record,
      weapon: run.weapon,
      weapons: {
        ...(record.weapons ?? {}),
        [run.weapon]: { ...(record.weapons?.[run.weapon] ?? {}), weaponLevel: run.level, refinement: run.refinement },
      },
      ...(passiveUpdates ? { weaponPassives: { ...(record.weaponPassives ?? {}), ...passiveUpdates } } : {}),
    },
  };
}

/**
 * The passive settings a weapon is searched with, as saved settings the
 * calculator reads: null keeps the character's own; otherwise every passive
 * on at max stacks (what the weapon panel's "Max All" saves) or every one
 * off. "auto" keeps the character's settings for a weapon that has some
 * (the equipped one) and turns all on at max for one that has none.
 * Equipping a result saves the same, so the calculator then shows the
 * result's number.
 */
export async function weaponPassiveUpdates(
  run: WeaponRun,
  record: Plain | undefined,
  setting: WeaponPassiveSetting,
): Promise<WeaponPassiveUpdates | null> {
  if (setting === "auto" && run.isCurrent) return null;
  const type = weaponMeta(run.weapon)?.type;
  const module = type ? ((await getWeaponByName(type, run.weapon)) as Plain | undefined) : undefined;
  const passives = (module?.info?.passiveData ?? []) as Plain[];
  if (!passives.length) return null;
  const saved = (record?.weaponPassives ?? {}) as Plain;
  if (setting === "auto" && passives.some((passive) => saved[passive.key] != null)) return null;
  return Object.fromEntries(
    passives.map((passive) => [
      passive.key,
      setting === "off"
        ? { isEnabled: false }
        : { isEnabled: true, ...(passive.hasStacks ? { stacks: Number(passive.maxStacks) || 0 } : {}) },
    ]),
  );
}

/** The optimizer context for one weapon run (and its rotation data for a rotation target). */
export async function buildWeaponRunContext(
  character: string,
  characters: Record<string, Plain>,
  inventoryEchoes: Plain[],
  target: string,
  run: WeaponRun,
  setting: WeaponPassiveSetting,
) {
  const passiveUpdates = await weaponPassiveUpdates(run, characters[character], setting);
  const swapped = withCalculatorStateFor(
    charactersWithWeapon(characters, character, run, passiveUpdates),
    character,
    inventoryEchoes,
  );
  const built = await buildStoredOptimizerContext(character, swapped, inventoryEchoes, target);
  return { context: built.context, rotationData: built.rotationData, passiveUpdates };
}

/** A result's weapon, as results carry it. */
export interface ResultWeapon {
  weapon: string;
  refinement: string;
  level: string;
  weaponId: string | null;
  isCurrent: boolean;
  /** Passive settings the search used; equipping the result saves them (null: the character's own). */
  passiveUpdates: WeaponPassiveUpdates | null;
}

/** All runs' results ranked together, each tagged with its weapon. */
export function mergeWeaponResults(
  perRun: Array<{ run: WeaponRun; results: Plain[]; passiveUpdates?: WeaponPassiveUpdates | null }>,
  topN: number,
): Plain[] {
  return perRun
    .flatMap(({ run, results, passiveUpdates }) =>
      results.map((result): Plain => ({
        ...result,
        // Results of different weapons can share echoes: keep their ids apart.
        id: `${result.id ?? ""}|${runKey(run)}`,
        weapon: {
          weapon: run.weapon,
          refinement: run.refinement,
          level: run.level,
          weaponId: run.weaponId,
          isCurrent: run.isCurrent,
          passiveUpdates: passiveUpdates ?? null,
        } satisfies ResultWeapon,
      })),
    )
    .sort((a, b) => b.targetValue - a.targetValue)
    .slice(0, topN);
}

/** More weapons than this get a note that the search takes that many times longer. */
export const WEAPON_SEARCH_WARN_AT = 6;
