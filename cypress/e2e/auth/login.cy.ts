// Upstream's private Discord sign-in (issue #763, ADR 0064) needs its server.
// Tacet Forge has none, so sign-in is off: there is no /login page, the app
// never asks /api/auth/session who is signed in, and the menus offer no Log
// out, even when that endpoint would answer "signed in".

const SIGNED_IN = {
  configured: true,
  loggedIn: true,
  user: { id: "42", name: "Rover" },
  grants: ["private"],
};

function stubSession(body: object) {
  cy.intercept("GET", "/api/auth/session", { statusCode: 200, body }).as("session");
}

function visit(path: string, ui: "v3" | "classic" = "v3") {
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.setItem(
        "settings",
        JSON.stringify(
          ui === "v3"
            ? { config: {}, labs: { liveResultBar: { isEnabled: true } } }
            : { config: { useClassicUi: true }, labs: {} },
        ),
      );
    },
  });
}

describe("Sign-in (off in Tacet Forge)", () => {
  it("has no /login page", () => {
    stubSession({ configured: true, loggedIn: false });
    visit("/login");
    cy.get("[data-test-nav-logo]").should("exist");
    cy.get("[data-test-login-discord]").should("not.exist");
    cy.get("[data-test-login-not-configured]").should("not.exist");
  });

  it("never asks who is signed in, and has no Log out in the v3 menu", () => {
    stubSession(SIGNED_IN);
    visit("/");
    cy.get("[data-test-nav-logo]").should("exist");
    cy.get("[data-test-options-menu]").click();
    cy.get("[data-test-options-menu-v3]").should("be.visible");
    cy.get("[data-test-options-logout]").should("not.exist");
    cy.get("@session.all").should("have.length", 0);
  });

  it("has no Log out in the classic menu either", () => {
    stubSession(SIGNED_IN);
    visit("/", "classic");
    cy.get("[data-test-options-menu]").click();
    cy.get("[data-test-options-logout]").should("not.exist");
    cy.get("@session.all").should("have.length", 0);
  });
});
