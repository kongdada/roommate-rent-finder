import { NextResponse } from "next/server";

import { getStore } from "@/lib/server/container";

export async function GET(_: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  const store = getStore();
  const analysisRequest = store.getAnalysisRequest(id);

  if (!analysisRequest) {
    return NextResponse.json({ error: "没有找到对应的分析任务。" }, { status: 404 });
  }

  const analysisResults = store.listAnalysisResults(id);
  const communities = store.listCommunitiesByIds(analysisResults.map((item) => item.communityId));
  const communitiesById = new Map(communities.map((community) => [community.id, community]));
  const crawlRun = analysisRequest.latestCrawlRunId ? store.getCrawlRun(analysisRequest.latestCrawlRunId) : null;

  const recommendations = analysisResults.map((result) => {
    const community = communitiesById.get(result.communityId);
    return {
      communityName: result.communityName,
      location: {
        longitude: community?.longitude ?? null,
        latitude: community?.latitude ?? null,
        districtText: community?.districtText ?? null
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
    };
  });

  return NextResponse.json({
    request: analysisRequest,
    analysisRequest,
    search: analysisRequest,
    crawlRun,
    recommendations,
    results: recommendations
  });
}
