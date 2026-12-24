// Tacet Forge: with Wavescan and the in-browser scanner off, the Guides hub
// doesn't link to their guides or sections (src/i18n/guides/index.ts).
import { describe, it, expect } from "vitest";
import { useGuideText } from "../../src/i18n/guides";
import { SCANNER_ENABLED } from "../../src/utils/forkFeatures";

describe("Guides hub without the scanner", () => {
  it("leaves out the Wavescan and scan-echoes links, and keeps the rest", () => {
    expect(SCANNER_ENABLED).toBe(false);
    const links = useGuideText().hubEntries.value.map((entry) => entry.to);
    expect(links.some((to) => to.startsWith("/scanners#wavescan"))).toBe(false);
    expect(links.some((to) => to.startsWith("/info/guides/scan-echoes"))).toBe(false);
    expect(links).toContain("/info/guides/best-loadout#slow");
    expect(links).toContain("/scanners");
  });
});
