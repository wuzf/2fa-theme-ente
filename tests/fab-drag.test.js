import { test } from "node:test";
import assert from "node:assert/strict";
import { Window } from "happy-dom";
import { mount } from "../src/theme.js";
import { createSyntheticSdk } from "../dev/synthetic-sdk.js";

const storageKey = "2fa-theme:ente-for-2fa:fab-position";

function fixture(t, window = new Window({ url: "https://fab-drag.test/" })) {
  window.happyDOM.setViewport({ width: 1024, height: 768 });
  const root = window.document.createElement("div");
  window.document.body.append(root);
  const mock = createSyntheticSdk();
  mock.emit();
  const app = mount({ root, sdk: mock.sdk, appearance: { settings: {} } });
  t.after(() => app.unmount());
  const fab = root.querySelector("#ente-add-button");
  assert.ok(fab, "add button");
  const menu = root.querySelector(".ente-add-menu");
  const scans = () =>
    mock.calls.filter((call) => call.value?.request?.kind === "scan-import")
      .length;
  const pointer = (type, x, y) =>
    fab.dispatchEvent(
      new window.PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        button: 0,
        clientX: x,
        clientY: y,
      }),
    );
  return { window, root, app, fab, menu, scans, pointer };
}

test("the add button stays in the stylesheet's corner until it is dragged", (t) => {
  const window = new Window({ url: "https://fab-drag.test/" });
  t.after(() => window.happyDOM.abort());
  const h = fixture(t, window);
  assert.equal(h.fab.style.left, "");
  assert.equal(h.fab.style.top, "");
  assert.equal(window.localStorage.getItem(storageKey), null);
  // A press without movement is a normal click that opens the menu.
  h.pointer("pointerdown", 900, 700);
  h.pointer("pointerup", 902, 701);
  h.fab.click();
  assert.equal(h.menu.hidden, false);
  assert.equal(h.scans(), 0);
  assert.equal(h.fab.style.left, "");
});

test("dragging moves and remembers the add button without opening its menu", (t) => {
  const window = new Window({ url: "https://fab-drag.test/" });
  t.after(() => window.happyDOM.abort());
  const h = fixture(t, window);
  h.pointer("pointerdown", 100, 100);
  h.pointer("pointermove", 300, 400);
  assert.equal(h.fab.dataset.dragging, "true");
  h.pointer("pointerup", 300, 400);
  h.fab.click();
  assert.equal(h.menu.hidden, true, "the click ending a drag is swallowed");
  assert.equal(h.fab.dataset.dragging, undefined);
  assert.equal(h.fab.style.left, "200px");
  assert.equal(h.fab.style.top, "300px");
  assert.equal(h.fab.style.right, "auto");
  assert.deepEqual(JSON.parse(window.localStorage.getItem(storageKey)), {
    x: 200,
    y: 300,
  });
  h.fab.click();
  assert.equal(h.menu.hidden, false, "the next click opens the menu");

  // A new mount restores the place.
  h.app.unmount();
  const again = fixture(t, window);
  assert.equal(again.fab.style.left, "200px");
  assert.equal(again.fab.style.top, "300px");
});

test("a dragged add button is kept inside the window", (t) => {
  const window = new Window({ url: "https://fab-drag.test/" });
  t.after(() => window.happyDOM.abort());
  const h = fixture(t, window);
  h.pointer("pointerdown", 0, 0);
  h.pointer("pointermove", 5000, 5000);
  h.pointer("pointerup", 5000, 5000);
  // 1024 × 768 viewport, 60 px button, 8 px margin.
  assert.equal(h.fab.style.left, "956px");
  assert.equal(h.fab.style.top, "700px");
  h.pointer("pointerdown", 980, 720);
  h.pointer("pointermove", -5000, -5000);
  h.pointer("pointerup", -5000, -5000);
  assert.equal(h.fab.style.left, "8px");
  assert.equal(h.fab.style.top, "8px");
});
