import path from "node:path";

import { z } from "zod";

import { normalizeAnalysisCommuteAt, nowIso } from "@/lib/shared/defaults";
import type {
  AnalysisRequestRecord,
  CommunityRecord,
  CrawlCoverageSummary,
  CrawlSourceRecord,
  ResidentRequirement
} from "@/lib/shared/types";
import { CommunityResolver } from "@/lib/server/community-resolver";
import { resolveArtifactsDir } from "@/lib/server/env";
import { LianjiaCrawler } from "@/lib/server/lianjia/crawler";
import { buildCommuteBreakdown, isCommunityScorable, rankEligibleCandidates, selectQualifyingListings } from "@/lib/server/recommendation-engine";
import { RoommateRentStore } from "@/lib/server/store";
import { generateId } from "@/lib/server/utils";
import { AmapClient } from "@/lib/server/amap-client";

const residentRequirementSchema = z.object({
  name: z.string().trim().min(1),
  mode: z.enum(["ELECTROBIKE", "TRANSIT", "CAR"]),
  destinationText: z.string().trim().min(1),
  maxMinutes: z.coerce.number().positive().max(240)
});

export const searchRequestSchema = z.object({
  city: z.literal("BEIJING").default("BEIJING"),
  maxTotalRentCny: z.coerce.number().int().positive().max(200000),
  analysisCommuteAt: z.string().trim().min(1),
  residents: z.array(residentRequirementSchema).min(1).max(8)
});

export const crawlSourceSchema = z.object({
  label: z.string().trim().min(1).max(120),
  url: z.string().trim().url(),
  districtLabel: z.string().trim().max(80).optional().nullable(),
  rentBucketLabel: z.string().trim().max(80).optional().nullable(),
  houseTypeLabel: z.string().trim().max(80).optional().nullable(),
  isActive: z.coerce.boolean().optional()
});

export class AppOrchestrator {
  constructor(
    readonly store: RoommateRentStore,
    readonly amapClient: AmapClient,
    readonly communityResolver: CommunityResolver,
    readonly crawler: LianjiaCrawler
  ) {}

  createCrawlSource(payload: unknown): CrawlSourceRecord {
    const parsed = crawlSourceSchema.parse(payload);
    return this.store.upsertCrawlSource(parsed);
  }

  queueCrawlRun(sourceIds?: string[]): { id: string } {
    const requestedIds = sourceIds?.length
      ? sourceIds
      : this.store
          .listCrawlSources()
          .filter((source) => source.isActive)
          .map((source) => source.id);

    const crawlRunId = generateId("crawl");
    const artifactDir = path.join(resolveArtifactsDir(), crawlRunId);
    const crawlRun = this.store.createCrawlRun(requestedIds, artifactDir, crawlRunId);
    return { id: crawlRun.id };
  }

  createSearchRequest(payload: unknown): AnalysisRequestRecord {
    const parsed = searchRequestSchema.parse(payload);
    const latestCrawlRun = this.store.getLatestSuccessfulCrawlRun();
    if (!latestCrawlRun) {
      throw new Error("No successful crawl run is available yet. Queue a crawl run first.");
    }
    return this.store.createAnalysisRequest({
      maxTotalRentCny: parsed.maxTotalRentCny,
      analysisCommuteAt: normalizeAnalysisCommuteAt(parsed.analysisCommuteAt),
      residents: parsed.residents,
      latestCrawlRunId: latestCrawlRun.id
    });
  }

