import { loadEnvConfig } from "@next/env";
import path from "node:path";

import { z } from "zod";

let envLoaded = false;

function ensureEnvLoaded(): void {
  if (envLoaded) {
    return;
  }

  loadEnvConfig(process.cwd());
  envLoaded = true;
}

function optionalTrimmedString() {
  return z.preprocess((value) => {
    if (typeof value !== "string") {
      return value;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }, z.string().trim().min(1).optional());
}

const envSchema = z.object({
  APP_MODE: z.enum(["DEMO", "LIVE"]).default("DEMO"),
  AMAP_KEY: optionalTrimmedString(),
  DATABASE_PATH: z.string().trim().default("./data/app.sqlite"),
  ARTIFACTS_DIR: z.string().trim().default("./data/artifacts"),
  LIANJIA_STORAGE_STATE_PATH: optionalTrimmedString(),
  DEFAULT_COMMUTE_TIME: z.string().trim().default("08:30"),
  CRAWL_PAGE_LIMIT: z.coerce.number().int().min(1).max(50).default(5),
  DETAIL_FETCH_LIMIT_PER_SOURCE: z.coerce.number().int().min(0).max(100).default(12),
  WORKER_POLL_INTERVAL_MS: z.coerce.number().int().min(1000).max(60000).default(5000)
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  ensureEnvLoaded();
  cachedEnv = envSchema.parse({
    APP_MODE: process.env.APP_MODE,
    AMAP_KEY: process.env.AMAP_KEY,
    DATABASE_PATH: process.env.DATABASE_PATH,
    ARTIFACTS_DIR: process.env.ARTIFACTS_DIR,
    LIANJIA_STORAGE_STATE_PATH: process.env.LIANJIA_STORAGE_STATE_PATH,
    DEFAULT_COMMUTE_TIME: process.env.DEFAULT_COMMUTE_TIME,
    CRAWL_PAGE_LIMIT: process.env.CRAWL_PAGE_LIMIT,
    DETAIL_FETCH_LIMIT_PER_SOURCE: process.env.DETAIL_FETCH_LIMIT_PER_SOURCE,
    WORKER_POLL_INTERVAL_MS: process.env.WORKER_POLL_INTERVAL_MS
  });

  return cachedEnv;
}

export function resolveDatabasePath(): string {
  return path.resolve(process.cwd(), getEnv().DATABASE_PATH);
}

export function resolveArtifactsDir(): string {
  return path.resolve(process.cwd(), getEnv().ARTIFACTS_DIR);
}
