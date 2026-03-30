import fs from "node:fs";
import path from "node:path";

import { chromium, type BrowserContext, type Page } from "playwright";

import { nowIso } from "@/lib/shared/defaults";
import type {
  CrawlCoverageSummary,
  CrawlRunRecord,
  CrawlSourceRecord,
  ParsedDetailResult,
  ParsedListingSummary
} from "@/lib/shared/types";
import { getEnv } from "@/lib/server/env";
import {
  detectLianjiaCaptcha,
  parseLianjiaDetailPage,
  parseLianjiaListPage,
  shouldAbortLianjiaCrawl
} from "@/lib/server/lianjia/parser";
import { ensureDirSync, humanDelay, writeTextFile } from "@/lib/server/utils";

export interface CollectedListing {
  summary: ParsedListingSummary;
  detail: ParsedDetailResult | null;
  rawListPath: string;
  rawDetailPath: string | null;
  detailFetchedAt: string | null;
}

export interface LianjiaCrawlResult {
  status: Exclude<CrawlRunRecord["status"], "QUEUED" | "RUNNING">;
  coverageSummary: CrawlCoverageSummary;
  listings: CollectedListing[];
  errorMessage: string | null;
  manualActionReason: string | null;
  captchaDetected: boolean;
}

function shouldFetchDetail(summary: ParsedListingSummary): boolean {
  return !summary.layout || !summary.areaM2 || !summary.totalRentCny || !summary.communityName || !summary.districtText;
}

async function simulateHumanBehavior(page: Page): Promise<void> {
  await humanDelay(800, 1800);
  await page.mouse.move(160 + Math.random() * 320, 180 + Math.random() * 220);
  await page.mouse.wheel(0, 300 + Math.random() * 500);
  await humanDelay(400, 1000);
}

function sanitize(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "item";
}

export class LianjiaCrawler {
  private readonly env = getEnv();

