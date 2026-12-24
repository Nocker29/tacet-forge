// Upstream's private build assistant (issue #766, ADR 0065) runs on its server
// and needs its Discord sign-in. Tacet Forge has neither, so the assistant is
// never offered: no rail button, phone header button or menu item, even when
// /api/auth/session would answer "signed in with access", because the app
// never asks.

const SIGNED_IN_WITH_ACCESS = {
  configured: true,
  loggedIn: true,
  user: { id: "42", name: "Rover" },
  grants: ["private"],
};

function visit(path: string, ui: "v3" | "classic" = "v3", viewport: "desktop" | "phone" = "desktop") {
  if (viewport === "phone") cy.viewport(390, 844);
  cy.intercept("GET", "/api/auth/session", { statusCode: 200, body: SIGNED_IN_WITH_ACCESS }).as("session");
  cy.intercept("POST", "/api/agent/chat", { statusCode: 500 }).as("chat");
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.setItem(
        "settings",
        JSON.stringify(ui === "v3" ? { config: {}, labs: {} } : { config: { useClassicUi: true }, labs: {} }),
      );
    },
  });
}

describe("Build assistant (off in Tacet Forge)", () => {
  it("isn't in the rail or the menu, and nothing is asked of the server", () => {
    visit("/");
    cy.get("[data-test-nav-logo]").should("exist");
    cy.get("[data-test-nav-agent]").should("not.exist");
    cy.get("[data-test-options-menu]").click();
    cy.get("[data-test-options-agent]").should("not.exist");
    cy.get("@session.all").should("have.length", 0);
    cy.get("@chat.all").should("have.length", 0);
  });

  it("isn't in the phone header or the classic UI", () => {
    visit("/", "v3", "phone");
    cy.get("[data-test-nav-agent-phone]").should("not.exist");
    visit("/", "classic");
    cy.get("[data-test-nav-agent]").should("not.exist");
    cy.get("@session.all").should("have.length", 0);
  });
});
