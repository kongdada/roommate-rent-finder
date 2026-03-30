import type {
  AnalysisResultRecord,
  CommuteBreakdown,
  CommunityRecord,
  CrawlCoverageSummary,
  ListingRecord,
  ResidentRequirement
} from "@/lib/shared/types";
import { median } from "@/lib/server/utils";

export interface CommunityCandidateEvaluation {
  community: CommunityRecord;
  qualifyingListings: ListingRecord[];
  commuteBreakdown: CommuteBreakdown[];
  routeEvidence: unknown;
  routeQueryAt: string;
}

export function isCommunityScorable(community: CommunityRecord): boolean {
  return (
    community.resolutionStatus === "RESOLVED" &&
    community.longitude !== null &&
    community.latitude !== null &&
    (community.resolutionConfidence ?? 0) >= 0.65
  );
}

export function selectQualifyingListings(listings: ListingRecord[], maxTotalRentCny: number): ListingRecord[] {
  return listings.filter((listing) => listing.isActive && listing.totalRentCny !== null && listing.totalRentCny <= maxTotalRentCny);
}

export function buildCommuteBreakdown(
  residents: ResidentRequirement[],
  durationsMinutes: number[],
  destinationCoordinates: Array<{ longitude: number; latitude: number }>
): CommuteBreakdown[] {
  return residents.map((resident, index) => {
    const durationMinutes = Number(durationsMinutes[index].toFixed(1));
    return {
      residentName: resident.name,
      mode: resident.mode,
      maxMinutes: resident.maxMinutes,
      durationMinutes,
      slackMinutes: Number((resident.maxMinutes - durationMinutes).toFixed(1)),
      destinationText: resident.destinationText,
      origin: { longitude: 0, latitude: 0 },
      destination: destinationCoordinates[index]
    };
  });
}

export function rankEligibleCandidates(
  candidates: CommunityCandidateEvaluation[],
  analysisRequestId: string,
  crawlRunId: string,
  maxTotalRentCny: number,
  coverageSummary: CrawlCoverageSummary | null
): Omit<AnalysisResultRecord, "id" | "createdAt" | "updatedAt">[] {
  const sorted = [...candidates].sort((left, right) => {
    const leftSlacks = left.commuteBreakdown.map((item) => item.slackMinutes);
    const rightSlacks = right.commuteBreakdown.map((item) => item.slackMinutes);
    const leftMin = Math.min(...leftSlacks);
    const rightMin = Math.min(...rightSlacks);
    if (leftMin !== rightMin) {
      return rightMin - leftMin;
    }

    const leftMedian = median(leftSlacks);
    const rightMedian = median(rightSlacks);
    if (leftMedian !== rightMedian) {
      return rightMedian - leftMedian;
    }

    const leftCheapest = Math.min(...left.qualifyingListings.map((item) => item.totalRentCny ?? Number.MAX_SAFE_INTEGER));
    const rightCheapest = Math.min(...right.qualifyingListings.map((item) => item.totalRentCny ?? Number.MAX_SAFE_INTEGER));
    const leftRentSlack = maxTotalRentCny - leftCheapest;
    const rightRentSlack = maxTotalRentCny - rightCheapest;
    if (leftRentSlack !== rightRentSlack) {
      return rightRentSlack - leftRentSlack;
    }

    if (left.qualifyingListings.length !== right.qualifyingListings.length) {
      return right.qualifyingListings.length - left.qualifyingListings.length;
    }

    return left.community.name.localeCompare(right.community.name, "zh-CN");
  });

  return sorted.slice(0, 5).map((candidate, index) => {
    const slacks = candidate.commuteBreakdown.map((item) => item.slackMinutes);
    const cheapestListing = [...candidate.qualifyingListings].sort(
      (left, right) => (left.totalRentCny ?? Number.MAX_SAFE_INTEGER) - (right.totalRentCny ?? Number.MAX_SAFE_INTEGER)
    )[0];

    return {
      analysisRequestId,
      crawlRunId,
      communityId: candidate.community.id,
      communityName: candidate.community.name,
      rank: index + 1,
      eligibilityStatus: "ELIGIBLE",
      lowestQualifyingRentCny: cheapestListing.totalRentCny ?? 0,
      qualifyingListingCount: candidate.qualifyingListings.length,
      minCommuteSlackMinutes: Math.min(...slacks),
      medianCommuteSlackMinutes: median(slacks),
      rentSlackCny: maxTotalRentCny - (cheapestListing.totalRentCny ?? 0),
      routeQueryAt: candidate.routeQueryAt,
      commuteBreakdown: candidate.commuteBreakdown,
      evidenceLinks: candidate.qualifyingListings.slice(0, 5).map((listing) => listing.listingUrl),
      routeEvidence: candidate.routeEvidence,
      coverageSummary
    };
  });
}
