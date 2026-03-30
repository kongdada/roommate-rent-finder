import { NextResponse } from "next/server";

import { getOrchestrator, getStore } from "@/lib/server/container";

export async function GET(): Promise<Response> {
  return NextResponse.json({
    sources: getStore().listCrawlSources()
  });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const payload = await request.json();
    const source = getOrchestrator().createCrawlSource(payload);
    return NextResponse.json({ source }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "保存采集来源失败。"
      },
      { status: 400 }
    );
  }
}
