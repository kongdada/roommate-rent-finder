import { NextResponse } from "next/server";

import { getStore } from "@/lib/server/container";

export async function GET(_: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  const store = getStore();
  const crawlRun = store.getCrawlRun(id);
  if (!crawlRun) {
    return NextResponse.json({ error: "没有找到对应的采集任务。" }, { status: 404 });
  }

  const sources = store.getCrawlSourcesByIds(crawlRun.requestedSourceIds);
  return NextResponse.json({
    crawlRun,
    run: crawlRun,
    sources,
    crawlSources: sources,
    artifacts: []
  });
}
