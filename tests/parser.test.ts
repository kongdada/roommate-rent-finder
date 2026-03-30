import fs from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  parseLianjiaDetailPage,
  parseLianjiaListPage
} from "@/lib/server/lianjia";

function readFixture(name: string): string {
  const fixturePath = fileURLToPath(new URL(`./fixtures/lianjia/${name}`, import.meta.url));
  return fs.readFileSync(fixturePath, "utf8");
}

describe("lianjia parser", () => {
  it("parses mixed list markup and resolves listing ids", () => {
    const result = parseLianjiaListPage(readFixture("list-page.html"), "https://bj.lianjia.com/zufang/");

    expect(result.nextPageUrl).toBe("https://bj.lianjia.com/zufang/pg2/");
    expect(result.listings).toHaveLength(2);
    expect(result.listings[0]).toMatchObject({
      listingId: "BJ1234567890123456789",
      communityName: "望京西园四区",
      districtText: "朝阳区",
      totalRentCny: 6600,
      layout: "2室1厅",
      areaM2: 58,
      listingUrl: "https://bj.lianjia.com/zufang/BJ1234567890123456789.html"
    });
    expect(result.listings[1]).toMatchObject({
      listingId: "BJ9876543210987654321",
      communityName: "西直门南大街",
      districtText: "西城区",
      totalRentCny: 4500,
      layout: "1居室",
      areaM2: 30.5,
      listingUrl: "https://bj.lianjia.com/zufang/BJ9876543210987654321.html"
    });
  });

  it("parses detail page fields from generic labels", () => {
    const result = parseLianjiaDetailPage(readFixture("detail-page.html"));

    expect(result).toMatchObject({
      title: "整租·望京西园四区 2室1厅 58㎡",
      communityName: "望京西园四区",
      districtText: "朝阳区",
      totalRentCny: 6600,
      layout: "2室1厅",
      areaM2: 58
    });
  });
});
