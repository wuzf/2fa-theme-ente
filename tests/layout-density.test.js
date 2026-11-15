import { test } from "node:test";
import assert from "node:assert/strict";
import { Window } from "happy-dom";
import { readFile } from "node:fs/promises";
import { mount } from "../src/theme.js";
import { createSyntheticSdk } from "../dev/synthetic-sdk.js";

async function fixture(t, { settings = {}, setup = () => {} } = {}) {
  const window = new Window({
    url: "https://ente.test/",
    width: 1440,
    height: 900,
  });
  for (const path of ["tokens", "components", "application", "ente-auth"]) {
    const style = window.document.createElement("style");
    style.textContent = await readFile(
      new URL(`../src/styles/${path}.css`, import.meta.url),
      "utf8",
    );
    window.document.head.append(style);
  }
  const root = window.document.createElement("div");
  window.document.body.append(root);
  const mock = createSyntheticSdk();
  setup(mock);
  mock.emit();
  const app = mount({ root, sdk: mock.sdk, appearance: { settings } });
  t.after(async () => {
    app.unmount();
    await window.happyDOM.abort();
  });
  const style = (selector) =>
    window.getComputedStyle(root.querySelector(selector));
  return { window, root, mock, style };
}

function groupedServices(mock) {
  const template = mock.state.library.accounts[0];
  const plan = [
    ["eu.org", 2],
    ["GoDaddy", 2],
    ["Google", 6],
  ];
  let index = 0;
  mock.state.library.accounts = plan.flatMap(([label, count]) =>
    Array.from({ length: count }, () => ({
      ...structuredClone(template),
      ref: { id: `account-${index++}`, generation: 1 },
      service: { label, groupId: label },
    })),
  );
  mock.sdk.view.setMode("grouped");
}

test("compact cards keep their look and lose air", async (t) => {
  const comfortable = await fixture(t, {
    settings: { density: "comfortable" },
  });
  const compact = await fixture(t, { settings: { density: "compact" } });
  const card = (h) => h.style(".ente-card");
  assert.equal(card(comfortable).paddingTop, "34px");
  assert.ok(
    parseFloat(card(compact).paddingTop) <= 18,
    card(compact).paddingTop,
  );
  assert.ok(
    parseFloat(card(compact).paddingBottom) <
      parseFloat(card(comfortable).paddingBottom),
  );
});

test("groups smaller than a row span only their own cards", async (t) => {
  const h = await fixture(t, { setup: groupedServices });
  const list = h.root.querySelector(".ente-groups");
  assert.equal(h.style(".ente-groups").display, "grid");
  assert.equal(h.style(".ente-group").gridTemplateColumns, "subgrid");
  // happy-dom does not lay out grids: report four resolved columns.
  const computed = h.window.getComputedStyle.bind(h.window);
  h.window.getComputedStyle = (node) =>
    node === list
      ? { gridTemplateColumns: "326px 326px 326px 326px" }
      : computed(node);
  h.window.dispatchEvent(new h.window.Event("resize"));
  const spans = Object.fromEntries(
    [...list.querySelectorAll(".ente-group")].map((group) => [
      group.querySelector(".ente-group-title").textContent,
      group.style.gridColumn,
    ]),
  );
  assert.deepEqual(spans, {
    "eu.org": "span 2",
    GoDaddy: "span 2",
    Google: "",
  });
});

test("the mouse wheel scrolls the service chips sideways, then the page", async (t) => {
  const h = await fixture(t);
  const nav = h.root.querySelector(".ente-service-nav");
  Object.defineProperty(nav, "scrollWidth", { value: 1000 });
  Object.defineProperty(nav, "clientWidth", { value: 400 });
  const wheel = (deltaY) =>
    nav.dispatchEvent(
      new h.window.WheelEvent("wheel", {
        deltaY,
        bubbles: true,
        cancelable: true,
      }),
    );
  assert.equal(wheel(300), false, "the first turn is taken by the chips");
  assert.equal(nav.scrollLeft, 300);
  assert.equal(nav.dataset.fadeStart, "true");
  assert.equal(nav.dataset.fadeEnd, "true");
  wheel(400);
  assert.equal(nav.scrollLeft, 600);
  assert.equal(nav.dataset.fadeEnd, "false");
  assert.equal(wheel(100), true, "at the end the page scrolls");
  assert.equal(
    nav.dispatchEvent(
      new h.window.WheelEvent("wheel", {
        deltaX: 50,
        deltaY: 10,
        bubbles: true,
        cancelable: true,
      }),
    ),
    true,
    "a sideways gesture is left to the browser",
  );
});
