import type { Migration } from "../types";

/**
 * Tacet Forge: owned weapons live in the inventory (`inventory.weapons`, see
 * src/weapons/weaponInventory.ts). Adds the empty list to a stored inventory
 * that has none. The store and imports default it too (hardSetState), so this
 * only makes the stored shape explicit. Idempotent.
 *
 * Fork migration 2 (src/migrations/fork.ts).
 */
export function addWeaponList(inventoryJson: string): string {
  let inventory: Record<string, unknown>;
  try {
    inventory = JSON.parse(inventoryJson);
  } catch {
    return inventoryJson;
  }
  if (!inventory || typeof inventory !== "object" || Array.isArray(inventory)) return inventoryJson;
  if (Array.isArray(inventory.weapons)) return inventoryJson;
  inventory.weapons = [];
  return JSON.stringify(inventory);
}

const migration: Migration = {
  version: 2,
  description: "Add the owned-weapons list (inventory.weapons)",
  up() {
    const inventory = localStorage.getItem("inventory");
    if (!inventory) return;
    const next = addWeaponList(inventory);
    if (next !== inventory) localStorage.setItem("inventory", next);
  },
};

export default migration;
