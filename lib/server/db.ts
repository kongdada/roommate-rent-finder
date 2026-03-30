import Database from "better-sqlite3";

import { DEFAULT_SOURCE_URL, nowIso } from "@/lib/shared/defaults";
import { ensureDirSync, generateId } from "@/lib/server/utils";

const DEFAULT_SOURCE_LABEL = "北京链家种子链接";
const LEGACY_DEFAULT_SOURCE_LABEL = "Beijing Lianjia Seed";

export function initializeSchema(db: Database.Database): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS crawl_source (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      city TEXT NOT NULL,
      url TEXT NOT NULL UNIQUE,
      district_label TEXT,
      rent_bucket_label TEXT,
      house_type_label TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS crawl_run (
      id TEXT PRIMARY KEY,
      city TEXT NOT NULL,
      status TEXT NOT NULL,
      requested_source_ids_json TEXT NOT NULL,
      coverage_summary_json TEXT,
      artifact_dir TEXT,
      error_message TEXT,
      manual_action_reason TEXT,
      captcha_detected INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      started_at TEXT,
      finished_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS community (
      id TEXT PRIMARY KEY,
      city TEXT NOT NULL,
      name TEXT NOT NULL,
      district_text TEXT,
      amap_poi_id TEXT,
      longitude REAL,
      latitude REAL,
      resolution_status TEXT NOT NULL,
      resolution_confidence REAL,
      resolution_notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(city, name, district_text)
    );

    CREATE TABLE IF NOT EXISTS listing (
      listing_id TEXT PRIMARY KEY,
      crawl_run_id TEXT NOT NULL,
      community_id TEXT,
      community_name TEXT NOT NULL,
      city TEXT NOT NULL,
      district_text TEXT,
      title TEXT NOT NULL,
      total_rent_cny INTEGER,
      layout TEXT,
      area_m2 REAL,
      listing_url TEXT NOT NULL,
      detail_fetched_at TEXT,
      raw_list_path TEXT,
      raw_detail_path TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      first_seen_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(crawl_run_id) REFERENCES crawl_run(id),
      FOREIGN KEY(community_id) REFERENCES community(id)
    );

    CREATE TABLE IF NOT EXISTS analysis_request (
      id TEXT PRIMARY KEY,
      city TEXT NOT NULL,
      max_total_rent_cny INTEGER NOT NULL,
      analysis_commute_at TEXT NOT NULL,
      residents_json TEXT NOT NULL,
      status TEXT NOT NULL,
      latest_crawl_run_id TEXT,
      error_message TEXT,
      created_at TEXT NOT NULL,
      started_at TEXT,
      finished_at TEXT,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(latest_crawl_run_id) REFERENCES crawl_run(id)
    );

    CREATE TABLE IF NOT EXISTS analysis_result (
      id TEXT PRIMARY KEY,
      analysis_request_id TEXT NOT NULL,
      crawl_run_id TEXT NOT NULL,
      community_id TEXT NOT NULL,
      community_name TEXT NOT NULL,
      rank INTEGER NOT NULL,
      eligibility_status TEXT NOT NULL,
      lowest_qualifying_rent_cny INTEGER NOT NULL,
      qualifying_listing_count INTEGER NOT NULL,
      min_commute_slack_minutes REAL NOT NULL,
      median_commute_slack_minutes REAL NOT NULL,
      rent_slack_cny INTEGER NOT NULL,
      route_query_at TEXT NOT NULL,
      commute_breakdown_json TEXT NOT NULL,
      evidence_links_json TEXT NOT NULL,
      route_evidence_json TEXT NOT NULL,
      coverage_summary_json TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(analysis_request_id) REFERENCES analysis_request(id) ON DELETE CASCADE,
      FOREIGN KEY(crawl_run_id) REFERENCES crawl_run(id),
      FOREIGN KEY(community_id) REFERENCES community(id),
      UNIQUE(analysis_request_id, community_id)
    );
  `);

  const row = db
    .prepare("SELECT id, label FROM crawl_source WHERE url = ? LIMIT 1")
    .get(DEFAULT_SOURCE_URL) as { id: string; label: string } | undefined;

  if (!row) {
    const timestamp = nowIso();
    db.prepare(`
      INSERT INTO crawl_source (
        id, label, city, url, district_label, rent_bucket_label, house_type_label, is_active, created_at, updated_at
      ) VALUES (?, ?, 'BEIJING', ?, ?, ?, ?, 1, ?, ?)
    `).run(
      generateId("source"),
      DEFAULT_SOURCE_LABEL,
      DEFAULT_SOURCE_URL,
      "Seed",
      "Mixed",
      "整租",
      timestamp,
      timestamp
    );
  } else if (row.label === LEGACY_DEFAULT_SOURCE_LABEL) {
    const timestamp = nowIso();
    db.prepare("UPDATE crawl_source SET label = ?, updated_at = ? WHERE id = ?").run(DEFAULT_SOURCE_LABEL, timestamp, row.id);
  }
}

let singletonDb: Database.Database | null = null;

export function openDatabase(databasePath: string): Database.Database {
  ensureDirSync(databasePath.replace(/\/[^/]+$/, ""));
  const db = new Database(databasePath);
  initializeSchema(db);
  return db;
}

export function setSingletonDatabase(db: Database.Database | null): void {
  singletonDb = db;
}

export function getSingletonDatabase(factory: () => Database.Database): Database.Database {
  if (!singletonDb) {
    singletonDb = factory();
  }

  return singletonDb;
}
