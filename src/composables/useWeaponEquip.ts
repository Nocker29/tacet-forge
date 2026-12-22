/**
 * Tacet Forge: putting an owned weapon copy on a character, asking first
 * when another character holds it (it moves; that character keeps using the
 * weapon, but no longer as an owned copy).
 */
import { useCharacterStore } from "../stores/character";
import { useInventoryStore } from "../stores/inventory";
import { getCharacterRosterDisplayName } from "../characters/characters";
import { weaponHolder, weaponMeta, type InventoryWeapon } from "../weapons/weaponInventory";
import { useConfirm } from "./useConfirm";

export function useWeaponEquip() {
  const inventoryStore = useInventoryStore();
  const characterStore = useCharacterStore();
  const { confirm } = useConfirm();

  /** Resolves whether the copy was equipped. */
  async function equipOwnedWeapon(weaponId: string, character: string): Promise<boolean> {
    const item = (inventoryStore.weapons as InventoryWeapon[]).find((entry) => entry.weaponId === weaponId);
    if (!item || !character) return false;
    const holder = weaponHolder(item, characterStore.characters);
    if (holder && holder !== character) {
      const name = weaponMeta(item.weapon)?.name ?? item.weapon;
      const ok = await confirm(
        `${name} (R${item.refinement}) is on ${getCharacterRosterDisplayName(holder)}. Move it to ${getCharacterRosterDisplayName(character)}?`,
        { title: "Move weapon", confirmLabel: "Move weapon", variant: "warning" },
      );
      if (!ok) return false;
    }
    inventoryStore.equipWeapon(weaponId, character);
    return true;
  }

  return { equipOwnedWeapon };
}
