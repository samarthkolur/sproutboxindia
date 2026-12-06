import assert from "node:assert/strict";
import { test } from "node:test";
import { linkLoadingKind } from "./loading-kind";

const here = { href: "https://x.app/admin/dashboard", origin: "https://x.app", pathname: "/admin/dashboard", search: "" };

test("a link to another page or tab waits for that page", () => {
  assert.equal(linkLoadingKind("/admin/feedback", "", here), "page");
  assert.equal(linkLoadingKind("/admin/dashboard?tab=x", "", here), "page");
  assert.equal(linkLoadingKind("https://x.app/admin/qc", "_self", here), "page");
});

test("no loading card for the same page, other sites, new tabs or mail links", () => {
  assert.equal(linkLoadingKind("/admin/dashboard", "", here), null);
  assert.equal(linkLoadingKind("#top", "", here), null);
  assert.equal(linkLoadingKind("https://other.app/", "", here), null);
  assert.equal(linkLoadingKind("/admin/qc", "_blank", here), null);
  assert.equal(linkLoadingKind("mailto:a@b.c", "", here), null);
});
