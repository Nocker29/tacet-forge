// The in-app echo scanner (ADR 0032). Tacet Forge: it's off
// (src/utils/forkFeatures.ts), so the inventory has no "Scan echoes" button,
// lab or not; the build card import stays.
describe("Scan echoes in the inventory", () => {
  it("has no scanner button, with or without labs", () => {
    cy.visit("/inventory", {
      onBeforeLoad(win) {
        win.localStorage.setItem("settings", JSON.stringify({ config: {}, labs: {} }));
      },
    });
    cy.get("[data-test-inventory-empty-state], [data-test-inventory-echoes]").should("exist");
    cy.get("[data-test-inventory-scan-echoes]").should("not.exist");
  });
});
