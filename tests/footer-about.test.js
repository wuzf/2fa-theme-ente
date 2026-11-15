import { test } from "node:test";
import assert from "node:assert/strict";
import { Window } from "happy-dom";
import { mount } from "../src/theme.js";
import { createSyntheticSdk } from "../dev/synthetic-sdk.js";

function fixture(t, setup = () => {}) {
  const window = new Window({ url: "https://ente.test/" });
  const root = window.document.createElement("div");
  window.document.body.append(root);
  const mock = createSyntheticSdk();
  setup(mock);
  mock.emit();
  const app = mount({ root, sdk: mock.sdk, appearance: { settings: {} } });
  t.after(async () => {
    app.unmount();
    await window.happyDOM.abort();
  });
  return { root, mock };
}
const about = (root) => root.querySelector(".ente-footer-about");

// The official footer is replaced by the theme; the theme carries what it showed.
test("the footer shows the 2FA version and the project links", (t) => {
  const { root, mock } = fixture(t);
  const row = about(root);
  assert.equal(row.hidden, false);
  assert.equal(
    row.querySelector(".ente-footer-version").textContent,
    "2FA v1.13.1",
  );
  assert.equal(row.querySelector(".ente-footer-update").hidden, true);
  const links = [...row.querySelectorAll("a.ente-footer-link")];
  assert.deepEqual(
    links.map((link) => [link.textContent, link.getAttribute("href")]),
    [
      ["Documentation", "https://github.com/wuzf/2fa/blob/main/README.md"],
      ["Report an issue", "https://github.com/wuzf/2fa/issues"],
      ["Source code", "https://github.com/wuzf/2fa"],
    ],
  );
  for (const link of links) {
    assert.equal(link.target, "_blank");
    assert.equal(link.rel, "noopener noreferrer");
  }
  const extension = row.querySelector('button[data-value="extension"]');
  assert.equal(extension.textContent, "Browser extension");
  extension.click();
  assert.deepEqual(
    mock.calls.filter((call) => call.method === "host.open").at(-1).value
      .request,
    { kind: "extension" },
  );
});

test("a newer release shows a link to it, and goes when there is none", (t) => {
  const { root, mock } = fixture(t);
  mock.state.host.about = {
    ...mock.state.host.about,
    latestVersion: "1.14.0",
    upToDate: false,
  };
  mock.emit();
  const update = about(root).querySelector(".ente-footer-update");
  assert.equal(update.hidden, false);
  assert.equal(update.textContent, "🆕 New version available: v1.14.0");
  assert.equal(
    update.getAttribute("href"),
    "https://github.com/wuzf/2fa/releases/latest",
  );
  mock.state.host.about = { ...mock.state.host.about, latestVersion: null };
  mock.emit();
  assert.equal(update.hidden, true);
});

test("a host without version data shows no version line", (t) => {
  const { root } = fixture(t, (mock) => {
    delete mock.state.host.about;
  });
  assert.equal(about(root).hidden, true);
});

test("on phones the links form a 2×2 grid instead of leaving one alone on a line", async () => {
  const { readFile } = await import("node:fs/promises");
  const css = await readFile(
    new URL("../src/styles/components.css", import.meta.url),
    "utf8",
  );
  const phone = css.slice(
    css.indexOf(
      "@media (max-width: 600px) {\n  .ente-theme .ente-footer-about",
    ),
  );
  assert.match(
    phone,
    /^@media \(max-width: 600px\) \{\s*\.ente-theme \.ente-footer-about \{\s*display: grid;\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/,
  );
  assert.match(
    phone,
    /\.ente-footer-update \+ \.ente-footer-link \{\s*grid-column: 1;/,
  );
});
