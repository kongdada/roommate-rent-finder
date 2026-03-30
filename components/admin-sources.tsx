"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import type { Route } from "next";

import { formatRunStatus } from "@/components/app-utils";
import { DEFAULT_SOURCE_URL } from "@/lib/shared/defaults";
import type { CrawlSourceInput, CrawlSourceRecord, CrawlRunRecord } from "@/lib/shared/types";
import { SourceMeta, StatusChip } from "@/components/ui";

type SourceResponse = {
  sources?: CrawlSourceRecord[];
  crawlSources?: CrawlSourceRecord[];
};

type CrawlRunResponse = {
  crawlRuns?: CrawlRunRecord[];
  runs?: CrawlRunRecord[];
  crawlRun?: CrawlRunRecord;
};

const initialDraft: CrawlSourceInput = {
  label: "北京链家种子链接",
  url: DEFAULT_SOURCE_URL,
  districtLabel: "起始分区",
  rentBucketLabel: "混合",
  houseTypeLabel: "整租",
  isActive: true
};

export function AdminSourcesPanel() {
  const [sources, setSources] = useState<CrawlSourceRecord[]>([]);
  const [latestRun, setLatestRun] = useState<CrawlRunRecord | null>(null);
  const [draft, setDraft] = useState<CrawlSourceInput>(initialDraft);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadSources() {
    const response = await fetch("/api/admin/sources");
    const payload = (await response.json().catch(() => null)) as SourceResponse | null;
    if (!response.ok) {
      throw new Error((payload as { error?: string } | null)?.error ?? "加载采集来源失败。");
    }
    setSources(payload?.sources ?? payload?.crawlSources ?? []);
  }

  async function loadLatestRun() {
    const response = await fetch("/api/admin/crawl-runs?limit=1");
    const payload = (await response.json().catch(() => null)) as CrawlRunResponse | null;
    if (!response.ok) {
      throw new Error((payload as { error?: string } | null)?.error ?? "加载采集任务失败。");
    }
    setLatestRun(payload?.crawlRun ?? payload?.crawlRuns?.[0] ?? payload?.runs?.[0] ?? null);
  }

  useEffect(() => {
    void Promise.all([loadSources(), loadLatestRun()]).catch((exception: unknown) => {
      setError(exception instanceof Error ? exception.message : "初始化管理页面失败。");
    });
  }, []);

  async function handleCreateSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const response = await fetch("/api/admin/sources", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(draft)
    });
    const payload = (await response.json().catch(() => null)) as { error?: string; source?: CrawlSourceRecord } | null;
    if (!response.ok) {
      setError(payload?.error ?? "保存采集来源失败。");
      return;
    }

    setMessage("采集来源已保存。");
    setDraft(initialDraft);
    await loadSources();
  }

  async function handleStartCrawl() {
    setError(null);
    setMessage(null);
    const selectedSourceIds = sources.filter((source) => source.isActive).map((source) => source.id);
    const response = await fetch("/api/admin/crawl-runs", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        sourceIds: selectedSourceIds
      })
    });

    const payload = (await response.json().catch(() => null)) as { error?: string; crawlRun?: CrawlRunRecord; id?: string } | null;
    if (!response.ok) {
      setError(payload?.error ?? "创建采集任务失败。");
      return;
    }

    const id = payload?.crawlRun?.id ?? payload?.id;
    setMessage(id ? `已创建采集任务 ${id}。` : "已创建采集任务。");
    await loadLatestRun();
  }

  return (
    <div className="grid two-up">
      <section className="panel fade-in">
        <div className="panel-heading">
          <div>
            <h2 className="panel-title">采集来源</h2>
            <p className="panel-description">
              让采集保持克制。把北京拆成可管理的分区，而不是一直重刷同一条检索路径。
            </p>
          </div>
        </div>

        <form className="grid" onSubmit={handleCreateSource}>
          <div className="field-grid">
            <label className="field-group">
              <span className="field-label">名称</span>
              <input value={draft.label} onChange={(event) => setDraft({ ...draft, label: event.target.value })} />
            </label>
            <label className="field-group">
              <span className="field-label">URL</span>
              <input value={draft.url} onChange={(event) => setDraft({ ...draft, url: event.target.value })} />
            </label>
            <label className="field-group">
              <span className="field-label">区域标签</span>
              <input
                value={draft.districtLabel ?? ""}
                onChange={(event) => setDraft({ ...draft, districtLabel: event.target.value })}
              />
            </label>
            <label className="field-group">
              <span className="field-label">租金区间标签</span>
              <input
                value={draft.rentBucketLabel ?? ""}
                onChange={(event) => setDraft({ ...draft, rentBucketLabel: event.target.value })}
              />
            </label>
            <label className="field-group">
              <span className="field-label">房源类型标签</span>
              <input
                value={draft.houseTypeLabel ?? ""}
                onChange={(event) => setDraft({ ...draft, houseTypeLabel: event.target.value })}
              />
            </label>
          </div>
          <div className="inline-row">
            <button className="primary-button" type="submit">
              保存来源
            </button>
            <button className="secondary-button" type="button" onClick={handleStartCrawl}>
              为启用来源启动采集
            </button>
          </div>
        </form>

        {message ? (
          <div className="toast" data-tone="success" style={{ marginTop: "0.85rem" }}>
            {message}
          </div>
        ) : null}
        {error ? (
          <div className="toast" data-tone="danger" style={{ marginTop: "0.85rem" }}>
            {error}
          </div>
        ) : null}

        <div className="divider" />

        <div className="source-list">
          {sources.length === 0 ? (
            <div className="empty-state">还没有采集来源。</div>
          ) : (
            sources.map((source) => (
              <div key={source.id} className="source-card">
                <div className="inline-row" style={{ justifyContent: "space-between" }}>
                  <div>
                    <strong>{source.label}</strong>
                    <div className="helper-text">{source.city === "BEIJING" ? "北京" : source.city}</div>
                  </div>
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

      <section className="panel fade-in">
        <div className="panel-heading">
          <div>
            <h2 className="panel-title">最近一次采集任务</h2>
            <p className="panel-description">
              worker 遇到验证码会直接停下，而不是硬闯，这样证据更干净，风险也更低。
            </p>
          </div>
        </div>

        {latestRun ? (
          <div className="stack">
            <div className="detail-card">
              <div className="inline-row" style={{ justifyContent: "space-between" }}>
                <strong>{latestRun.id}</strong>
                <StatusChip
                  tone={
                    latestRun.status === "SUCCEEDED"
                      ? "success"
                      : latestRun.status === "FAILED"
                        ? "danger"
                        : latestRun.status === "MANUAL_VERIFICATION_REQUIRED"
                          ? "warning"
                          : "accent"
                  }
                >
                  {formatRunStatus(latestRun.status)}
                </StatusChip>
              </div>
              <div className="helper-text" style={{ marginTop: "0.5rem" }}>
                创建时间 {latestRun.createdAt}
              </div>
              {latestRun.coverageSummary ? (
                <div className="metric-row" style={{ marginTop: "0.85rem" }}>
                  <span className="metric-pill">
                    <strong>{latestRun.coverageSummary.listingCount}</strong> 条房源
                  </span>
                  <span className="metric-pill">
                    <strong>{latestRun.coverageSummary.communityCount}</strong> 个小区
                  </span>
                  <span className="metric-pill">
                    <strong>{latestRun.coverageSummary.activeListingCount}</strong> 条在租房源
                  </span>
                </div>
              ) : null}
            </div>
            <div className="detail-card">
              <div className="panel-heading" style={{ marginBottom: "0.75rem" }}>
                <div>
                  <h3 className="panel-title">证据与状态</h3>
                  <p className="panel-description">完整的采集轨迹可以在详情页查看。</p>
                </div>
              </div>
              <div className="inline-row">
                <Link className="primary-button" href={`/admin/crawl-runs/${latestRun.id}` as Route}>
                  打开采集详情
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="empty-state">还没有采集任务。</div>
        )}
      </section>
    </div>
  );
}
