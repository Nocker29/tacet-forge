import { describe, it, expect, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import {
  characterWeaponType,
  listAllWeapons,
  missingCharacterWeapons,
  weaponHolder,
  weaponMeta,
  type InventoryWeapon,
} from "../../src/weapons/weaponInventory";
import { useInventoryStore } from "../../src/stores/inventory";
import { useCharacterStore } from "../../src/stores/character";
import { useConfirm } from "../../src/composables/useConfirm";
import { useWeaponEquip } from "../../src/composables/useWeaponEquip";
import { allCharactersList } from "../../src/characters/characters";
import { checkInventoryState } from "../../src/utils/backupValidation";
import { addWeaponList } from "../../src/migrations/fork/002_addWeaponInventory";
import { applyImportedDatabase } from "../../src/utils/settingsBackup";

const copy = (weaponId: string, weapon: string, extra: Partial<InventoryWeapon> = {}): InventoryWeapon => ({
  weaponId,
  weapon,
  refinement: "1",
  level: "90",
  ...extra,
});

describe("weapon catalog", () => {
  it("lists every weapon once, with the type of its module folder", () => {
    const all = listAllWeapons();
    expect(new Set(all.map((weapon) => weapon.key)).size).toBe(all.length);
    expect(weaponMeta("Frostburn")).toMatchObject({ type: "Swords", rarity: 5 });
    // Listed with the swords upstream, but a gauntlet.
    expect(weaponMeta("GuardianGauntlets")?.type).toBe("Gauntlets");
    expect(characterWeaponType(allCharactersList, "Hiyuki")).toBe("Swords");
  });
});

describe("holders", () => {
  it("a link counts only while the character still uses that weapon", () => {
    const item = copy("w1", "Frostburn", { equippedBy: "Hiyuki" });
    expect(weaponHolder(item, { Hiyuki: { weapon: "Frostburn" } })).toBe("Hiyuki");
    expect(weaponHolder(item, { Hiyuki: { weapon: "EmeraldOfGenesis" } })).toBeNull();
    expect(weaponHolder(item, {})).toBeNull();
  });

  it("finds characters' weapons nobody owns a copy of yet", () => {
    const characters = {
      Hiyuki: { weapon: "Frostburn", weapons: { Frostburn: { refinement: "2", weaponLevel: "80" } } },
      Jinhsi: { weapon: "AgesOfHarvest" },
      Lucilla: {},
    };
    const missing = missingCharacterWeapons([copy("w1", "AgesOfHarvest", { equippedBy: "Jinhsi" })], characters);
    expect(missing).toEqual([{ weapon: "Frostburn", refinement: "2", level: "80", equippedBy: "Hiyuki" }]);
  });
});

describe("inventory weapons store", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("keeps identical copies, equips with rank and level, and moves a copy between characters", () => {
    const inventory = useInventoryStore();
    const characters = useCharacterStore();
    const a = inventory.addWeapon({ weapon: "Frostburn", refinement: "3", level: "90" });
    const b = inventory.addWeapon({ weapon: "Frostburn", refinement: "3", level: "90" });
    expect(inventory.weapons).toHaveLength(2);
    expect(a.weaponId).not.toBe(b.weaponId);

    inventory.equipWeapon(a.weaponId, "Hiyuki");
    expect(characters.characters.Hiyuki.weapon).toBe("Frostburn");
    expect(characters.characters.Hiyuki.weapons.Frostburn).toMatchObject({ refinement: "3", weaponLevel: "90" });
    expect(inventory.weaponHolders.get(a.weaponId)).toBe("Hiyuki");

    inventory.updateWeapon(a.weaponId, { refinement: "5" });
    expect(characters.characters.Hiyuki.weapons.Frostburn.refinement).toBe("5");

    // Equipping another copy frees the first.
    inventory.equipWeapon(b.weaponId, "Hiyuki");
    expect(inventory.weaponHolders.has(a.weaponId)).toBe(false);
    expect(inventory.weaponHolders.get(b.weaponId)).toBe("Hiyuki");

    inventory.removeWeapon(b.weaponId);
    expect(inventory.weapons.map((item: InventoryWeapon) => item.weaponId)).toEqual([a.weaponId]);
    expect(characters.characters.Hiyuki.weapon).toBe("Frostburn");
  });

  it("asks before moving a copy another character holds", async () => {
    const inventory = useInventoryStore();
    const item = inventory.addWeapon({ weapon: "Frostburn" });
    inventory.equipWeapon(item.weaponId, "Hiyuki");
    const { equipOwnedWeapon } = useWeaponEquip();
    const { confirmRequest, settle } = useConfirm();

    const declined = equipOwnedWeapon(item.weaponId, "Jinhsi");
    expect(confirmRequest.value?.title).toBe("Move weapon");
    settle(false);
    expect(await declined).toBe(false);
    expect(inventory.weaponHolders.get(item.weaponId)).toBe("Hiyuki");

    const accepted = equipOwnedWeapon(item.weaponId, "Jinhsi");
    settle(true);
    expect(await accepted).toBe(true);
    expect(inventory.weaponHolders.get(item.weaponId)).toBe("Jinhsi");
  });

  it("frees a deleted character's copy", () => {
    const inventory = useInventoryStore();
    const item = inventory.addWeapon({ weapon: "Frostburn" });
    inventory.equipWeapon(item.weaponId, "Hiyuki");
    useCharacterStore().deleteCharacter("Hiyuki");
    expect(inventory.weapons[0].equippedBy).toBeNull();
  });
});

