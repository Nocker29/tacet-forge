import { describe, it, expect, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { render, fireEvent } from "@testing-library/vue";
import {
  listWeaponCandidates,
  mergeWeaponResults,
  readWeaponSearchSettings,
  weaponPassiveUpdates,
  weaponRuns,
} from "../../src/optimizer/weaponOptimizer";
import { allCharactersList } from "../../src/characters/characters";
import OptimizerWorkspaceWeapons from "../../src/components/optimizerWorkspace/OptimizerWorkspaceWeapons.vue";
import { useCharacterStore } from "../../src/stores/character";
import { useInventoryStore } from "../../src/stores/inventory";

const item = (weaponId: string, weapon: string, extra: Record<string, unknown> = {}) => ({
  weaponId,
  weapon,
  refinement: "1",
  level: "90",
  equippedBy: null,
  ...extra,
});

const characters = {
  Hiyuki: { weapon: "Frostburn", weapons: { Frostburn: { refinement: "1", weaponLevel: "90" } } },
  Changli: { weapon: "EmeraldOfGenesis" },
};
const items = [
  item("a", "Frostburn", { equippedBy: "Hiyuki" }),
  item("b", "Frostburn"), // identical free copy
  item("c", "EmeraldOfGenesis", { equippedBy: "Changli" }), // another character holds it
  item("d", "Lumingloss", { refinement: "5" }),
  item("e", "Lumingloss", { refinement: "1" }), // same weapon, other rank: its own copy
  item("f", "AgesOfHarvest"), // a broadblade: not for Hiyuki
];

describe("weapon search", () => {
  it("is off by default and reads saved choices", () => {
    expect(readWeaponSearchSettings({})).toEqual({ include: false, choices: {}, passives: "auto" });
    expect(
      readWeaponSearchSettings({ optimizer: { weaponSearch: { include: true, choices: { c: true, x: "no" }, passives: "max" } } }),
    ).toEqual({ include: true, choices: { c: true }, passives: "max" });
  });

  it("lists every copy of the character's type, leaving out copies other characters hold", () => {
    const candidates = listWeaponCandidates(items as never, characters, allCharactersList, "Hiyuki", {});
    expect(candidates.map((candidate) => [candidate.item.weaponId, candidate.included])).toEqual([
      ["c", false],
      ["a", true],
      ["b", true],
      ["d", true],
      ["e", true],
    ]);
    const chosen = listWeaponCandidates(items as never, characters, allCharactersList, "Hiyuki", { c: true, d: false });
    expect(chosen.find((candidate) => candidate.item.weaponId === "c")?.included).toBe(true);
    expect(chosen.find((candidate) => candidate.item.weaponId === "d")?.included).toBe(false);
  });

  it("searches the equipped weapon first and identical copies once", () => {
    const candidates = listWeaponCandidates(items as never, characters, allCharactersList, "Hiyuki", {});
    const runs = weaponRuns(characters.Hiyuki, candidates, "Hiyuki");
    expect(runs.map((run) => [run.weapon, run.refinement, run.weaponId, run.isCurrent])).toEqual([
      ["Frostburn", "1", "a", true],
      ["Lumingloss", "5", "d", false],
      ["Lumingloss", "1", "e", false],
    ]);
  });

  it("ranks all weapons' results together and keeps their ids apart", () => {
    const [current, other] = weaponRuns(
      characters.Hiyuki,
      listWeaponCandidates(items as never, characters, allCharactersList, "Hiyuki", {}),
      "Hiyuki",
    );
    const merged = mergeWeaponResults(
      [
        { run: current, results: [{ id: "x", targetValue: 10 }, { id: "y", targetValue: 5 }] },
        { run: other, results: [{ id: "x", targetValue: 8 }], passiveUpdates: { P: { isEnabled: true } } },
      ],
      2,
    );
    expect(merged.map((result) => [result.targetValue, result.weapon.weapon])).toEqual([
      [10, "Frostburn"],
      [8, "Lumingloss"],
    ]);
    expect(merged[0].id).not.toBe(merged[1].id);
    expect(merged[1].weapon.passiveUpdates).toEqual({ P: { isEnabled: true } });
  });

  it("passives: the equipped weapon keeps its settings on auto; others go to max, or off", async () => {
    const [current, other] = weaponRuns(
      characters.Hiyuki,
      listWeaponCandidates(items as never, characters, allCharactersList, "Hiyuki", {}),
      "Hiyuki",
    );
    expect(await weaponPassiveUpdates(current, characters.Hiyuki, "auto")).toBeNull();
    const max = await weaponPassiveUpdates(other, characters.Hiyuki, "auto");
    expect(Object.values(max ?? {}).every((entry) => entry.isEnabled)).toBe(true);
    const off = await weaponPassiveUpdates(other, characters.Hiyuki, "off");
    expect(Object.values(off ?? {}).every((entry) => !entry.isEnabled)).toBe(true);
    // A weapon the character already set passives for keeps them on auto.
    const keys = Object.keys(max ?? {});
    expect(await weaponPassiveUpdates(other, { weaponPassives: { [keys[0]]: { isEnabled: false } } }, "auto")).toBeNull();
  });
});

describe("Optimizer weapon tile", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    document.body.innerHTML = "";
  });

  it("turns the search on and toggles copies, remembering only changes from the default", async () => {
    const characterStore = useCharacterStore();
    characterStore.setCharacterData("Hiyuki", characters.Hiyuki);
    characterStore.setCharacterData("Changli", characters.Changli);
    const inventory = useInventoryStore();
    for (const entry of items) inventory.weapons.push({ ...entry });

    const { container, findByText } = render(OptimizerWorkspaceWeapons, { props: { character: "Hiyuki" } });
    expect(await findByText("Frostburn")).toBeTruthy();
    await fireEvent.click(container.querySelector("[data-test-optimizer-workspace-weapons-include]")!);
    expect(characterStore.characters.Hiyuki.optimizer.weaponSearch.include).toBe(true);
    expect(container.querySelector("[data-test-optimizer-workspace-weapons-count]")!.textContent).toContain("4 of 5 included");

    // The modal grid: Changli's copy starts excluded; clicking includes it.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
    await fireEvent.click(container.querySelector("[data-test-optimizer-workspace-weapons-choose]")!);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const choice = (id: string) => document.querySelector<HTMLButtonElement>(`[data-test-optimizer-workspace-weapon-choice="${id}"]`)!;
    expect(document.querySelectorAll("[data-test-optimizer-workspace-weapon-choice]")).toHaveLength(5);
    expect(choice("c").getAttribute("aria-pressed")).toBe("false");
    expect(choice("c").textContent).toContain("on Changli");
    await fireEvent.click(choice("c"));
    expect(characterStore.characters.Hiyuki.optimizer.weaponSearch.choices).toEqual({ c: true });
    expect(choice("c").getAttribute("aria-pressed")).toBe("true");
    await fireEvent.click(choice("c"));
    expect(characterStore.characters.Hiyuki.optimizer.weaponSearch.choices).toEqual({});
  });
});