  async crawlRun(crawlRun: CrawlRunRecord, sources: CrawlSourceRecord[]): Promise<LianjiaCrawlResult> {
    const coverageSummary: CrawlCoverageSummary = {
      sourceCount: sources.length,
      listPageCount: 0,
      detailPageCount: 0,
      listingCount: 0,
      activeListingCount: 0,
      communityCount: 0,
      stoppedReason: null
    };
    const listingsById = new Map<string, CollectedListing>();
    const communities = new Set<string>();
    let captchaDetected = false;
    let repeatedFailureCount = 0;

    const artifactDir = crawlRun.artifactDir ?? path.resolve(process.cwd(), "data", "artifacts", crawlRun.id);
    ensureDirSync(artifactDir);

    const launchOptions = {
      headless: true
    };
    const browser = await chromium.launch(launchOptions);
    let context: BrowserContext | null = null;

    try {
      const storageStatePath = this.env.LIANJIA_STORAGE_STATE_PATH;
      context = await browser.newContext(
        storageStatePath && fs.existsSync(storageStatePath)
          ? {
              storageState: storageStatePath
            }
          : undefined
      );

      const detailPage = await context.newPage();
      detailPage.setDefaultNavigationTimeout(45000);

      for (const source of sources) {
        const page = await context.newPage();
        page.setDefaultNavigationTimeout(45000);
        let nextPageUrl: string | null = source.url;
        let pageNumber = 0;
        let detailFetchCount = 0;

        while (nextPageUrl && pageNumber < this.env.CRAWL_PAGE_LIMIT) {
          try {
            await humanDelay(1800, 3200);
            await page.goto(nextPageUrl, {
              waitUntil: "domcontentloaded"
            });
            await simulateHumanBehavior(page);
            const currentUrl = page.url();
            const html = await page.content();
            const rawListPath = path.join(artifactDir, `${sanitize(source.id)}-page-${pageNumber + 1}.html`);
            writeTextFile(rawListPath, html);

            if (detectLianjiaCaptcha(html) || currentUrl.includes("/captcha")) {
              captchaDetected = true;
              coverageSummary.stoppedReason = "CAPTCHA detected";
              await page.close();
              return {
                status: "MANUAL_VERIFICATION_REQUIRED",
                coverageSummary: {
                  ...coverageSummary,
                  listingCount: listingsById.size,
                  activeListingCount: listingsById.size,
                  communityCount: communities.size
                },
                listings: [...listingsById.values()],
                errorMessage: null,
                manualActionReason: "Lianjia presented a CAPTCHA challenge. Refresh browser storage state and retry.",
                captchaDetected: true
              };
            }

            const abortState = shouldAbortLianjiaCrawl(html);
            if (abortState.abort) {
              coverageSummary.stoppedReason = abortState.reason;
              await page.close();
              return {
                status: "MANUAL_VERIFICATION_REQUIRED",
                coverageSummary: {
                  ...coverageSummary,
                  listingCount: listingsById.size,
                  activeListingCount: listingsById.size,
                  communityCount: communities.size
                },
                listings: [...listingsById.values()],
                errorMessage: null,
                manualActionReason: abortState.reason,
                captchaDetected: true
              };
            }

            const parsedPage = parseLianjiaListPage(html, currentUrl);
            coverageSummary.listPageCount += 1;

            for (const summary of parsedPage.listings) {
              communities.add(`${summary.communityName}::${summary.districtText ?? ""}`);
              const existing = listingsById.get(summary.listingId);
              const collected: CollectedListing =
                existing ?? {
                  summary,
                  detail: null,
                  rawListPath,
                  rawDetailPath: null,
                  detailFetchedAt: null
                };
              collected.summary = summary;
              collected.rawListPath = rawListPath;

              if (!existing && shouldFetchDetail(summary) && detailFetchCount < this.env.DETAIL_FETCH_LIMIT_PER_SOURCE) {
                await humanDelay(1300, 2600);
                await detailPage.goto(summary.listingUrl, {
                  waitUntil: "domcontentloaded"
                });
                await simulateHumanBehavior(detailPage);
                const detailHtml = await detailPage.content();
                if (detectLianjiaCaptcha(detailHtml) || detailPage.url().includes("/captcha")) {
                  captchaDetected = true;
                  coverageSummary.stoppedReason = "CAPTCHA detected";
                  listingsById.set(summary.listingId, collected);
                  await page.close();
                  return {
                    status: "MANUAL_VERIFICATION_REQUIRED",
                    coverageSummary: {
                      ...coverageSummary,
                      listingCount: listingsById.size,
                      activeListingCount: listingsById.size,
                      communityCount: communities.size
                    },
                    listings: [...listingsById.values()],
                    errorMessage: null,
                    manualActionReason: "CAPTCHA detected while fetching detail page.",
                    captchaDetected: true
                  };
                }

                collected.detail = parseLianjiaDetailPage(detailHtml, detailPage.url());
                collected.detailFetchedAt = nowIso();
                collected.rawDetailPath = path.join(
                  artifactDir,
                  `${sanitize(source.id)}-${sanitize(summary.listingId)}-detail.html`
                );
                writeTextFile(collected.rawDetailPath, detailHtml);
                coverageSummary.detailPageCount += 1;
                detailFetchCount += 1;
              }

              listingsById.set(summary.listingId, collected);
            }

            nextPageUrl = parsedPage.nextPageUrl;
            pageNumber += 1;
          } catch (error) {
            repeatedFailureCount += 1;
            if (repeatedFailureCount >= 3) {
              coverageSummary.stoppedReason = "Repeated crawl failures";
              await page.close();
              return {
                status: "MANUAL_VERIFICATION_REQUIRED",
                coverageSummary: {
                  ...coverageSummary,
                  listingCount: listingsById.size,
                  activeListingCount: listingsById.size,
                  communityCount: communities.size
                },
                listings: [...listingsById.values()],
                errorMessage: error instanceof Error ? error.message : "Repeated crawl failures",
                manualActionReason: "Crawler hit repeated failures and backed off to avoid aggressive retries.",
                captchaDetected
              };
            }
            break;
          }
        }

        await page.close();
      }

      coverageSummary.listingCount = listingsById.size;
      coverageSummary.activeListingCount = listingsById.size;
      coverageSummary.communityCount = communities.size;

      return {
        status: "SUCCEEDED",
        coverageSummary,
        listings: [...listingsById.values()],
        errorMessage: null,
        manualActionReason: null,
        captchaDetected
      };
    } catch (error) {
      coverageSummary.listingCount = listingsById.size;
      coverageSummary.activeListingCount = listingsById.size;
      coverageSummary.communityCount = communities.size;
      return {
        status: "FAILED",
        coverageSummary,
        listings: [...listingsById.values()],
        errorMessage: error instanceof Error ? error.message : "Unknown crawl error",
        manualActionReason: null,
        captchaDetected
      };
    } finally {
      await context?.close();
      await browser.close();
    }
  }
}
