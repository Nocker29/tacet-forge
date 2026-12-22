import { describe, it, expect, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { render, fireEvent, screen } from "@testing-library/vue";
import "@testing-library/jest-dom";
import InventoryWeaponsBrowser from "../../src/components/InventoryWeaponsBrowser.vue";
import { useInventoryStore } from "../../src/stores/inventory";
import { useCharacterStore } from "../../src/stores/character";
import { useConfirm } from "../../src/composables/useConfirm";

describe("Inventory → Weapons", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    document.body.innerHTML = "";
  });

  it("starts empty, adds your characters' weapons, and puts a copy on a character", async () => {
    const characters = useCharacterStore();
    characters.setCharacterData("Hiyuki", { weapon: "Frostburn", weapons: { Frostburn: { refinement: "2" } } });
    characters.setCharacterData("Jiyan", { weapon: "VerdantSummit" });
    const inventory = useInventoryStore();
    const { container } = render(InventoryWeaponsBrowser);
    expect(container.querySelector("[data-test-inventory-weapons-empty]")).toBeTruthy();

    await fireEvent.click(container.querySelector("[data-test-inventory-weapons-add-from-characters]")!);
    expect(inventory.weapons.map((item: { weapon: string }) => item.weapon).sort()).toEqual(["Frostburn", "VerdantSummit"]);
    expect(await screen.findByText("On Hiyuki")).toBeInTheDocument();
    expect(inventory.weapons.find((item: { weapon: string }) => item.weapon === "Frostburn").refinement).toBe("2");

    // A second, free copy can go on another sword user.
    inventory.addWeapon({ weapon: "Frostburn", refinement: "1" });
    characters.setCharacterData("Changli", { characterLevel: "90" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const select = container.querySelector<HTMLSelectElement>("[data-test-inventory-weapon-equip]")!;
    expect([...select.options].map((option) => option.value)).toContain("Changli");
    // Only characters who can use a sword are offered.
    expect([...select.options].map((option) => option.value)).not.toContain("Jiyan");
    await fireEvent.update(select, "Changli");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(characters.characters.Changli.weapon).toBe("Frostburn");
  });

  it("removes a copy after asking", async () => {
    const inventory = useInventoryStore();
    inventory.addWeapon({ weapon: "Frostburn" });
    const { container } = render(InventoryWeaponsBrowser);
    await fireEvent.click(container.querySelector("[data-test-inventory-weapon-remove]")!);
    const { confirmRequest, settle } = useConfirm();
    expect(confirmRequest.value?.title).toBe("Remove weapon");
    settle(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(inventory.weapons).toHaveLength(0);
  });
});
