import { getNextWorkdayAnalysisTime, normalizeAnalysisCommuteAt, toDatetimeLocalValue } from "@/lib/shared/defaults";
import type {
  AnalysisRequestRecord,
  AnalysisResultRecord,
  CommunityRecommendation,
  CrawlRunRecord,
  CrawlSourceRecord,
  ResidentRequirement,
  SearchRequest
} from "@/lib/shared/types";

export function currency(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return new Intl.NumberFormat("zh-CN", {
    maximumFractionDigits: 0
  }).format(value);
}

export function minutes(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return `${value.toFixed(1)} 分钟`;
}

export function percent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return `${(value * 100).toFixed(0)}%`;
}

export function parseApiList<T>(payload: unknown, keys: string[]): T[] {
  if (Array.isArray(payload)) {
    return payload as T[];
  }

  if (payload && typeof payload === "object") {
    for (const key of keys) {
      const candidate = (payload as Record<string, unknown>)[key];
      if (Array.isArray(candidate)) {
        return candidate as T[];
      }
    }
  }

  return [];
}

export function normalizeSearchRequestDraft(
  draft: Partial<SearchRequest> & { analysisCommuteAt?: string | null }
): SearchRequest {
  return {
    city: "BEIJING",
    maxTotalRentCny: draft.maxTotalRentCny ?? 12000,
    analysisCommuteAt: normalizeAnalysisCommuteAt(draft.analysisCommuteAt || getNextWorkdayAnalysisTime()),
    residents: (draft.residents ?? []).filter(Boolean) as ResidentRequirement[]
  };
}

export function createEmptyResident(index: number): ResidentRequirement {
  return {
    name: `住户${index + 1}`,
    mode: index % 3 === 0 ? "ELECTROBIKE" : index % 3 === 1 ? "TRANSIT" : "CAR",
    destinationText: "",
    maxMinutes: index % 3 === 0 ? 15 : index % 3 === 1 ? 40 : 20
  };
}

export function toLocalInputValue(value: string): string {
  return toDatetimeLocalValue(value);
}

export function getRequestStatusColor(status: string): "success" | "warning" | "danger" | "accent" | "neutral" {
  if (status === "SUCCEEDED") return "success";
  if (status === "FAILED") return "danger";
  if (status === "MANUAL_VERIFICATION_REQUIRED") return "warning";
  if (status === "RUNNING" || status === "QUEUED") return "accent";
  return "neutral";
}

export function formatResidentMode(mode: string): string {
  if (mode === "ELECTROBIKE") return "电动车";
  if (mode === "TRANSIT") return "公共交通";
  if (mode === "CAR") return "开车";
  return mode;
}

export function formatRunStatus(status: string): string {
  if (status === "QUEUED") return "排队中";
  if (status === "RUNNING") return "运行中";
  if (status === "SUCCEEDED") return "已完成";
  if (status === "FAILED") return "失败";
  if (status === "MANUAL_VERIFICATION_REQUIRED") return "需要人工验证";
  return status;
}

export function normalizeSearchRecord(payload: unknown): AnalysisRequestRecord | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }
  const candidate = payload as { request?: AnalysisRequestRecord; analysisRequest?: AnalysisRequestRecord; search?: AnalysisRequestRecord };
  return candidate.request ?? candidate.analysisRequest ?? candidate.search ?? null;
}

export function normalizeCrawlRunRecord(payload: unknown): CrawlRunRecord | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }
  const candidate = payload as { crawlRun?: CrawlRunRecord; run?: CrawlRunRecord };
  return candidate.crawlRun ?? candidate.run ?? null;
}

export function normalizeSources(payload: unknown): CrawlSourceRecord[] {
  return parseApiList<CrawlSourceRecord>(payload, ["sources", "crawlSources"]);
}

export function mapAnalysisResults(payload: unknown): CommunityRecommendation[] {
  const results = parseApiList<AnalysisResultRecord>(payload, ["results", "analysisResults"]);
  return results.map((result) => ({
    communityName: result.communityName,
    location: {
      longitude: 0,
      latitude: 0,
      districtText: null
    },
    lowestQualifyingRent: result.lowestQualifyingRentCny,
    qualifyingListingCount: result.qualifyingListingCount,
    commuteBreakdown: result.commuteBreakdown,
    crawlRunId: result.crawlRunId,
    evidenceLinks: result.evidenceLinks,
    routeQueryAt: result.routeQueryAt,
    minCommuteSlackMinutes: result.minCommuteSlackMinutes,
    medianCommuteSlackMinutes: result.medianCommuteSlackMinutes,
    rentSlackCny: result.rentSlackCny,
    coverageSummary: result.coverageSummary
  }));
}
