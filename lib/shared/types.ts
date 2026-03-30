export type ResidentMode = "ELECTROBIKE" | "TRANSIT" | "CAR";

export type CrawlRunStatus =
  | "QUEUED"
  | "RUNNING"
  | "SUCCEEDED"
  | "FAILED"
  | "MANUAL_VERIFICATION_REQUIRED";

export type AnalysisStatus = "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED";

export type CommunityResolutionStatus = "PENDING" | "RESOLVED" | "AMBIGUOUS" | "NOT_FOUND";

export interface ResidentRequirement {
  name: string;
  mode: ResidentMode;
  destinationText: string;
  maxMinutes: number;
}

export interface SearchRequest {
  city: "BEIJING";
  maxTotalRentCny: number;
  analysisCommuteAt: string;
  residents: ResidentRequirement[];
}

export interface CommuteBreakdown {
  residentName: string;
  mode: ResidentMode;
  maxMinutes: number;
  durationMinutes: number;
  slackMinutes: number;
  destinationText: string;
  origin: {
    longitude: number;
    latitude: number;
  };
  destination: {
    longitude: number;
    latitude: number;
  };
}

export interface CommunityRecommendation {
  communityName: string;
  location: {
    longitude: number;
    latitude: number;
    districtText: string | null;
  };
  lowestQualifyingRent: number;
  qualifyingListingCount: number;
  commuteBreakdown: CommuteBreakdown[];
  crawlRunId: string;
  evidenceLinks: string[];
  routeQueryAt: string;
  minCommuteSlackMinutes: number;
  medianCommuteSlackMinutes: number;
  rentSlackCny: number;
  coverageSummary: CrawlCoverageSummary | null;
}

export interface CrawlSourceInput {
  label: string;
  url: string;
  districtLabel?: string | null;
  rentBucketLabel?: string | null;
  houseTypeLabel?: string | null;
  isActive?: boolean;
}

export interface CrawlSourceRecord extends CrawlSourceInput {
  id: string;
  city: "BEIJING";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CrawlCoverageSummary {
  sourceCount: number;
  listPageCount: number;
  detailPageCount: number;
  listingCount: number;
  activeListingCount: number;
  communityCount: number;
  stoppedReason?: string | null;
}

export interface CrawlRunRecord {
  id: string;
  city: "BEIJING";
  status: CrawlRunStatus;
  requestedSourceIds: string[];
  coverageSummary: CrawlCoverageSummary | null;
  artifactDir: string | null;
  errorMessage: string | null;
  manualActionReason: string | null;
  captchaDetected: boolean;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  updatedAt: string;
}

export interface CommunityRecord {
  id: string;
  city: "BEIJING";
  name: string;
  districtText: string | null;
  amapPoiId: string | null;
  longitude: number | null;
  latitude: number | null;
  resolutionStatus: CommunityResolutionStatus;
  resolutionConfidence: number | null;
  resolutionNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListingRecord {
  listingId: string;
  crawlRunId: string;
  communityId: string | null;
  communityName: string;
  city: "BEIJING";
  districtText: string | null;
  title: string;
  totalRentCny: number | null;
  layout: string | null;
  areaM2: number | null;
  listingUrl: string;
  detailFetchedAt: string | null;
  rawListPath: string | null;
  rawDetailPath: string | null;
  isActive: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnalysisRequestRecord {
  id: string;
  city: "BEIJING";
  maxTotalRentCny: number;
  analysisCommuteAt: string;
  residents: ResidentRequirement[];
  status: AnalysisStatus;
  latestCrawlRunId: string | null;
  errorMessage: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  updatedAt: string;
}

export interface AnalysisResultRecord {
  id: string;
  analysisRequestId: string;
  crawlRunId: string;
  communityId: string;
  communityName: string;
  rank: number;
  eligibilityStatus: "ELIGIBLE" | "FILTERED_OUT";
  lowestQualifyingRentCny: number;
  qualifyingListingCount: number;
  minCommuteSlackMinutes: number;
  medianCommuteSlackMinutes: number;
  rentSlackCny: number;
  routeQueryAt: string;
  commuteBreakdown: CommuteBreakdown[];
  evidenceLinks: string[];
  routeEvidence: unknown;
  coverageSummary: CrawlCoverageSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface ParsedListingSummary {
  listingId: string;
  title: string;
  communityName: string;
  districtText: string | null;
  totalRentCny: number | null;
  layout: string | null;
  areaM2: number | null;
  listingUrl: string;
}

export interface ParsedDetailResult {
  title?: string | null;
  communityName?: string | null;
  districtText?: string | null;
  totalRentCny?: number | null;
  layout?: string | null;
  areaM2?: number | null;
}

export interface ParsedListPage {
  listings: ParsedListingSummary[];
  nextPageUrl: string | null;
}

export interface ResolvedPlace {
  status: CommunityResolutionStatus;
  confidence: number;
  name: string;
  districtText: string | null;
  longitude: number | null;
  latitude: number | null;
  amapPoiId: string | null;
  notes: string | null;
  raw: unknown;
}
