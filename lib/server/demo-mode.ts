import path from "node:path";

import type { AmapRouteResult, Coordinates } from "@/lib/server/amap-client";
import { AmapClient } from "@/lib/server/amap-client";
import { LianjiaCrawler, type LianjiaCrawlResult } from "@/lib/server/lianjia/crawler";
import { ensureDirSync, normalizeText, writeTextFile } from "@/lib/server/utils";
import type {
  CrawlRunRecord,
  CrawlSourceRecord,
  ParsedDetailResult,
  ParsedListingSummary,
  ResidentMode
} from "@/lib/shared/types";

type DemoCommunity = {
  name: string;
  districtText: string;
  coordinates: Coordinates;
  listings: Array<{
    listingId: string;
    title: string;
    totalRentCny: number;
    layout: string;
    areaM2: number;
  }>;
};

const BEIJING_CENTER: Coordinates = {
  longitude: 116.4074,
  latitude: 39.9042
};

const DEMO_COMMUNITIES: DemoCommunity[] = [
  {
    name: "望京西园四区",
    districtText: "朝阳区",
    coordinates: { longitude: 116.485, latitude: 39.995 },
    listings: [
      { listingId: "demo-wj-1", title: "整租·望京西园四区 2室1厅 58㎡", totalRentCny: 9800, layout: "2室1厅", areaM2: 58 },
      { listingId: "demo-wj-2", title: "整租·望京西园四区 2室1厅 60㎡", totalRentCny: 10200, layout: "2室1厅", areaM2: 60 }
    ]
  },
  {
    name: "芍药居北里",
    districtText: "朝阳区",
    coordinates: { longitude: 116.435, latitude: 39.978 },
    listings: [
      { listingId: "demo-syj-1", title: "整租·芍药居北里 2室1厅 55㎡", totalRentCny: 9200, layout: "2室1厅", areaM2: 55 },
      { listingId: "demo-syj-2", title: "整租·芍药居北里 2室1厅 57㎡", totalRentCny: 9500, layout: "2室1厅", areaM2: 57 }
    ]
  },
  {
    name: "双井富力城",
    districtText: "朝阳区",
    coordinates: { longitude: 116.469, latitude: 39.892 },
    listings: [
      { listingId: "demo-sj-1", title: "整租·双井富力城 2室1厅 63㎡", totalRentCny: 11800, layout: "2室1厅", areaM2: 63 },
      { listingId: "demo-sj-2", title: "整租·双井富力城 2室1厅 68㎡", totalRentCny: 12600, layout: "2室1厅", areaM2: 68 }
    ]
  },
  {
    name: "回龙观龙跃苑三区",
    districtText: "昌平区",
    coordinates: { longitude: 116.336, latitude: 40.071 },
    listings: [
      { listingId: "demo-hlg-1", title: "整租·龙跃苑三区 2室1厅 70㎡", totalRentCny: 7600, layout: "2室1厅", areaM2: 70 },
      { listingId: "demo-hlg-2", title: "整租·龙跃苑三区 3室1厅 78㎡", totalRentCny: 8400, layout: "3室1厅", areaM2: 78 }
    ]
  },
  {
    name: "通州北苑",
    districtText: "通州区",
    coordinates: { longitude: 116.645, latitude: 39.903 },
    listings: [
      { listingId: "demo-tz-1", title: "整租·通州北苑 2室1厅 65㎡", totalRentCny: 7200, layout: "2室1厅", areaM2: 65 },
      { listingId: "demo-tz-2", title: "整租·通州北苑 2室1厅 71㎡", totalRentCny: 8100, layout: "2室1厅", areaM2: 71 }
    ]
  },
  {
    name: "西二旗铭科苑",
    districtText: "海淀区",
    coordinates: { longitude: 116.309, latitude: 40.054 },
    listings: [
      { listingId: "demo-xeq-1", title: "整租·铭科苑 2室1厅 56㎡", totalRentCny: 9800, layout: "2室1厅", areaM2: 56 },
      { listingId: "demo-xeq-2", title: "整租·铭科苑 1室1厅 45㎡", totalRentCny: 8600, layout: "1室1厅", areaM2: 45 }
    ]
  }
];

const KNOWN_PLACES: Record<string, Coordinates> = {
  国贸: { longitude: 116.46, latitude: 39.91 },
  中关村: { longitude: 116.316, latitude: 39.983 },
  亦庄: { longitude: 116.51, latitude: 39.8 },
  望京: { longitude: 116.49, latitude: 39.99 },
  金融街: { longitude: 116.366, latitude: 39.92 },
  西二旗: { longitude: 116.309, latitude: 40.054 },
  亚运村: { longitude: 116.407, latitude: 39.983 },
  大望路: { longitude: 116.484, latitude: 39.908 }
};

function hashText(value: string): number {
  let hash = 0;
  for (const character of value) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return hash;
}

function resolveDemoCoordinates(name: string): Coordinates {
  const normalized = normalizeText(name);
  for (const [candidate, coordinates] of Object.entries(KNOWN_PLACES)) {
    if (normalized.includes(normalizeText(candidate))) {
      return coordinates;
    }
  }

  const community = DEMO_COMMUNITIES.find((item) => normalizeText(item.name) === normalized);
  if (community) {
    return community.coordinates;
  }

  const seed = hashText(normalized);
  const longitudeOffset = ((seed % 1800) - 900) / 10000;
  const latitudeOffset = (((seed >> 8) % 1800) - 900) / 10000;
  return {
    longitude: Number((BEIJING_CENTER.longitude + longitudeOffset).toFixed(6)),
    latitude: Number((BEIJING_CENTER.latitude + latitudeOffset).toFixed(6))
  };
}

