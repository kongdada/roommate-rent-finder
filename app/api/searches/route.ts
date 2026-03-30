import { NextResponse } from "next/server";

import { getOrchestrator } from "@/lib/server/container";

export async function POST(request: Request): Promise<Response> {
  try {
    const payload = await request.json();
    const created = getOrchestrator().createSearchRequest(payload);
    return NextResponse.json(
      {
        id: created.id,
        status: created.status
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "创建分析任务失败。"
      },
      { status: 400 }
    );
  }
}
