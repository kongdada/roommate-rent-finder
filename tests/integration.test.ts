import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import type { CrawlRunRecord, CrawlSourceRecord } from "@/lib/shared/types";
import { AmapClient } from "@/lib/server/amap-client";
import { CommunityResolver } from "@/lib/server/community-resolver";
import { initializeSchema } from "@/lib/server/db";
import { LianjiaCrawler, type LianjiaCrawlResult } from "@/lib/server/lianjia/crawler";
import { AppOrchestrator } from "@/lib/server/orchestrator";
import { RoommateRentStore } from "@/lib/server/store";

class TestAmapClient extends AmapClient {
  override async placeTextSearch(keyword: string): Promise<any> {
    if (keyword.includes("望京西园四区")) {
      return {
        pois: [
          {
            id: "community-1",
            name: "望京西园四区",
            adname: "朝阳区",
            cityname: "北京市",
            location: "116.485,39.995"
          }
        ]
      };
    }
    if (keyword.includes("芍药居北里")) {
      return {
        pois: [
          {
            id: "community-2",
            name: "芍药居北里",
            adname: "朝阳区",
            cityname: "北京市",
            location: "116.435,39.978"
          }
        ]
      };
    }
    if (keyword.includes("国贸")) {
      return {
        pois: [
          {
            id: "dest-guomao",
            name: "国贸",
            adname: "朝阳区",
            cityname: "北京市",
            location: "116.46,39.91"
          }
        ]
      };
    }
    if (keyword.includes("中关村")) {
      return {
        pois: [
          {
            id: "dest-zgc",
            name: "中关村",
            adname: "海淀区",
            cityname: "北京市",
            location: "116.316,39.983"
          }
        ]
      };
    }
    if (keyword.includes("亦庄")) {
      return {
        pois: [
          {
            id: "dest-yizhuang",
            name: "亦庄",
            adname: "大兴区",
            cityname: "北京市",
            location: "116.51,39.8"
          }
        ]
      };
    }
    return { pois: [] };
  }

  override async geocode(): Promise<any> {
    return { geocodes: [] };
  }

  override async route(input: { origin: { longitude: number }; destination: { longitude: number } }): Promise<any> {
    const originKey = Number(input.origin.longitude.toFixed(3));
    const destinationKey = Number(input.destination.longitude.toFixed(3));

    const durations: Record<string, number> = {
      [`116.485:116.460`]: 15 * 60,
      [`116.485:116.316`]: 32 * 60,
      [`116.485:116.510`]: 18 * 60,
      [`116.435:116.460`]: 22 * 60,
      [`116.435:116.316`]: 27 * 60,
      [`116.435:116.510`]: 26 * 60
    };

    const key = `${originKey.toFixed(3)}:${destinationKey.toFixed(3)}`;
    return {
      durationSeconds: durations[key] ?? 60 * 60,
      distanceMeters: 10000,
      raw: { key }
    };
  }
}

class TestCrawler extends LianjiaCrawler {
  override async crawlRun(crawlRun: CrawlRunRecord, sources: CrawlSourceRecord[]): Promise<LianjiaCrawlResult> {
    return {
      status: "SUCCEEDED",
      coverageSummary: {
        sourceCount: sources.length,
        listPageCount: 2,
        detailPageCount: 0,
        listingCount: 3,
        activeListingCount: 3,
        communityCount: 2
      },
      listings: [
        {
          summary: {
            listingId: "listing-1",
            title: "整租·望京西园四区 2室1厅",
            communityName: "望京西园四区",
            districtText: "朝阳区",
            totalRentCny: 9800,
            layout: "2室1厅",
            areaM2: 58,
            listingUrl: "https://bj.lianjia.com/zufang/listing-1.html"
          },
          detail: null,
          rawListPath: path.join(crawlRun.artifactDir ?? "", "listing-1.html"),
          rawDetailPath: null,
          detailFetchedAt: null
        },
        {
          summary: {
            listingId: "listing-2",
            title: "整租·望京西园四区 2室1厅",
            communityName: "望京西园四区",
            districtText: "朝阳区",
            totalRentCny: 10200,
            layout: "2室1厅",
            areaM2: 60,
            listingUrl: "https://bj.lianjia.com/zufang/listing-2.html"
          },
          detail: null,
          rawListPath: path.join(crawlRun.artifactDir ?? "", "listing-2.html"),
          rawDetailPath: null,
          detailFetchedAt: null
        },
        {
          summary: {
            listingId: "listing-3",
            title: "整租·芍药居北里 2室1厅",
            communityName: "芍药居北里",
            districtText: "朝阳区",
            totalRentCny: 9200,
            layout: "2室1厅",
            areaM2: 55,
            listingUrl: "https://bj.lianjia.com/zufang/listing-3.html"
          },
          detail: null,
          rawListPath: path.join(crawlRun.artifactDir ?? "", "listing-3.html"),
          rawDetailPath: null,
          detailFetchedAt: null
        }
      ],
      errorMessage: null,
      manualActionReason: null,
      captchaDetected: false
    };
  }
}

describe("integration flow", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("produces stable top recommendations from a crawl run and a multi-resident search", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "roommate-rent-finder-"));
    tempDirs.push(tempDir);
    const db = new Database(path.join(tempDir, "app.sqlite"));
    initializeSchema(db);
    const store = new RoommateRentStore(db);
    const amapClient = new TestAmapClient("test-key");
    const orchestrator = new AppOrchestrator(store, amapClient, new CommunityResolver(amapClient), new TestCrawler());

    const sources = store.listCrawlSources();
    expect(sources.length).toBeGreaterThan(0);

    const crawlRun = store.createCrawlRun([sources[0].id], path.join(tempDir, "artifacts"));
    expect(await orchestrator.processNextCrawlRun()).toBe(true);
    expect(store.getCrawlRun(crawlRun.id)?.status).toBe("SUCCEEDED");

    const analysis = orchestrator.createSearchRequest({
      city: "BEIJING",
      maxTotalRentCny: 10000,
      analysisCommuteAt: "2026-03-30T08:30",
      residents: [
        {
          name: "A",
          mode: "ELECTROBIKE",
          destinationText: "国贸",
          maxMinutes: 20
        },
        {
          name: "B",
          mode: "TRANSIT",
          destinationText: "中关村",
          maxMinutes: 40
        },
        {
          name: "C",
          mode: "CAR",
          destinationText: "亦庄",
          maxMinutes: 20
        }
      ]
    });

    expect(await orchestrator.processNextAnalysisRequest()).toBe(true);
    expect(store.getAnalysisRequest(analysis.id)?.status).toBe("SUCCEEDED");

    const results = store.listAnalysisResults(analysis.id);
    expect(results).toHaveLength(1);
    expect(results[0].communityName).toBe("望京西园四区");
    expect(results[0].lowestQualifyingRentCny).toBe(9800);
    expect(results[0].commuteBreakdown.map((item) => item.durationMinutes)).toEqual([15, 32, 18]);
  });
});
