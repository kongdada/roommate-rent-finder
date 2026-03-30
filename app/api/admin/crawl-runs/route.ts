import { NextResponse } from "next/server";
import { z } from "zod";

import { getOrchestrator, getStore } from "@/lib/server/container";

const crawlRunRequestSchema = z.object({
  sourceIds: z.array(z.string().trim().min(1)).optional()
});

export async function GET(request: Request): Promise<Response> {
  const store = getStore();
  const { searchParams } = new URL(request.url);
  const requestedLimit = Number(searchParams.get("limit") ?? "10");
  const limit = Number.isFinite(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, 50) : 10;
  const recentRuns = store.listRecentCrawlRuns(limit);
  return NextResponse.json({
    latestSuccessful: store.getLatestSuccessfulCrawlRun(),
    recentRuns,
    crawlRuns: recentRuns,
    runs: recentRuns,
    crawlRun: recentRuns[0] ?? null
  });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const payload = crawlRunRequestSchema.parse(await request.json().catch(() => ({})));
    const created = getOrchestrator().queueCrawlRun(payload.sourceIds);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "创建采集任务失败。"
      },
      { status: 400 }
    );
  }
}