describe("weapon data in backups", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  const backup = (inventory: Record<string, unknown>) =>
    JSON.stringify({
      meta: { version: "9", source: "WutheringTools" },
      data: {
        character: JSON.stringify({ characters: { Hiyuki: { weapon: "Frostburn" } }, activeCharacter: "Hiyuki", favoriteCharacters: [] }),
        inventory: JSON.stringify({ echoes: [], equipped: {}, echoPresets: [], equippedPresets: {}, ...inventory }),
        teamRotations: JSON.stringify({ teams: [] }),
      },
    });

  it("an old backup without weapons loads with none; weapons survive export and import", () => {
    applyImportedDatabase(backup({}));
    expect(useInventoryStore().weapons).toEqual([]);

    const weapons = [copy("w1", "Frostburn", { refinement: "2", equippedBy: "Hiyuki" }), copy("w2", "Frostburn", { refinement: "2" })];
    applyImportedDatabase(backup({ weapons }));
    expect(useInventoryStore().weapons).toEqual(weapons);
    // The persisted inventory (what a backup exports) carries them.
    expect(JSON.parse(JSON.stringify(useInventoryStore().$state)).weapons).toEqual(weapons);
    expect(useInventoryStore().weaponHolders.get("w1")).toBe("Hiyuki");
  });

  it("migration 2 adds the list once, and validation accepts identical copies but not bad entries", () => {
    const migrated = addWeaponList(JSON.stringify({ echoes: [] }));
    expect(JSON.parse(migrated).weapons).toEqual([]);
    expect(addWeaponList(migrated)).toBe(migrated);

    const two = [copy("w1", "Frostburn"), copy("w2", "Frostburn")];
    expect(checkInventoryState({ echoes: [], weapons: two }).ok).toBe(true);
    expect(checkInventoryState({ echoes: [] }).ok).toBe(true);
    expect(checkInventoryState({ echoes: [], weapons: [copy("w1", "A"), copy("w1", "B")] }).ok).toBe(false);
    expect(checkInventoryState({ echoes: [], weapons: [{ weaponId: "x" }] }).ok).toBe(false);
    expect(checkInventoryState({ echoes: [], weapons: "nope" }).ok).toBe(false);
  });
});