  async processNextCrawlRun(): Promise<boolean> {
    const crawlRun = this.store.claimNextCrawlRun();
    if (!crawlRun) {
      return false;
    }

    try {
      const sources = this.store.getCrawlSourcesByIds(crawlRun.requestedSourceIds);
      const result = await this.crawler.crawlRun(crawlRun, sources);

      for (const collectedListing of result.listings) {
        const community = await this.resolveAndStoreCommunity(
          collectedListing.summary.communityName,
          collectedListing.summary.districtText
        );

        this.store.upsertListing({
          crawlRunId: crawlRun.id,
          communityId: community.id,
          communityName: community.name,
          districtText: community.districtText,
          listingId: collectedListing.summary.listingId,
          title: collectedListing.detail?.title ?? collectedListing.summary.title,
          totalRentCny: collectedListing.detail?.totalRentCny ?? collectedListing.summary.totalRentCny,
          layout: collectedListing.detail?.layout ?? collectedListing.summary.layout,
          areaM2: collectedListing.detail?.areaM2 ?? collectedListing.summary.areaM2,
          listingUrl: collectedListing.summary.listingUrl,
          detailFetchedAt: collectedListing.detailFetchedAt,
          rawListPath: collectedListing.rawListPath,
          rawDetailPath: collectedListing.rawDetailPath,
          isActive: true
        });
      }

      this.store.completeCrawlRun({
        crawlRunId: crawlRun.id,
        status: result.status,
        coverageSummary: result.coverageSummary,
        errorMessage: result.errorMessage,
        manualActionReason: result.manualActionReason,
        captchaDetected: result.captchaDetected
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown crawl error";
      this.store.completeCrawlRun({
        crawlRunId: crawlRun.id,
        status: "FAILED",
        coverageSummary: null,
        errorMessage: message
      });
    }

    return true;
  }

  async processNextAnalysisRequest(): Promise<boolean> {
    const analysisRequest = this.store.claimNextAnalysisRequest();
    if (!analysisRequest) {
      return false;
    }

    try {
      if (!analysisRequest.latestCrawlRunId) {
        throw new Error("Analysis request does not reference a crawl run.");
      }
      const crawlRun = this.store.getCrawlRun(analysisRequest.latestCrawlRunId);
      if (!crawlRun || crawlRun.status !== "SUCCEEDED") {
        throw new Error("Referenced crawl run is not successful.");
      }

      const listings = this.store.listActiveListingsByCrawlRun(crawlRun.id);
      const grouped = new Map<string, typeof listings>();
      for (const listing of listings) {
        if (!listing.communityId) {
          continue;
        }
        const current = grouped.get(listing.communityId) ?? [];
        current.push(listing);
        grouped.set(listing.communityId, current);
      }

      const communities = this.store.listCommunitiesByIds([...grouped.keys()]);
      const communityById = new Map(communities.map((community) => [community.id, community]));

      const resolvedDestinations = new Map<
        string,
        { longitude: number; latitude: number; raw: unknown; districtText: string | null }
      >();
      for (const resident of analysisRequest.residents) {
        const resolved = await this.communityResolver.resolveDestination(resident.destinationText);
        if (resolved.status !== "RESOLVED" || resolved.longitude === null || resolved.latitude === null) {
          throw new Error(`Failed to resolve destination: ${resident.destinationText}`);
        }
        resolvedDestinations.set(resident.name, {
          longitude: resolved.longitude,
          latitude: resolved.latitude,
          raw: resolved.raw,
          districtText: resolved.districtText
        });
      }

      const candidates = [];
      for (const [communityId, communityListings] of grouped.entries()) {
        const community = communityById.get(communityId);
        if (!community || !isCommunityScorable(community)) {
          continue;
        }

        const qualifyingListings = selectQualifyingListings(communityListings, analysisRequest.maxTotalRentCny);
        if (qualifyingListings.length === 0) {
          continue;
        }

        const routeQueryAt = nowIso();
        const durationsMinutes: number[] = [];
        const routeEvidence: Record<string, unknown> = {};
        let fitsAllResidents = true;

        for (const resident of analysisRequest.residents) {
          const destination = resolvedDestinations.get(resident.name)!;
          const route = await this.amapClient.route({
            mode: resident.mode,
            origin: {
              longitude: community.longitude!,
              latitude: community.latitude!
            },
            destination: {
              longitude: destination.longitude,
              latitude: destination.latitude
            },
            analysisCommuteAt: analysisRequest.analysisCommuteAt
          });

          const minutes = route.durationSeconds / 60;
          durationsMinutes.push(minutes);
          routeEvidence[resident.name] = {
            route: route.raw,
            destination
          };
          if (minutes > resident.maxMinutes) {
            fitsAllResidents = false;
            break;
          }
        }

        if (!fitsAllResidents) {
          continue;
        }

        const commuteBreakdown = buildCommuteBreakdown(
          analysisRequest.residents,
          durationsMinutes,
          analysisRequest.residents.map((resident) => {
            const destination = resolvedDestinations.get(resident.name)!;
            return {
              longitude: destination.longitude,
              latitude: destination.latitude
            };
          })
        ).map((item) => ({
          ...item,
          origin: {
            longitude: community.longitude!,
            latitude: community.latitude!
          }
        }));

        candidates.push({
          community,
          qualifyingListings,
          commuteBreakdown,
          routeEvidence,
          routeQueryAt
        });
      }

      const rankedResults = rankEligibleCandidates(
        candidates,
        analysisRequest.id,
        crawlRun.id,
        analysisRequest.maxTotalRentCny,
        crawlRun.coverageSummary
      );
      this.store.replaceAnalysisResults(analysisRequest.id, rankedResults);
      this.store.completeAnalysisRequest({
        analysisRequestId: analysisRequest.id,
        status: "SUCCEEDED"
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown analysis error";
      this.store.completeAnalysisRequest({
        analysisRequestId: analysisRequest.id,
        status: "FAILED",
        errorMessage: message
      });
    }

    return true;
  }

  private async resolveAndStoreCommunity(name: string, districtText: string | null): Promise<CommunityRecord> {
    const resolved = await this.communityResolver.resolveCommunity(name, districtText);
    return this.store.upsertCommunity({
      name,
      districtText: resolved.districtText,
      amapPoiId: resolved.amapPoiId,
      longitude: resolved.longitude,
      latitude: resolved.latitude,
      resolutionStatus: resolved.status,
      resolutionConfidence: resolved.confidence,
      resolutionNotes: resolved.notes
    });
  }
}
