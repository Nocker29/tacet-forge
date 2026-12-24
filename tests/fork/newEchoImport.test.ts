// Tacet Forge: echo lists exported by scanners in Wuthering Tools format must
// import the 4.0 sets and echoes, and "Jué" whichever Unicode form the
// exporter wrote (NFC é, or e + combining accent).
import { describe, it, expect, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { applyImportedDatabase, importEchoesFromRaw } from "../../src/utils/settingsBackup";
import { useInventoryStore } from "../../src/stores/inventory";
import { getEchoData } from "../../src/echoes/index";
import { echoSetLabelMap } from "../../src/echoes/stats";

const subs = {
  echoSubStatsType1: "CritRate", echoSubStatsValue1: 8.1,
  echoSubStatsType2: "CritDMG", echoSubStatsValue2: 16.2,
  echoSubStatsType3: "ATK", echoSubStatsValue3: 9.4,
  echoSubStatsType4: "ATK_FLAT", echoSubStatsValue4: 40,
  echoSubStatsType5: null, echoSubStatsValue5: null,
};
const echo = (key: string, set: string, type: number, stat: string) => ({ echo: key, echoSet: set, type, rank: 5, stat, ...subs });

describe("importing a WT-format export with the 4.0 sets and echoes", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("knows the new sets and echoes", () => {
    expect(echoSetLabelMap).toMatchObject({ VowforTomorrow: "Vow for Tomorrow", ThornsofAmbition: "Thorns of Ambition" });
    for (const key of ["Ceto", "Polemos", "ReminiscenceSatoris", "IbarV2Laser", "MirabelleMbd01", "Jué"]) {
      expect(getEchoData(key)?.key, key).toBe(key);
    }
  });

  it("imports them, with Jué in NFC and in NFD form, as the app's own keys", async () => {
    const list = [
      echo("ReminiscenceSatoris", "VowforTomorrow", 4, "CritDMG"),
      echo("Ceto", "VowforTomorrow", 4, "CritRate"),
      echo("Polemos", "ThornsofAmbition", 4, "CritRate"),
      echo("IbarV2Blast", "ThornsofAmbition", 3, "ATK"),
      echo("MirabelleMbd01", "ThornsofAmbition", 1, "ATK"),
      echo("Jué".normalize("NFC"), "CelestialLight", 4, "CritRate"),
      echo("Jué".normalize("NFD"), "CelestialLight", 4, "CritDMG"),
    ];
    const result = await importEchoesFromRaw(JSON.stringify(list), useInventoryStore());
    expect(result).toMatchObject({ imported: 7, invalid: 0, skipped: 0 });
    const saved = useInventoryStore().echoes as Array<{ echo: string; echoSet: string }>;
    // Every saved key is one the app knows (NFD normalised to the app's NFC key).
    for (const entry of saved) expect(getEchoData(entry.echo)?.key, entry.echo).toBe(entry.echo);
    expect(saved.filter((entry) => entry.echo === "Jué")).toHaveLength(2);
  });

  it("an NFD copy of an echo counts as a duplicate of the NFC one", async () => {
    const inventory = useInventoryStore();
    await importEchoesFromRaw(JSON.stringify([echo("Jué".normalize("NFC"), "CelestialLight", 4, "CritRate")]), inventory);
    let asked = 0;
    await importEchoesFromRaw(JSON.stringify([echo("Jué".normalize("NFD"), "CelestialLight", 4, "CritRate")]), inventory, async () => {
      asked++;
      return "skip";
    });
    expect(asked).toBe(1);
    expect(inventory.echoes).toHaveLength(1);
  });

  it("a backup with an NFD key is stored with the app's key", () => {
    const backup = {
      meta: { version: "9", source: "WutheringTools" },
      data: {
        character: JSON.stringify({ characters: {}, activeCharacter: "", favoriteCharacters: [] }),
        inventory: JSON.stringify({
          echoes: [{ echoId: "j1", ...echo("Jué".normalize("NFD"), "CelestialLight", 4, "CritRate") }],
          equipped: {},
          echoPresets: [],
          equippedPresets: {},
        }),
        teamRotations: JSON.stringify({ teams: [] }),
      },
    };
    applyImportedDatabase(JSON.stringify(backup));
    expect((useInventoryStore().echoes as Array<{ echo: string }>)[0].echo).toBe("Jué".normalize("NFC"));
  });
});
