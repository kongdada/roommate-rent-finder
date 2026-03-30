import { describe, expect, it } from "vitest";

import type { CommunityRecord, ListingRecord } from "@/lib/shared/types";
import { rankEligibleCandidates, selectQualifyingListings } from "@/lib/server/recommendation-engine";

function makeCommunity(id: string, name: string): CommunityRecord {
  return {
    id,
    city: "BEIJING",
    name,
    districtText: "朝阳区",
    amapPoiId: null,
    longitude: 116.4,
    latitude: 39.9,
    resolutionStatus: "RESOLVED",
    resolutionConfidence: 0.9,
    resolutionNotes: null,
    createdAt: "2026-03-29T00:00:00.000Z",
    updatedAt: "2026-03-29T00:00:00.000Z"
  };
}

function makeListing(id: string, communityId: string, price: number): ListingRecord {
  return {
    listingId: id,
    crawlRunId: "crawl_1",
    communityId,
    communityName: communityId,
    city: "BEIJING",
    districtText: "朝阳区",
    title: `${communityId} listing`,
    totalRentCny: price,
    layout: "2室1厅",
    areaM2: 58,
    listingUrl: `https://bj.lianjia.com/zufang/${id}.html`,
    detailFetchedAt: null,
    rawListPath: null,
    rawDetailPath: null,
    isActive: true,
    firstSeenAt: "2026-03-29T00:00:00.000Z",
    lastSeenAt: "2026-03-29T00:00:00.000Z",
    createdAt: "2026-03-29T00:00:00.000Z",
    updatedAt: "2026-03-29T00:00:00.000Z"
  };
}

describe("recommendation ranking", () => {
  it("filters by price and ranks by slack, then rent slack, then listing count", () => {
    const alphaListings = [makeListing("a1", "alpha", 9800), makeListing("a2", "alpha", 10200)];
    const betaListings = [makeListing("b1", "beta", 9300), makeListing("b2", "beta", 9400), makeListing("b3", "beta", 9500)];
    const gammaListings = [makeListing("g1", "gamma", 12050)];

    expect(selectQualifyingListings(alphaListings, 10000)).toHaveLength(1);
    expect(selectQualifyingListings(betaListings, 10000)).toHaveLength(3);
    expect(selectQualifyingListings(gammaListings, 10000)).toHaveLength(0);

    const results = rankEligibleCandidates(
      [
        {
          community: makeCommunity("alpha", "Alpha"),
          qualifyingListings: selectQualifyingListings(alphaListings, 10000),
          commuteBreakdown: [
            {
              residentName: "A",
              mode: "CAR",
              maxMinutes: 20,
              durationMinutes: 15,
              slackMinutes: 5,
              destinationText: "国贸",
              origin: { longitude: 116.4, latitude: 39.9 },
              destination: { longitude: 116.48, latitude: 39.91 }
            },
            {
              residentName: "B",
              mode: "TRANSIT",
              maxMinutes: 40,
              durationMinutes: 28,
              slackMinutes: 12,
              destinationText: "中关村",
              origin: { longitude: 116.4, latitude: 39.9 },
              destination: { longitude: 116.32, latitude: 39.98 }
            }
          ],
          routeEvidence: {},
          routeQueryAt: "2026-03-29T00:00:00.000Z"
        },
        {
          community: makeCommunity("beta", "Beta"),
          qualifyingListings: selectQualifyingListings(betaListings, 10000),
          commuteBreakdown: [
            {
              residentName: "A",
              mode: "CAR",
              maxMinutes: 20,
              durationMinutes: 15,
              slackMinutes: 5,
              destinationText: "国贸",
              origin: { longitude: 116.4, latitude: 39.9 },
              destination: { longitude: 116.48, latitude: 39.91 }
            },
            {
              residentName: "B",
              mode: "TRANSIT",
              maxMinutes: 40,
              durationMinutes: 27,
              slackMinutes: 13,
              destinationText: "中关村",
              origin: { longitude: 116.4, latitude: 39.9 },
              destination: { longitude: 116.32, latitude: 39.98 }
            }
          ],
          routeEvidence: {},
          routeQueryAt: "2026-03-29T00:00:00.000Z"
        }
      ],
      "analysis_1",
      "crawl_1",
      10000,
      {
        sourceCount: 2,
        listPageCount: 4,
        detailPageCount: 1,
        listingCount: 5,
        activeListingCount: 5,
        communityCount: 2
      }
    );

    expect(results).toHaveLength(2);
    expect(results[0].communityName).toBe("Beta");
    expect(results[1].communityName).toBe("Alpha");
  });
});
