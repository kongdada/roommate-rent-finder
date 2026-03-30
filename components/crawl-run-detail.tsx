"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { normalizeSources, percent } from "@/components/app-utils";
import type { CrawlRunRecord, CrawlSourceRecord } from "@/lib/shared/types";
import { CrawlRunHeader, EmptyState, SourceMeta, StatusChip } from "@/components/ui";

type CrawlRunDetailResponse = {
  crawlRun?: CrawlRunRecord;
  run?: CrawlRunRecord;
  sources?: CrawlSourceRecord[];
  crawlSources?: CrawlSourceRecord[];
  artifacts?: Array<{ label: string; href: string }>;
};

export function CrawlRunDetailPanel({ runId }: { runId: string }) {
  const [run, setRun] = useState<CrawlRunRecord | null>(null);
  const [sources, setSources] = useState<CrawlSourceRecord[]>([]);
  const [artifacts, setArtifacts] = useState<Array<{ label: string; href: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/admin/crawl-runs/${runId}`);
      const payload = (await response.json().catch(() => null)) as CrawlRunDetailResponse | null;

      if (!active) return;

      if (!response.ok) {
        setError((payload as { error?: string } | null)?.error ?? "加载采集任务详情失败。");
        setLoading(false);
        return;
      }

      setRun((payload as { crawlRun?: CrawlRunRecord; run?: CrawlRunRecord } | null)?.crawlRun ?? (payload as { crawlRun?: CrawlRunRecord; run?: CrawlRunRecord } | null)?.run ?? null);
      setSources(normalizeSources(payload));
      setArtifacts((payload?.artifacts ?? []) as Array<{ label: string; href: string }>);
      setLoading(false);
    }

    void load();

    return () => {
      active = false;
    };
  }, [runId]);

  if (loading) {
    return <div className="panel">正在加载采集详情...</div>;
  }

  if (error) {
    return <div className="toast" data-tone="danger">{error}</div>;
  }

  if (!run) {
    return (
      <EmptyState
        title="没有找到采集任务"
        description="当前链接对应的采集任务不存在。"
        action={<Link className="primary-button" href="/admin/sources">返回来源管理</Link>}
      />
    );
  }

  return (
    <div className="grid">
      <CrawlRunHeader run={run} />

      <div className="two-column">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2 className="panel-title">采集分区</h2>
              <p className="panel-description">这次采集任务使用的是当前启用的北京来源列表。</p>
            </div>
          </div>
          <div className="source-list">
            {sources.length === 0 ? (
              <EmptyState title="没有关联来源" description="后端没有把这次任务对应的来源列表返回出来。" />
            ) : (
              sources.map((source) => (
                <div key={source.id} className="source-card">
                  <div className="inline-row" style={{ justifyContent: "space-between" }}>
                    <strong>{source.label}</strong>
                    <StatusChip tone={source.isActive ? "success" : "warning"}>
                      {source.isActive ? "启用中" : "已暂停"}
                    </StatusChip>
                  </div>
                  <div className="source-url monospace" style={{ marginTop: "0.65rem" }}>
                    {source.url}
                  </div>
                  <div style={{ marginTop: "0.85rem" }}>
                    <SourceMeta source={source} />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <aside className="stack">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2 className="panel-title">覆盖情况与产物</h2>
                <p className="panel-description">采集产物会被保留下来，方便审计和人工复核。</p>
              </div>
            </div>
            {run.coverageSummary ? (
              <div className="grid two-up">
                <div className="stat-card">
                  <div className="stat-label">房源覆盖</div>
                  <div className="stat-value">{run.coverageSummary.listingCount}</div>
                  <div className="stat-caption">已归一化的房源记录</div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">在租房源</div>
                  <div className="stat-value">{run.coverageSummary.activeListingCount}</div>
                  <div className="stat-caption">{percent(run.coverageSummary.activeListingCount / Math.max(run.coverageSummary.listingCount, 1))}</div>
                </div>
              </div>
            ) : (
              <EmptyState title="还没有覆盖摘要" description="这次采集任务还没有生成统计摘要。" />
            )}
            <div className="divider" />
            {artifacts.length > 0 ? (
              <div className="stack">
                {artifacts.map((artifact) => (
                  <a key={artifact.href} href={artifact.href} className="tag" target="_blank" rel="noreferrer">
                    {artifact.label}
                  </a>
                ))}
              </div>
            ) : (
              <EmptyState title="没有可展示的产物" description="后端没有为这次任务暴露可访问的产物链接。" />
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
