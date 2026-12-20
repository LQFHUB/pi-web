import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { tsconfigPaths: true });

async function loadSubject() {
  return jiti.import("./favicon-badge.ts");
}

test("no badge when nothing awaits or is unread", async () => {
  const { getFaviconBadge, faviconBadgeKey } = await loadSubject();
  assert.equal(getFaviconBadge({ awaiting: 0, unread: 0 }), null);
  assert.equal(faviconBadgeKey(null), "none");
});

test("unread sessions badge blue with their count", async () => {
  const { getFaviconBadge, faviconBadgeKey } = await loadSubject();
  const badge = getFaviconBadge({ awaiting: 0, unread: 3 });
  assert.deepEqual(badge, { kind: "unread", count: 3 });
  assert.equal(faviconBadgeKey(badge), "unread:3");
});

test("awaiting input wins the color and joins the count", async () => {
  const { getFaviconBadge, faviconBadgeKey } = await loadSubject();
  const badge = getFaviconBadge({ awaiting: 1, unread: 2 });
  assert.deepEqual(badge, { kind: "awaiting", count: 3 });
  assert.equal(faviconBadgeKey(badge), "awaiting:3");
});

test("count caps at 99 and ignores junk input", async () => {
  const { getFaviconBadge } = await loadSubject();
  assert.deepEqual(getFaviconBadge({ awaiting: 0, unread: 500 }), { kind: "unread", count: 99 });
  assert.equal(getFaviconBadge({ awaiting: -2, unread: NaN }), null);
});

test("hidden finishes count once and never twice (#1484)", async () => {
  const { countFaviconUnread } = await loadSubject();
  assert.equal(countFaviconUnread(new Set(["a"])), 1);
  assert.equal(countFaviconUnread(new Set(["a"]), new Set()), 1);
  assert.equal(countFaviconUnread(new Set(["a"]), new Set(["b"])), 2);
  assert.equal(countFaviconUnread(new Set(["a"]), new Set(["a"])), 1);
  assert.equal(countFaviconUnread(new Set(), new Set(["a", "b"])), 2);
});

class FakeLink {
  constructor(href, type = null) {
    this.href = href;
    this.attributes = new Map();
    if (type !== null) this.attributes.set("type", type);
  }
  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }
  removeAttribute(name) {
    this.attributes.delete(name);
  }
  get type() {
    return this.getAttribute("type") ?? "";
  }
}

test("badging swaps icon hrefs to PNG and restoring brings back each original type", async () => {
  const svg = new FakeLink("/icons/icon.svg", "image/svg+xml");
  const png = new FakeLink("/icons/icon-192.png", "image/png");
  const untyped = new FakeLink("/favicon.ico");
  const links = [svg, png, untyped];
  const canvas = {
    width: 0,
    height: 0,
    getContext() {
      return {
        clearRect() {},
        drawImage() {},
        beginPath() {},
        arc() {},
        fill() {},
        stroke() {},
        fillText() {},
      };
    },
    toDataURL() {
      return "data:image/png;base64,AAAA";
    },
  };
  const realDocument = globalThis.document;
  const realImage = globalThis.Image;
  globalThis.document = {
    querySelectorAll(selector) {
      assert.equal(selector, 'link[rel="icon"]');
      return links;
    },
    createElement(tag) {
      assert.equal(tag, "canvas");
      return canvas;
    },
  };
  globalThis.Image = class {
    set src(value) {
      assert.equal(value, "/icons/icon-192.png");
      queueMicrotask(() => this.onload?.());
    }
  };
  try {
    const { syncFaviconBadge } = await loadSubject();
    syncFaviconBadge({ awaiting: 1, unread: 0 });
    await new Promise((resolve) => setTimeout(resolve, 0));

    for (const link of links) {
      assert.equal(link.href, "data:image/png;base64,AAAA");
      assert.equal(link.getAttribute("type"), "image/png");
    }

    syncFaviconBadge({ awaiting: 0, unread: 0 });
    assert.equal(svg.href, "/icons/icon.svg");
    assert.equal(svg.getAttribute("type"), "image/svg+xml");
    assert.equal(png.href, "/icons/icon-192.png");
    assert.equal(png.getAttribute("type"), "image/png");
    assert.equal(untyped.href, "/favicon.ico");
    assert.equal(untyped.getAttribute("type"), null);
    assert.equal(untyped.type, "");
  } finally {
    globalThis.document = realDocument;
    globalThis.Image = realImage;
  }
});
