import Database from "better-sqlite3";

import { nowIso } from "@/lib/shared/defaults";
import type {
  AnalysisRequestRecord,
  AnalysisResultRecord,
  AnalysisStatus,
  CommunityRecord,
  CrawlCoverageSummary,
  CrawlRunRecord,
  CrawlRunStatus,
  CrawlSourceInput,
  CrawlSourceRecord,
  ListingRecord,
  ResidentRequirement
} from "@/lib/shared/types";
import { initializeSchema } from "@/lib/server/db";
import { generateId, isTruthyInteger } from "@/lib/server/utils";

function parseJson<T>(value: string | null): T | null {
  if (!value) {
    return null;
  }
  return JSON.parse(value) as T;
}

function serializeJson(value: unknown): string {
  return JSON.stringify(value);
}

function mapCrawlSource(row: Record<string, unknown>): CrawlSourceRecord {
  return {
    id: String(row.id),
    label: String(row.label),
    city: "BEIJING",
    url: String(row.url),
    districtLabel: row.district_label ? String(row.district_label) : null,
    rentBucketLabel: row.rent_bucket_label ? String(row.rent_bucket_label) : null,
    houseTypeLabel: row.house_type_label ? String(row.house_type_label) : null,
    isActive: isTruthyInteger(row.is_active),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}

function mapCrawlRun(row: Record<string, unknown>): CrawlRunRecord {
  return {
    id: String(row.id),
    city: "BEIJING",
    status: String(row.status) as CrawlRunStatus,
    requestedSourceIds: parseJson<string[]>(String(row.requested_source_ids_json)) ?? [],
    coverageSummary: parseJson<CrawlCoverageSummary>(row.coverage_summary_json ? String(row.coverage_summary_json) : null),
    artifactDir: row.artifact_dir ? String(row.artifact_dir) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    manualActionReason: row.manual_action_reason ? String(row.manual_action_reason) : null,
    captchaDetected: isTruthyInteger(row.captcha_detected),
    createdAt: String(row.created_at),
    startedAt: row.started_at ? String(row.started_at) : null,
    finishedAt: row.finished_at ? String(row.finished_at) : null,
    updatedAt: String(row.updated_at)
  };
}

function mapCommunity(row: Record<string, unknown>): CommunityRecord {
  return {
    id: String(row.id),
    city: "BEIJING",
    name: String(row.name),
    districtText: row.district_text ? String(row.district_text) : null,
    amapPoiId: row.amap_poi_id ? String(row.amap_poi_id) : null,
    longitude: row.longitude === null ? null : Number(row.longitude),
    latitude: row.latitude === null ? null : Number(row.latitude),
    resolutionStatus: String(row.resolution_status) as CommunityRecord["resolutionStatus"],
    resolutionConfidence: row.resolution_confidence === null ? null : Number(row.resolution_confidence),
    resolutionNotes: row.resolution_notes ? String(row.resolution_notes) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}

function mapListing(row: Record<string, unknown>): ListingRecord {
  return {
    listingId: String(row.listing_id),
    crawlRunId: String(row.crawl_run_id),
    communityId: row.community_id ? String(row.community_id) : null,
    communityName: String(row.community_name),
    city: "BEIJING",
    districtText: row.district_text ? String(row.district_text) : null,
    title: String(row.title),
    totalRentCny: row.total_rent_cny === null ? null : Number(row.total_rent_cny),
    layout: row.layout ? String(row.layout) : null,
    areaM2: row.area_m2 === null ? null : Number(row.area_m2),
    listingUrl: String(row.listing_url),
    detailFetchedAt: row.detail_fetched_at ? String(row.detail_fetched_at) : null,
    rawListPath: row.raw_list_path ? String(row.raw_list_path) : null,
    rawDetailPath: row.raw_detail_path ? String(row.raw_detail_path) : null,
    isActive: isTruthyInteger(row.is_active),
    firstSeenAt: String(row.first_seen_at),
    lastSeenAt: String(row.last_seen_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}

function mapAnalysisRequest(row: Record<string, unknown>): AnalysisRequestRecord {
  return {
    id: String(row.id),
    city: "BEIJING",
    maxTotalRentCny: Number(row.max_total_rent_cny),
    analysisCommuteAt: String(row.analysis_commute_at),
    residents: parseJson<ResidentRequirement[]>(String(row.residents_json)) ?? [],
    status: String(row.status) as AnalysisStatus,
    latestCrawlRunId: row.latest_crawl_run_id ? String(row.latest_crawl_run_id) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    createdAt: String(row.created_at),
    startedAt: row.started_at ? String(row.started_at) : null,
    finishedAt: row.finished_at ? String(row.finished_at) : null,
    updatedAt: String(row.updated_at)
  };
}

function mapAnalysisResult(row: Record<string, unknown>): AnalysisResultRecord {
  return {
    id: String(row.id),
    analysisRequestId: String(row.analysis_request_id),
    crawlRunId: String(row.crawl_run_id),
    communityId: String(row.community_id),
    communityName: String(row.community_name),
    rank: Number(row.rank),
    eligibilityStatus: String(row.eligibility_status) as AnalysisResultRecord["eligibilityStatus"],
    lowestQualifyingRentCny: Number(row.lowest_qualifying_rent_cny),
    qualifyingListingCount: Number(row.qualifying_listing_count),
    minCommuteSlackMinutes: Number(row.min_commute_slack_minutes),
    medianCommuteSlackMinutes: Number(row.median_commute_slack_minutes),
    rentSlackCny: Number(row.rent_slack_cny),
    routeQueryAt: String(row.route_query_at),
    commuteBreakdown: parseJson( String(row.commute_breakdown_json)) ?? [],
    evidenceLinks: parseJson(String(row.evidence_links_json)) ?? [],
    routeEvidence: parseJson(String(row.route_evidence_json)),
    coverageSummary: parseJson<CrawlCoverageSummary>(row.coverage_summary_json ? String(row.coverage_summary_json) : null),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}

export class RoommateRentStore {
  constructor(readonly db: Database.Database) {
    initializeSchema(this.db);
  }

  listCrawlSources(): CrawlSourceRecord[] {
    const rows = this.db.prepare("SELECT * FROM crawl_source ORDER BY is_active DESC, updated_at DESC").all() as Record<
      string,
      unknown
    >[];
    return rows.map(mapCrawlSource);
  }

  getCrawlSourcesByIds(ids: string[]): CrawlSourceRecord[] {
    if (ids.length === 0) {
      return [];
    }
    const placeholders = ids.map(() => "?").join(", ");
    const rows = this.db.prepare(`SELECT * FROM crawl_source WHERE id IN (${placeholders})`).all(...ids) as Record<
      string,
      unknown
    >[];
    return rows.map(mapCrawlSource);
  }

  upsertCrawlSource(input: CrawlSourceInput & { id?: string }): CrawlSourceRecord {
    const timestamp = nowIso();
    const existing = this.db
      .prepare("SELECT * FROM crawl_source WHERE url = ? LIMIT 1")
      .get(input.url) as Record<string, unknown> | undefined;

    if (existing) {
      this.db.prepare(`
        UPDATE crawl_source
        SET label = ?, district_label = ?, rent_bucket_label = ?, house_type_label = ?, is_active = ?, updated_at = ?
        WHERE id = ?
      `).run(
        input.label,
        input.districtLabel ?? null,
        input.rentBucketLabel ?? null,
        input.houseTypeLabel ?? null,
        input.isActive === false ? 0 : 1,
        timestamp,
        String(existing.id)
      );
      return this.getCrawlSource(String(existing.id))!;
    }

    const id = input.id ?? generateId("source");
    this.db.prepare(`
      INSERT INTO crawl_source (
        id, label, city, url, district_label, rent_bucket_label, house_type_label, is_active, created_at, updated_at
      ) VALUES (?, ?, 'BEIJING', ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.label,
      input.url,
      input.districtLabel ?? null,
      input.rentBucketLabel ?? null,
      input.houseTypeLabel ?? null,
      input.isActive === false ? 0 : 1,
      timestamp,
      timestamp
    );
    return this.getCrawlSource(id)!;
  }

  getCrawlSource(id: string): CrawlSourceRecord | null {
    const row = this.db.prepare("SELECT * FROM crawl_source WHERE id = ? LIMIT 1").get(id) as Record<string, unknown> | undefined;
    return row ? mapCrawlSource(row) : null;
  }

  createCrawlRun(sourceIds: string[], artifactDir: string | null, id = generateId("crawl")): CrawlRunRecord {
    const timestamp = nowIso();
    this.db.prepare(`
      INSERT INTO crawl_run (
        id, city, status, requested_source_ids_json, coverage_summary_json, artifact_dir, error_message, manual_action_reason,
        captcha_detected, created_at, started_at, finished_at, updated_at
      ) VALUES (?, 'BEIJING', 'QUEUED', ?, NULL, ?, NULL, NULL, 0, ?, NULL, NULL, ?)
    `).run(id, serializeJson(sourceIds), artifactDir, timestamp, timestamp);

    return this.getCrawlRun(id)!;
  }

  getCrawlRun(id: string): CrawlRunRecord | null {
    const row = this.db.prepare("SELECT * FROM crawl_run WHERE id = ? LIMIT 1").get(id) as Record<string, unknown> | undefined;
    return row ? mapCrawlRun(row) : null;
  }

  claimNextCrawlRun(): CrawlRunRecord | null {
    const queued = this.db
      .prepare("SELECT id FROM crawl_run WHERE status = 'QUEUED' ORDER BY created_at ASC LIMIT 1")
      .get() as { id: string } | undefined;
    if (!queued) {
      return null;
    }

    const timestamp = nowIso();
    this.db.prepare(`
      UPDATE crawl_run SET status = 'RUNNING', started_at = ?, updated_at = ? WHERE id = ? AND status = 'QUEUED'
    `).run(timestamp, timestamp, queued.id);

    return this.getCrawlRun(queued.id);
  }

  completeCrawlRun(input: {
    crawlRunId: string;
    status: Exclude<CrawlRunStatus, "QUEUED" | "RUNNING">;
    coverageSummary: CrawlCoverageSummary | null;
    errorMessage?: string | null;
    manualActionReason?: string | null;
    captchaDetected?: boolean;
  }): void {
    const timestamp = nowIso();
    this.db.prepare(`
      UPDATE crawl_run
      SET status = ?, coverage_summary_json = ?, error_message = ?, manual_action_reason = ?, captcha_detected = ?, finished_at = ?, updated_at = ?
      WHERE id = ?
    `).run(
      input.status,
      input.coverageSummary ? serializeJson(input.coverageSummary) : null,
      input.errorMessage ?? null,
      input.manualActionReason ?? null,
      input.captchaDetected ? 1 : 0,
      timestamp,
      timestamp,
      input.crawlRunId
    );
  }

  getLatestSuccessfulCrawlRun(): CrawlRunRecord | null {
    const row = this.db
      .prepare("SELECT * FROM crawl_run WHERE status = 'SUCCEEDED' ORDER BY finished_at DESC, created_at DESC LIMIT 1")
      .get() as Record<string, unknown> | undefined;
    return row ? mapCrawlRun(row) : null;
  }

  listRecentCrawlRuns(limit = 10): CrawlRunRecord[] {
    const rows = this.db.prepare("SELECT * FROM crawl_run ORDER BY created_at DESC LIMIT ?").all(limit) as Record<
      string,
      unknown
    >[];
    return rows.map(mapCrawlRun);
  }

  upsertCommunity(input: {
    name: string;
    districtText?: string | null;
    amapPoiId?: string | null;
    longitude?: number | null;
    latitude?: number | null;
    resolutionStatus: CommunityRecord["resolutionStatus"];
    resolutionConfidence?: number | null;
    resolutionNotes?: string | null;
  }): CommunityRecord {
    const timestamp = nowIso();
    const existing = this.db
      .prepare("SELECT * FROM community WHERE city = 'BEIJING' AND name = ? AND district_text IS ? LIMIT 1")
      .get(input.name, input.districtText ?? null) as Record<string, unknown> | undefined;

    if (existing) {
      this.db.prepare(`
        UPDATE community
        SET amap_poi_id = ?, longitude = ?, latitude = ?, resolution_status = ?, resolution_confidence = ?, resolution_notes = ?, updated_at = ?
        WHERE id = ?
      `).run(
        input.amapPoiId ?? existing.amap_poi_id ?? null,
        input.longitude ?? existing.longitude ?? null,
        input.latitude ?? existing.latitude ?? null,
        input.resolutionStatus,
        input.resolutionConfidence ?? existing.resolution_confidence ?? null,
        input.resolutionNotes ?? existing.resolution_notes ?? null,
        timestamp,
        String(existing.id)
      );
      return this.getCommunity(String(existing.id))!;
    }

    const id = generateId("community");
    this.db.prepare(`
      INSERT INTO community (
        id, city, name, district_text, amap_poi_id, longitude, latitude, resolution_status, resolution_confidence, resolution_notes, created_at, updated_at
      ) VALUES (?, 'BEIJING', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.name,
      input.districtText ?? null,
      input.amapPoiId ?? null,
      input.longitude ?? null,
      input.latitude ?? null,
      input.resolutionStatus,
      input.resolutionConfidence ?? null,
      input.resolutionNotes ?? null,
      timestamp,
      timestamp
    );
    return this.getCommunity(id)!;
  }

  getCommunity(id: string): CommunityRecord | null {
    const row = this.db.prepare("SELECT * FROM community WHERE id = ? LIMIT 1").get(id) as Record<string, unknown> | undefined;
    return row ? mapCommunity(row) : null;
  }

  listCommunitiesByIds(ids: string[]): CommunityRecord[] {
    if (ids.length === 0) {
      return [];
    }
    const placeholders = ids.map(() => "?").join(", ");
    const rows = this.db.prepare(`SELECT * FROM community WHERE id IN (${placeholders})`).all(...ids) as Record<
      string,
      unknown
    >[];
    return rows.map(mapCommunity);
  }

  upsertListing(input: {
    crawlRunId: string;
    communityId?: string | null;
    communityName: string;
    districtText?: string | null;
    listingId: string;
    title: string;
    totalRentCny?: number | null;
    layout?: string | null;
    areaM2?: number | null;
    listingUrl: string;
    detailFetchedAt?: string | null;
    rawListPath?: string | null;
    rawDetailPath?: string | null;
    isActive?: boolean;
  }): ListingRecord {
    const timestamp = nowIso();
    const existing = this.db
      .prepare("SELECT * FROM listing WHERE listing_id = ? LIMIT 1")
      .get(input.listingId) as Record<string, unknown> | undefined;

    if (existing) {
      this.db.prepare(`
        UPDATE listing
        SET crawl_run_id = ?, community_id = ?, community_name = ?, district_text = ?, title = ?, total_rent_cny = ?, layout = ?, area_m2 = ?,
            listing_url = ?, detail_fetched_at = ?, raw_list_path = ?, raw_detail_path = ?, is_active = ?, last_seen_at = ?, updated_at = ?
        WHERE listing_id = ?
      `).run(
        input.crawlRunId,
        input.communityId ?? existing.community_id ?? null,
        input.communityName,
        input.districtText ?? null,
        input.title,
        input.totalRentCny ?? null,
        input.layout ?? null,
        input.areaM2 ?? null,
        input.listingUrl,
        input.detailFetchedAt ?? existing.detail_fetched_at ?? null,
        input.rawListPath ?? existing.raw_list_path ?? null,
        input.rawDetailPath ?? existing.raw_detail_path ?? null,
        input.isActive === false ? 0 : 1,
        timestamp,
        timestamp,
        input.listingId
      );
      return this.getListing(input.listingId)!;
    }

    this.db.prepare(`
      INSERT INTO listing (
        listing_id, crawl_run_id, community_id, community_name, city, district_text, title, total_rent_cny, layout, area_m2,
        listing_url, detail_fetched_at, raw_list_path, raw_detail_path, is_active, first_seen_at, last_seen_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'BEIJING', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      input.listingId,
      input.crawlRunId,
      input.communityId ?? null,
      input.communityName,
      input.districtText ?? null,
      input.title,
      input.totalRentCny ?? null,
      input.layout ?? null,
      input.areaM2 ?? null,
      input.listingUrl,
      input.detailFetchedAt ?? null,
      input.rawListPath ?? null,
      input.rawDetailPath ?? null,
      input.isActive === false ? 0 : 1,
      timestamp,
      timestamp,
      timestamp,
      timestamp
    );
    return this.getListing(input.listingId)!;
  }

  getListing(listingId: string): ListingRecord | null {
    const row = this.db.prepare("SELECT * FROM listing WHERE listing_id = ? LIMIT 1").get(listingId) as Record<
      string,
      unknown
    > | undefined;
    return row ? mapListing(row) : null;
  }

  listActiveListingsByCrawlRun(crawlRunId: string): ListingRecord[] {
    const rows = this.db
      .prepare("SELECT * FROM listing WHERE crawl_run_id = ? AND is_active = 1 ORDER BY total_rent_cny ASC, community_name ASC")
      .all(crawlRunId) as Record<string, unknown>[];
    return rows.map(mapListing);
  }

  createAnalysisRequest(input: {
    maxTotalRentCny: number;
    analysisCommuteAt: string;
    residents: ResidentRequirement[];
    latestCrawlRunId: string;
  }): AnalysisRequestRecord {
    const timestamp = nowIso();
    const id = generateId("analysis");
    this.db.prepare(`
      INSERT INTO analysis_request (
        id, city, max_total_rent_cny, analysis_commute_at, residents_json, status, latest_crawl_run_id, error_message, created_at, started_at, finished_at, updated_at
      ) VALUES (?, 'BEIJING', ?, ?, ?, 'QUEUED', ?, NULL, ?, NULL, NULL, ?)
    `).run(
      id,
      input.maxTotalRentCny,
      input.analysisCommuteAt,
      serializeJson(input.residents),
      input.latestCrawlRunId,
      timestamp,
      timestamp
    );
    return this.getAnalysisRequest(id)!;
  }

  getAnalysisRequest(id: string): AnalysisRequestRecord | null {
    const row = this.db.prepare("SELECT * FROM analysis_request WHERE id = ? LIMIT 1").get(id) as Record<
      string,
      unknown
    > | undefined;
    return row ? mapAnalysisRequest(row) : null;
  }

  claimNextAnalysisRequest(): AnalysisRequestRecord | null {
    const queued = this.db
      .prepare("SELECT id FROM analysis_request WHERE status = 'QUEUED' ORDER BY created_at ASC LIMIT 1")
      .get() as { id: string } | undefined;
    if (!queued) {
      return null;
    }
    const timestamp = nowIso();
    this.db.prepare(`
      UPDATE analysis_request SET status = 'RUNNING', started_at = ?, updated_at = ? WHERE id = ? AND status = 'QUEUED'
    `).run(timestamp, timestamp, queued.id);
    return this.getAnalysisRequest(queued.id);
  }

  completeAnalysisRequest(input: {
    analysisRequestId: string;
    status: Exclude<AnalysisStatus, "QUEUED" | "RUNNING">;
    errorMessage?: string | null;
  }): void {
    const timestamp = nowIso();
    this.db.prepare(`
      UPDATE analysis_request SET status = ?, error_message = ?, finished_at = ?, updated_at = ? WHERE id = ?
    `).run(input.status, input.errorMessage ?? null, timestamp, timestamp, input.analysisRequestId);
  }

  replaceAnalysisResults(analysisRequestId: string, results: Omit<AnalysisResultRecord, "id" | "createdAt" | "updatedAt">[]): void {
    const timestamp = nowIso();
    const transaction = this.db.transaction(() => {
      this.db.prepare("DELETE FROM analysis_result WHERE analysis_request_id = ?").run(analysisRequestId);

      const insertStatement = this.db.prepare(`
        INSERT INTO analysis_result (
          id, analysis_request_id, crawl_run_id, community_id, community_name, rank, eligibility_status,
          lowest_qualifying_rent_cny, qualifying_listing_count, min_commute_slack_minutes, median_commute_slack_minutes,
          rent_slack_cny, route_query_at, commute_breakdown_json, evidence_links_json, route_evidence_json, coverage_summary_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const result of results) {
        insertStatement.run(
          generateId("result"),
          result.analysisRequestId,
          result.crawlRunId,
          result.communityId,
          result.communityName,
          result.rank,
          result.eligibilityStatus,
          result.lowestQualifyingRentCny,
          result.qualifyingListingCount,
          result.minCommuteSlackMinutes,
          result.medianCommuteSlackMinutes,
          result.rentSlackCny,
          result.routeQueryAt,
          serializeJson(result.commuteBreakdown),
          serializeJson(result.evidenceLinks),
          serializeJson(result.routeEvidence),
          result.coverageSummary ? serializeJson(result.coverageSummary) : null,
          timestamp,
          timestamp
        );
      }
    });

    transaction();
  }

  listAnalysisResults(analysisRequestId: string): AnalysisResultRecord[] {
    const rows = this.db
      .prepare("SELECT * FROM analysis_result WHERE analysis_request_id = ? ORDER BY rank ASC, community_name ASC")
      .all(analysisRequestId) as Record<string, unknown>[];
    return rows.map(mapAnalysisResult);
  }
}
