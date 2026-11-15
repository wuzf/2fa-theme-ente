import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Window } from "happy-dom";
import { mount } from "../src/theme.js";
import { languages } from "../src/i18n.js";
import { createSyntheticSdk } from "../dev/synthetic-sdk.js";

const hostRoot = process.env.HOST_ROOT;
const integration = hostRoot ? test : test.skip;

function fixture(t, setup = () => {}) {
  const window = new Window({ url: "https://ente.test/" });
  const root = window.document.createElement("div");
  window.document.body.append(root);
  const mock = createSyntheticSdk();
  mock.sdk.identity.mode = "live";
  setup(mock);
  mock.emit();
  const app = mount({ root, sdk: mock.sdk, appearance: { settings: {} } });
  root.querySelector('[data-action="route"][data-value="more"]').click();
  t.after(async () => {
    app.unmount();
    await window.happyDOM.abort();
  });
  return { root, mock };
}
// The menu in reading order: each section's toggle value with its entries,
// the colour scheme as "scheme"; About and the session are rows without one.
function menu(root) {
  return [...root.querySelector(".ente-management-groups").children]
    .filter((block) => !block.hidden)
    .map((block) => [
      block.matches(".ente-management-about")
        ? "about"
        : block.matches(".ente-management-session")
          ? "session"
          : block.querySelector(".ente-group-toggle").dataset.value,
      [...block.querySelectorAll("button:not(.ente-group-toggle)")].map(
        (node) => node.dataset.value || node.dataset.action,
      ),
    ]);
}
// Each section heading with the names of the entries under it.
function headings(root) {
  return [...root.querySelectorAll(".ente-group-toggle")].map((toggle) => [
    toggle.textContent,
    [
      ...toggle
        .closest(".ente-management-group")
        .querySelectorAll(".ente-management-list > button"),
    ].map(
      (node) =>
        node.querySelector(":scope > span")?.textContent ?? node.textContent,
    ),
  ]);
}
function assertHeadingsDiffer(root, language) {
  for (const [heading, items] of headings(root)) {
    assert.ok(items.length, language + ": " + heading + " lists entries");
    assert.ok(
      !items.includes(heading),
      `${language}: "${heading}" repeats an entry (${items.join(", ")})`,
    );
  }
}

test("the menu follows the sections of Ente Auth's settings, then About, signing out last", (t) => {
  const { root } = fixture(t);
  assert.deepEqual(menu(root), [
    ["data", ["scan-import", "account-add", "import", "export", "backup"]],
    ["security", ["settings:security", "settings:custom-code"]],
    ["appearance", ["scheme", "appearance"]],
    [
      "general",
      ["settings:preferences", "settings:sync", "tools", "quick-otp"],
    ],
    ["support", ["extension"]],
    ["about", ["settings:about"]],
    ["session", ["logout"]],
  ]);
  // About is a row of its own: there is no section around it to open.
  assert.equal(
    root.querySelector('.ente-group-toggle[data-value="about"]'),
    null,
  );
});

test("installing joins Support, an unknown action joins General, and no two entries share a name", (t) => {
  const { root, mock } = fixture(t);
  mock.state.host.installAvailable = true;
  mock.sdk.host.listActions().push({
    actionId: "future-action",
    labelKey: "futureAction",
    enabled: true,
    request: { kind: "future-action" },
  });
  mock.emit();
  const sections = Object.fromEntries(menu(root));
  assert.deepEqual(sections.support, ["extension", "pwa-install"]);
  assert.equal(sections.general.at(-1), "future-action");
  assert.deepEqual(menu(root).slice(-2), [
    ["about", ["settings:about"]],
    ["session", ["logout"]],
  ]);
  const entries = [...root.querySelectorAll(".ente-feature")].map(
    (node) => node.dataset.value,
  );
  assert.equal(entries.at(-1), "logout");
  assert.equal(entries.filter((id) => id === "extension").length, 1);
  const labels = [
    ...root.querySelectorAll(".ente-feature > span"),
    ...root.querySelectorAll(".ente-management-list > .ente-button"),
  ].map((node) => node.textContent);
  assert.equal(new Set(labels).size, labels.length, labels.join(" | "));
});

test("signing in is the last row when signed out", (t) => {
  const { root } = fixture(t, (mock) => {
    mock.state.session.state = "logged-out";
  });
  assert.deepEqual(menu(root).at(-1), ["session", ["login"]]);
  const entries = [...root.querySelectorAll(".ente-feature")].map(
    (node) => node.dataset.value,
  );
  assert.equal(entries.at(-1), "login");
  assert.equal(entries.includes("logout"), false);
});

test("no section heading repeats one of its entries", (t) => {
  const { root } = fixture(t);
  assertHeadingsDiffer(root, "synthetic en");
});

integration(
  "with the host's own labels, no section heading repeats one of its entries in any language",
  async (t) => {
    const { createRuntimeFixture } = await import(
      pathToFileURL(resolve(hostRoot, "tests/helpers/theme-runtime.js")).href
    );
    const h = await createRuntimeFixture({
      accountDOM: false,
      fetch: async () => Response.json([]),
    });
    const runtime = h.getThemeRuntime();
    h.replaceSecretRecords([], { source: "server", accessVerified: true });
    const root = h.document.createElement("div");
    h.document.body.append(root);
    const app = mount({ root, sdk: runtime.sdk, appearance: { settings: {} } });
    t.after(async () => {
      app.unmount();
      await h.dispose();
    });
    const checked = [];
    for (const [language] of languages.filter(([id]) => id !== "auto")) {
      await runtime.sdk.preferences.set({ language });
      assert.equal(root.querySelector(".ente-theme").lang, language);
      assertHeadingsDiffer(root, language);
      checked.push(language);
    }
    assert.equal(checked.length, 15);
    assert.ok(checked.includes("en") && checked.includes("zh-CN"));
  },
);
