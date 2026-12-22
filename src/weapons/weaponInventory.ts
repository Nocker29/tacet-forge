/**
 * Tacet Forge: the weapons the user owns, kept in the inventory like echoes
 * (`inventory.weapons`). Characters can still use any weapon; an owned copy
 * can also be put on a character, which links it (`equippedBy`). Pure: the
 * inventory store and the components call these.
 *
 * A link only counts while that character still uses that weapon: picking
 * another weapon in the calculator frees the copy without any bookkeeping.
 */
import { getWeaponsByType } from "./weapons";

export const WEAPON_TYPES = ["Swords", "Broadblades", "Pistols", "Gauntlets", "Rectifiers"] as const;
export type WeaponType = (typeof WEAPON_TYPES)[number];

const RARITY_BY_TIER: Record<string, number> = { five: 5, four: 4, three: 3, two: 2, one: 1 };

export interface WeaponMeta {
  key: string;
  name: string;
  type: WeaponType;
  rarity: number;
  mainStat: string;
}

export interface InventoryWeapon {
  weaponId: string;
  /** Weapon key, e.g. "Frostburn". */
  weapon: string;
  /** "1"–"5". */
  refinement: string;
  /** A weapon level as the calculator stores it ("90", "80+", …). */
  level: string;
  /** Character the copy was put on (see `weaponHolder`). */
  equippedBy?: string | null;
}

let catalog: WeaponMeta[] | null = null;

// The folder a weapon's module lives in is its real type: a few low-rarity
// gauntlets are listed with the swords in weapons.ts.
const MODULE_TYPE: Record<string, WeaponType> = Object.fromEntries(
  Object.keys(import.meta.glob("./*/*.ts")).map((path) => {
    const [, folder, file] = path.split("/");
    return [file.replace(/\.ts$/, ""), folder as WeaponType];
  }),
);

/** Every released weapon, best rarity first, then by name. */
export function listAllWeapons(): WeaponMeta[] {
  if (catalog) return catalog;
  const all: WeaponMeta[] = [];
  const seen = new Set<string>();
  for (const listedType of WEAPON_TYPES) {
    const tiers = getWeaponsByType(listedType) as Record<string, Array<{ key: string; name: string; mainStat: string }>>;
    for (const [tier, list] of Object.entries(tiers)) {
      for (const weapon of list) {
        if (seen.has(weapon.key)) continue;
        seen.add(weapon.key);
        const type = MODULE_TYPE[weapon.key] ?? listedType;
        all.push({ key: weapon.key, name: weapon.name, type, rarity: RARITY_BY_TIER[tier] ?? 1, mainStat: weapon.mainStat });
      }
    }
  }
  catalog = all.sort((a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name));
  return catalog;
}

export function weaponMeta(key: string | null | undefined): WeaponMeta | null {
  if (!key) return null;
  return listAllWeapons().find((weapon) => weapon.key === key) ?? null;
}

/** A character's weapon type ("Sword" in the roster → "Swords"), or null. */
export function characterWeaponType(
  roster: Array<{ key: string; weapon?: string }>,
  character: string,
): WeaponType | null {
  const singular = roster.find((entry) => entry.key === character)?.weapon;
  const type = singular ? (`${singular}s` as WeaponType) : null;
  return type && (WEAPON_TYPES as readonly string[]).includes(type) ? type : null;
}

/** The weapon picture the app already uses (hotlinked, see docs/fork-hosting.md). */
export function weaponImageUrl(key: string): string {
  return `https://ryanbenson.github.io/wuthering-waves-assets/images/weapons/${key}.png`;
}

type CharacterRecord = { weapon?: string | null; weapons?: Record<string, { weaponLevel?: string; refinement?: string }> };

/** Who holds this copy: its linked character, while that character still uses this weapon. */
export function weaponHolder(item: InventoryWeapon, characters: Record<string, CharacterRecord | undefined>): string | null {
  const holder = item.equippedBy;
  if (!holder) return null;
  return characters[holder]?.weapon === item.weapon ? holder : null;
}

/** weaponId → holder, for every held copy. */
export function weaponHolders(items: InventoryWeapon[], characters: Record<string, CharacterRecord | undefined>) {
  const holders = new Map<string, string>();
  for (const item of items) {
    const holder = weaponHolder(item, characters);
    if (holder) holders.set(item.weaponId, holder);
  }
  return holders;
}

/** The copy a character holds, if any. */
export function heldWeaponOf(
  items: InventoryWeapon[],
  characters: Record<string, CharacterRecord | undefined>,
  character: string,
): InventoryWeapon | null {
  return items.find((item) => weaponHolder(item, characters) === character) ?? null;
}

export function normalizeRefinement(value: unknown): string {
  const n = Math.round(Number(value));
  return n >= 1 && n <= 5 ? String(n) : "1";
}

/** A weapon level the calculator understands ("1"–"90", "20+"…); defaults to "90". */
export function normalizeWeaponLevel(value: unknown): string {
  const text = String(value ?? "").trim();
  return /^\d{1,2}\+?$/.test(text) ? text : "90";
}

/**
 * Inventory copies for weapons characters use but that nobody owns a copy of
 * yet, already linked to them (Inventory → Weapons → "Add your characters'
 * weapons"). Refinement and level come from the character's settings.
 */
export function missingCharacterWeapons(
  items: InventoryWeapon[],
  characters: Record<string, CharacterRecord | undefined>,
): Array<Omit<InventoryWeapon, "weaponId">> {
  const held = weaponHolders(items, characters);
  const holders = new Set(held.values());
  const missing: Array<Omit<InventoryWeapon, "weaponId">> = [];
  for (const [character, record] of Object.entries(characters)) {
    const key = record?.weapon;
    if (!key || holders.has(character) || !weaponMeta(key)) continue;
    missing.push({
      weapon: key,
      refinement: normalizeRefinement(record?.weapons?.[key]?.refinement ?? "1"),
      level: normalizeWeaponLevel(record?.weapons?.[key]?.weaponLevel ?? "90"),
      equippedBy: character,
    });
  }
  return missing;
}
