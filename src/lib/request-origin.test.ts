import { describe, expect, it } from "vitest";
import { requestOrigin } from "./request-origin";

const PROD = "https://sproutboxindia.vercel.app";

describe("requestOrigin", () => {
  it("uses the forwarded host and protocol, not the env-rewritten origin", () => {
    const headers = new Headers({
      "x-forwarded-host": "sproutboxindia-git-ui-rework-samarthkolurs-projects.vercel.app",
      "x-forwarded-proto": "https",
      host: "internal:3000",
    });
    expect(requestOrigin(headers, PROD)).toBe("https://sproutboxindia-git-ui-rework-samarthkolurs-projects.vercel.app");
  });

  it("falls back to Host, keeping the fallback's protocol", () => {
    expect(requestOrigin(new Headers({ host: "localhost:3001" }), "http://localhost:3001")).toBe("http://localhost:3001");
  });

  it("takes the first value of a comma-separated header", () => {
    const headers = new Headers({ "x-forwarded-host": "a.example, b.example", "x-forwarded-proto": "https, http" });
    expect(requestOrigin(headers, PROD)).toBe("https://a.example");
  });

  it("returns the fallback when there is no host header", () => {
    expect(requestOrigin(new Headers(), PROD)).toBe(PROD);
  });
});
