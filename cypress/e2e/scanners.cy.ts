// The Scanners page (ADR 0045). Tacet Forge: Wavescan and the in-browser
// screen/video scanner are off (src/utils/forkFeatures.ts), so the page offers
// only the Discord build card import, which opens the importer in the inventory.
describe("Scanners page", () => {
  it("lists only the build card option and jumps to it", () => {
    cy.visit("/scanners");
    cy.get("[data-test-scanners-option]").should("have.length", 1);
    cy.get('[data-test-scanners-option="build-card"]').click();
    cy.get('[data-test-scanners-section="build-card"]').should(($el) => {
      const top = $el[0].getBoundingClientRect().top;
      expect(top).to.be.lessThan(200);
    });
    cy.get('[data-test-scanners-section="privacy"]').should("contain.text", "never uploaded");
  });

  it("shows no Wavescan or in-browser scanner sections", () => {
    cy.visit("/scanners");
    cy.get('[data-test-scanners-section="wavescan"]').should("not.exist");
    cy.get('[data-test-scanners-section="browser"]').should("not.exist");
    cy.get("[data-test-scanners-open-scanner]").should("not.exist");
  });

  it("opens the build card importer in the inventory", () => {
    cy.visit("/scanners");
    cy.get("[data-test-scanners-open-importer]").click();
    cy.location("pathname").should("eq", "/inventory");
    cy.get("dialog[open]").should("contain.text", "/create");
    cy.location("search").should("eq", "");
  });
});