function haversineKilometers(origin: Coordinates, destination: Coordinates): number {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const deltaLatitude = toRadians(destination.latitude - origin.latitude);
  const deltaLongitude = toRadians(destination.longitude - origin.longitude);
  const originLatitude = toRadians(origin.latitude);
  const destinationLatitude = toRadians(destination.latitude);

  const a =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(originLatitude) * Math.cos(destinationLatitude) * Math.sin(deltaLongitude / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function modeTiming(mode: ResidentMode): { speedKmPerHour: number; fixedMinutes: number } {
  if (mode === "CAR") {
    return { speedKmPerHour: 28, fixedMinutes: 8 };
  }
  if (mode === "TRANSIT") {
    return { speedKmPerHour: 22, fixedMinutes: 14 };
  }
  return { speedKmPerHour: 18, fixedMinutes: 5 };
}

function buildListingUrl(listingId: string): string {
  return `https://bj.lianjia.com/zufang/${listingId}.html`;
}

function buildPlaceholderListHtml(source: CrawlSourceRecord, communityCount: number): string {
  return `<!doctype html><html><body><h1>Demo crawl</h1><p>Source: ${source.label}</p><p>Communities: ${communityCount}</p></body></html>`;
}

function buildPlaceholderDetailHtml(summary: ParsedListingSummary, detail: ParsedDetailResult): string {
  return `<!doctype html><html><body><h1>${detail.title ?? summary.title}</h1><p>${detail.communityName ?? summary.communityName}</p><p>${detail.totalRentCny ?? summary.totalRentCny} 元/月</p></body></html>`;
}

export class DemoAmapClient extends AmapClient {
  override async placeTextSearch(keyword: string): Promise<any> {
    const coordinates = resolveDemoCoordinates(keyword);
    const community = DEMO_COMMUNITIES.find((item) => normalizeText(keyword).includes(normalizeText(item.name)));
    return {
      status: "1",
      pois: [
        {
          id: `demo-${hashText(keyword)}`,
          name: community?.name ?? keyword,
          adname: community?.districtText ?? "北京市",
          cityname: "北京市",
          location: `${coordinates.longitude},${coordinates.latitude}`
        }
      ]
    };
  }

  override async geocode(address: string): Promise<any> {
    const coordinates = resolveDemoCoordinates(address);
    return {
      status: "1",
      geocodes: [
        {
          formatted_address: address,
          district: "北京市",
          location: `${coordinates.longitude},${coordinates.latitude}`
        }
      ]
    };
  }

  override async route(input: {
    mode: ResidentMode;
    origin: Coordinates;
    destination: Coordinates;
    analysisCommuteAt: string;
  }): Promise<AmapRouteResult> {
    const distanceKm = haversineKilometers(input.origin, input.destination);
    const timing = modeTiming(input.mode);
    const baseMinutes = distanceKm / timing.speedKmPerHour * 60 + timing.fixedMinutes;
    const minutes = Number(Math.max(6, Math.round(baseMinutes)).toFixed(0));
    return {
      durationSeconds: minutes * 60,
      distanceMeters: Math.round(distanceKm * 1000),
      raw: {
        provider: "demo",
        mode: input.mode,
        analysisCommuteAt: input.analysisCommuteAt,
        estimatedMinutes: minutes,
        distanceKm: Number(distanceKm.toFixed(2))
      }
    };
  }
}

export class DemoCrawler extends LianjiaCrawler {
  override async crawlRun(crawlRun: CrawlRunRecord, sources: CrawlSourceRecord[]): Promise<LianjiaCrawlResult> {
    const artifactDir = crawlRun.artifactDir ?? path.resolve(process.cwd(), "data", "artifacts", crawlRun.id);
    ensureDirSync(artifactDir);

    const listings = [];
    let detailPageCount = 0;

    for (const source of sources) {
      const rawListPath = path.join(artifactDir, `${source.id}-demo-list.html`);
      writeTextFile(rawListPath, buildPlaceholderListHtml(source, DEMO_COMMUNITIES.length));

      for (const community of DEMO_COMMUNITIES) {
        for (const listing of community.listings) {
          const summary: ParsedListingSummary = {
            listingId: listing.listingId,
            title: listing.title,
            communityName: community.name,
            districtText: community.districtText,
            totalRentCny: listing.totalRentCny,
            layout: listing.layout,
            areaM2: listing.areaM2,
            listingUrl: buildListingUrl(listing.listingId)
          };
          const detail: ParsedDetailResult = {
            title: listing.title,
            communityName: community.name,
            districtText: community.districtText,
            totalRentCny: listing.totalRentCny,
            layout: listing.layout,
            areaM2: listing.areaM2
          };
          const rawDetailPath = path.join(artifactDir, `${listing.listingId}-detail.html`);
          writeTextFile(rawDetailPath, buildPlaceholderDetailHtml(summary, detail));
          detailPageCount += 1;

          listings.push({
            summary,
            detail,
            rawListPath,
            rawDetailPath,
            detailFetchedAt: new Date().toISOString()
          });
        }
      }
    }

    return {
      status: "SUCCEEDED",
      coverageSummary: {
        sourceCount: sources.length,
        listPageCount: sources.length,
        detailPageCount,
        listingCount: listings.length,
        activeListingCount: listings.length,
        communityCount: DEMO_COMMUNITIES.length,
        stoppedReason: null
      },
      listings,
      errorMessage: null,
      manualActionReason: null,
      captchaDetected: false
    };
  }
}
