import { test } from "node:test";
import assert from "node:assert/strict";
import { Window } from "happy-dom";
import { mount } from "../src/theme.js";
import { createSyntheticSdk } from "../dev/synthetic-sdk.js";

function fixture(t, configure = () => {}) {
  const window = new Window({ url: "https://add-menu.test/" });
  window.happyDOM.setViewport({ width: 390, height: 844 });
  const root = window.document.createElement("div");
  window.document.body.append(root);
  const mock = createSyntheticSdk();
  configure(mock);
  mock.emit();
  const app = mount({ root, sdk: mock.sdk, appearance: { settings: {} } });
  t.after(async () => {
    app.unmount();
    await window.happyDOM.abort();
  });
  const fab = root.querySelector("#ente-add-button");
  const menu = root.querySelector(".ente-add-menu");
  const scrim = root.querySelector(".ente-add-scrim");
  const items = () =>
    [...menu.querySelectorAll('[role="menuitem"]')].filter(
      (item) => !item.hidden,
    );
  const opened = () =>
    mock.calls
      .filter((call) => call.method === "host.open")
      .map((call) => call.value.request.kind);
  const key = (target, name) =>
    target.dispatchEvent(
      new window.KeyboardEvent("keydown", {
        key: name,
        bubbles: true,
        cancelable: true,
      }),
    );
  return { window, root, mock, fab, menu, scrim, items, opened, key };
}

test("the plus opens the ways to add an account instead of the scanner", (t) => {
  const h = fixture(t);
  assert.equal(h.fab.getAttribute("aria-haspopup"), "menu");
  assert.equal(h.menu.hidden, true);
  h.fab.click();
  assert.equal(h.menu.hidden, false);
  assert.equal(h.scrim.hidden, false);
  assert.equal(h.fab.getAttribute("aria-expanded"), "true");
  assert.deepEqual(h.opened(), [], "nothing opens until a way is chosen");
  // Scanning sits next to the button, as in Ente; the host's own labels.
  assert.deepEqual(
    h.items().map((item) => [item.dataset.value, item.textContent]),
    [
      ["scan-import", "Scan QR code"],
      ["account-add", "Add manually"],
      ["import", "Import"],
    ],
  );
  for (const item of h.items())
    assert.ok(item.querySelector(".ente-add-icon svg"), item.dataset.value);
});

test("choosing a way opens it, closes the menu and returns focus to the plus", (t) => {
  for (const kind of ["scan-import", "account-add", "import"]) {
    const h = fixture(t);
    h.fab.click();
    h.menu.querySelector(`[data-value="${kind}"]`).click();
    assert.deepEqual(h.opened(), [kind]);
    assert.equal(h.menu.hidden, true);
    assert.equal(h.scrim.hidden, true);
    assert.equal(h.fab.getAttribute("aria-expanded"), "false");
    const open = h.mock.calls.find((call) => call.method === "host.open");
    assert.equal(open.value.options.returnFocus, h.fab);
  }
});

test("the plus, the backdrop and Escape close the menu", (t) => {
  const h = fixture(t);
  h.fab.click();
  h.fab.click();
  assert.equal(h.menu.hidden, true, "the cross closes it");
  h.fab.click();
  h.scrim.dispatchEvent(
    new h.window.PointerEvent("pointerdown", { bubbles: true }),
  );
  assert.equal(h.menu.hidden, true, "the backdrop closes it");
  h.fab.click();
  h.key(h.items()[0], "Escape");
  assert.equal(h.menu.hidden, true, "Escape closes it");
  assert.equal(h.window.document.activeElement, h.fab);
  assert.deepEqual(h.opened(), []);
});

test("from the keyboard the first way gets focus and the arrows move through the rest", (t) => {
  const h = fixture(t);
  // The button sits in the lower right (390 × 844), so the list opens above it.
  h.fab.getBoundingClientRect = () => ({
    left: 312,
    top: 766,
    right: 372,
    bottom: 826,
    width: 60,
    height: 60,
  });
  h.fab.dispatchEvent(
    new h.window.MouseEvent("click", { bubbles: true, detail: 0 }),
  );
  assert.equal(h.menu.dataset.vertical, "up");
  assert.equal(h.menu.dataset.side, "right");
  const [scan, manual, batch] = h.items();
  assert.equal(h.window.document.activeElement, scan);
  h.key(scan, "ArrowUp");
  assert.equal(h.window.document.activeElement, manual);
  h.key(manual, "ArrowUp");
  assert.equal(h.window.document.activeElement, batch);
  h.key(batch, "ArrowDown");
  assert.equal(h.window.document.activeElement, manual);
});

test("a way that is not available is disabled, and the plus only when none is", (t) => {
  const one = fixture(t, (mock) => {
    const scan = mock.sdk.host
      .listActions()
      .find((action) => action.actionId === "scan-import");
    scan.enabled = false;
    scan.reason = "unavailable";
  });
  assert.equal(one.fab.disabled, false);
  one.fab.click();
  assert.equal(
    one.menu.querySelector('[data-value="scan-import"]').disabled,
    true,
  );
  assert.equal(
    one.menu.querySelector('[data-value="account-add"]').disabled,
    false,
  );

  const none = fixture(t, (mock) => {
    for (const action of mock.sdk.host.listActions())
      if (["scan-import", "account-add", "import"].includes(action.actionId))
        action.enabled = false;
  });
  assert.equal(none.fab.disabled, true);
  none.fab.click();
  assert.equal(none.menu.hidden, true);
});

test("the menu opens below and to the right of a button dragged to the top left", (t) => {
  const h = fixture(t);
  h.fab.style.left = "8px";
  h.fab.style.top = "120px";
  h.fab.getBoundingClientRect = () => ({
    left: 8,
    top: 120,
    right: 68,
    bottom: 180,
    width: 60,
    height: 60,
  });
  h.fab.click();
  assert.equal(h.menu.dataset.vertical, "down");
  assert.equal(h.menu.dataset.side, "left");
  assert.equal(h.menu.style.getPropertyValue("--ente-add-y"), "196px");
  assert.equal(h.menu.style.getPropertyValue("--ente-add-x"), "12px");
});
