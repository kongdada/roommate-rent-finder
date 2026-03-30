"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Route } from "next";

import { currency, formatResidentMode, formatRunStatus, getRequestStatusColor, minutes, parseApiList } from "@/components/app-utils";
import type {
  AnalysisRequestRecord,
  CommunityRecommendation,
  CrawlCoverageSummary,
  CrawlRunRecord
} from "@/lib/shared/types";
import { CoverageSummaryCard, EmptyState, RecommendationCard, StatusChip } from "@/components/ui";

type SearchResponse = {
  request?: AnalysisRequestRecord;
  analysisRequest?: AnalysisRequestRecord;
  search?: AnalysisRequestRecord;
  results?: CommunityRecommendation[];
  recommendations?: CommunityRecommendation[];
  crawlRun?: CrawlRunRecord;
  crawlCoverage?: CrawlCoverageSummary;
};

export function ResultsPanel({ searchId }: { searchId: string }) {
  const [request, setRequest] = useState<AnalysisRequestRecord | null>(null);
  const [results, setResults] = useState<CommunityRecommendation[]>([]);
  const [crawlRun, setCrawlRun] = useState<CrawlRunRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/searches/${searchId}`);
      const payload = (await response.json().catch(() => null)) as SearchResponse | null;

      if (!active) {
        return;
      }

      if (!response.ok) {
        setError((payload as { error?: string } | null)?.error ?? "加载分析结果失败。");
        setLoading(false);
        return;
      }

      const requestCandidate =
        (payload as { request?: AnalysisRequestRecord; analysisRequest?: AnalysisRequestRecord; search?: AnalysisRequestRecord } | null)
          ?.request ??
        (payload as { request?: AnalysisRequestRecord; analysisRequest?: AnalysisRequestRecord; search?: AnalysisRequestRecord } | null)
          ?.analysisRequest ??
        (payload as { request?: AnalysisRequestRecord; analysisRequest?: AnalysisRequestRecord; search?: AnalysisRequestRecord } | null)
          ?.search ??
        null;
      setRequest(requestCandidate);
      setResults(parseApiList<CommunityRecommendation>(payload, ["results", "recommendations"]));
      setCrawlRun((payload as { crawlRun?: CrawlRunRecord } | null)?.crawlRun ?? null);
      setLoading(false);
    }

    void load();

    return () => {
      active = false;
    };
  }, [searchId]);

  if (loading) {
    return <div className="panel">正在加载分析结果...</div>;
  }

  if (error) {
    return <div className="toast" data-tone="danger">{error}</div>;
  }

  if (!request) {
    return (
      <EmptyState
        title="没有找到分析任务"
        description="当前链接对应的分析任务不存在。你可以返回首页重新发起一次分析。"
        action={<Link className="primary-button" href="/">返回首页</Link>}
      />
    );
  }

  return (
    <div className="grid">
      <section className="hero-card fade-in">
        <div className="hero-grid" style={{ gridTemplateColumns: "1.3fr 0.85fr" }}>
          <div>
            <span className="hero-kicker">分析结果</span>
            <h1 className="hero-title" style={{ maxWidth: "14ch" }}>
              给出可解释的小区排序，而不是模糊片区。
            </h1>
            <p className="hero-text">
              这是严格筛选的结果：只有房租满足、并且所有住户都通过通勤门槛的小区才会留下来。最终结果按余量排序，所以更稳妥的候选会排在前面。
            </p>
          </div>
          <div className="hero-panel">
            <div className="stat-grid">
              <div className="stat-card">
                <div className="stat-label">状态</div>
                <div className="stat-value">
                  <StatusChip tone={getRequestStatusColor(request.status)}>
                    {formatRunStatus(request.status)}
                  </StatusChip>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">预算</div>
                <div className="stat-value">{currency(request.maxTotalRentCny)}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">出发时间</div>
                <div className="stat-value">{request.analysisCommuteAt.slice(0, 16)}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">住户数</div>
                <div className="stat-value">{request.residents.length}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="two-column">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2 className="panel-title">Top 5 推荐小区</h2>
              <p className="panel-description">
                每张结果卡都带有通勤证据、房源来源链接，以及生成这次结果所依据的采集任务。
              </p>
            </div>
            {crawlRun ? (
              <Link className="ghost-button" href={`/admin/crawl-runs/${crawlRun.id}` as Route}>
                查看采集详情
              </Link>
            ) : null}
          </div>

          {results.length === 0 ? (
            <EmptyState
              title="没有符合条件的小区"
              description="可能是后台还没有算完，也可能是严格筛选后所有候选都被剔除了。"
            />
          ) : (
            <div className="result-list">
              {results.slice(0, 5).map((recommendation, index) => (
                <div key={`${recommendation.communityName}-${index}`}>
                  <RecommendationCard recommendation={recommendation} />
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="stack">
          <CoverageSummaryCard coverage={results[0]?.coverageSummary ?? crawlRun?.coverageSummary ?? null} />
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2 className="panel-title">本次需求摘要</h2>
                <p className="panel-description">分析请求会被保留下来，方便你之后回溯这次推荐是怎么得出的。</p>
              </div>
            </div>
            <div className="summary-list">
              <div className="summary-card">
                <div className="field-label">分析任务 ID</div>
                <div className="monospace">{request.id}</div>
              </div>
              <div className="summary-card">
                <div className="field-label">关联采集任务</div>
                <div className="monospace">{crawlRun?.id ?? request.latestCrawlRunId ?? "未知"}</div>
              </div>
              <div className="summary-card">
                <div className="field-label">住户条件</div>
                <div className="grid" style={{ gap: "0.6rem" }}>
                  {request.residents.map((resident) => (
                    <div key={resident.name} className="note-card">
                      <strong>{resident.name}</strong>
                      <div className="helper-text">
                        {formatResidentMode(resident.mode)} · {resident.destinationText || "未填写目的地"} · {minutes(resident.maxMinutes)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
