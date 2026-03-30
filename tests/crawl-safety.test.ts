import fs from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  detectLianjiaCaptcha,
  shouldAbortLianjiaCrawl
} from "@/lib/server/lianjia";

function readFixture(name: string): string {
  const fixturePath = fileURLToPath(new URL(`./fixtures/lianjia/${name}`, import.meta.url));
  return fs.readFileSync(fixturePath, "utf8");
}

describe("lianjia crawl safety", () => {
  it("detects captcha pages", () => {
    const html = readFixture("captcha-page.html");

    expect(detectLianjiaCaptcha(html)).toBe(true);
    expect(shouldAbortLianjiaCrawl(html)).toEqual({
      abort: true,
      reason: "CAPTCHA detected"
    });
  });

  it("does not false-positive on a normal list page", () => {
    const html = readFixture("list-page.html");

    expect(detectLianjiaCaptcha(html)).toBe(false);
    expect(shouldAbortLianjiaCrawl(html)).toEqual({
      abort: false,
      reason: null
    });
  });
});
