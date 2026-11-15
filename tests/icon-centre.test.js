import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(
  new URL("../src/styles/ente-auth.css", import.meta.url),
  "utf8",
);
const block = (selector) => {
  const at = css.indexOf(selector + " {");
  assert.notEqual(at, -1, selector);
  return css.slice(at, css.indexOf("}", at));
};

// The pixel check measured each glyph against its button in a browser.
test("icon buttons have no gap between the hidden label and the drawn glyph", () => {
  // A gap pushed the menu and view glyphs 4px aside of the hidden label.
  assert.match(
    block(".ente-theme .ente-display-disclosure > .ente-button"),
    /gap: 0;/,
  );
});

test("the account menu dots are drawn and centred, not a font glyph", () => {
  const button = block(
    ".ente-theme .ente-card .ente-account-menu > .ente-button",
  );
  assert.match(button, /font-size: 0;/);
  const dots = block(
    ".ente-theme .ente-card .ente-account-menu > .ente-button::before",
  );
  assert.match(dots, /position: absolute;/);
  assert.match(dots, /transform: translate\(-50%, -50%\);/);
});
