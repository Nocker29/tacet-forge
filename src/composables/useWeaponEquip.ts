/**
 * Tacet Forge: putting an owned weapon copy on a character, asking first
 * when another character holds it (it moves; that character keeps using the
 * weapon, but no longer as an owned copy). Also equips an optimizer result's
 * weapon (src/optimizer/weaponOptimizer.ts) for OptimizerEquipButton.vue.
 */
import { useCharacterStore } from "../stores/character";
import { useInventoryStore } from "../stores/inventory";
import { getCharacterRosterDisplayName } from "../characters/characters";
import { weaponHolder, weaponMeta, type InventoryWeapon } from "../weapons/weaponInventory";
import type { ResultWeapon } from "../optimizer/weaponOptimizer";
import { useConfirm } from "./useConfirm";

export function useWeaponEquip() {
  const inventoryStore = useInventoryStore();
  const characterStore = useCharacterStore();
  const { confirm } = useConfirm();

  const findCopy = (weaponId: string) =>
    ((inventoryStore.weapons ?? []) as InventoryWeapon[]).find((entry) => entry.weaponId === weaponId) ?? null;

  /** Resolves whether the copy may go to `character` (asks when another character holds it). */
  async function confirmMove(weaponId: string, character: string): Promise<boolean> {
    const item = findCopy(weaponId);
    if (!item || !character) return false;
    const holder = weaponHolder(item, characterStore.characters);
    if (!holder || holder === character) return true;
    const name = weaponMeta(item.weapon)?.name ?? item.weapon;
    return confirm(
      `${name} (R${item.refinement}) is on ${getCharacterRosterDisplayName(holder)}. Move it to ${getCharacterRosterDisplayName(character)}?`,
      { title: "Move weapon", confirmLabel: "Move weapon", variant: "warning" },
    );
  }

  /** Resolves whether the copy was equipped. */
  async function equipOwnedWeapon(weaponId: string, character: string): Promise<boolean> {
    if (!(await confirmMove(weaponId, character))) return false;
    inventoryStore.equipWeapon(weaponId, character);
    return true;
  }

  /** Whether the character already uses a result's weapon (rank, level and the passive settings the search used). */
  function isResultWeaponEquipped(character: string, weapon: ResultWeapon | null | undefined): boolean {
    if (!weapon) return true;
    const record = (characterStore.characters[character] ?? {}) as Record<string, any>;
    const settings = record.weapons?.[weapon.weapon] ?? {};
    const passives = (record.weaponPassives ?? {}) as Record<string, { isEnabled?: boolean; stacks?: number }>;
    const passivesMatch = Object.entries(weapon.passiveUpdates ?? {}).every(
      ([key, wanted]) =>
        Boolean(passives[key]?.isEnabled) === wanted.isEnabled &&
        (wanted.stacks == null || Number(passives[key]?.stacks ?? 0) === wanted.stacks),
    );
    return (
      record.weapon === weapon.weapon &&
      String(settings.refinement ?? "1") === weapon.refinement &&
      String(settings.weaponLevel ?? "90") === weapon.level &&
      passivesMatch
    );
  }

  /** Puts a result's weapon on (ask first with confirmMove for an owned copy), with its passive settings. */
  function applyResultWeapon(character: string, weapon: ResultWeapon) {
    if (weapon.weaponId && findCopy(weapon.weaponId)) {
      inventoryStore.equipWeapon(weapon.weaponId, character);
    } else {
      characterStore.setCharacterData(character, {
        weapon: weapon.weapon,
        weapons: { [weapon.weapon]: { refinement: weapon.refinement, weaponLevel: weapon.level } },
      });
    }
    // The passive settings the search used, so the calculator shows the result's number.
    if (weapon.passiveUpdates) characterStore.setCharacterData(character, { weaponPassives: weapon.passiveUpdates });
  }

  return { confirmMove, equipOwnedWeapon, isResultWeaponEquipped, applyResultWeapon };
}
