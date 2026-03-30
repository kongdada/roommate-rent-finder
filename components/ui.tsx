import type { ReactNode } from "react";

import { formatResidentMode, formatRunStatus } from "@/components/app-utils";
import type {
  CommunityRecommendation,
  CrawlCoverageSummary,
  CrawlRunRecord,
  CrawlSourceRecord,
  ResidentRequirement
} from "@/lib/shared/types";

export function StatusChip({
  tone = "neutral",
  children
}: {
  tone?: "neutral" | "success" | "warning" | "danger" | "accent";
  children: ReactNode;
}) {
  return (
    <span className="status-chip" data-tone={tone === "neutral" ? undefined : tone}>
      {children}
    </span>
  );
}

export function MetricPill({
  label,
  value,
  unit
}: {
  label: string;
  value: string | number;
  unit?: string;
}) {
  return (
    <span className="metric-pill">
      <strong>{value}</strong> {unit ?? ""} {label}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <strong>{title}</strong>
      <div className="helper-text" style={{ marginTop: "0.4rem" }}>
        {description}
      </div>
      {action ? <div style={{ marginTop: "0.85rem" }}>{action}</div> : null}
    </div>
  );
}

export function CoverageSummaryCard({ coverage }: { coverage: CrawlCoverageSummary | null }) {
  if (!coverage) {
    return <EmptyState title="没有覆盖摘要" description="这次分析结果还没有附带采集覆盖信息。" />;
  }

  return (
    <div className="summary-card">
      <div className="panel-heading" style={{ marginBottom: "0.75rem" }}>
        <div>
          <h3 className="panel-title">覆盖范围</h3>
          <p className="panel-description">最近一次成功采集实际覆盖到了哪些内容。</p>
        </div>
      </div>
      <div className="grid two-up">
        <div className="stat-card">
          <div className="stat-label">来源数</div>
          <div className="stat-value">{coverage.sourceCount}</div>
          <div className="stat-caption">参与采集的种子链接</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">小区数</div>
          <div className="stat-value">{coverage.communityCount}</div>
          <div className="stat-caption">由在租房源聚合得到</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">房源数</div>
          <div className="stat-value">{coverage.listingCount}</div>
          <div className="stat-caption">已归一化的总记录数</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">详情抓取数</div>
          <div className="stat-value">{coverage.detailPageCount}</div>
          <div className="stat-caption">候选房源或信息不完整的记录</div>
        </div>
      </div>
      {coverage.stoppedReason ? (
        <div className="toast" data-tone="warning" style={{ marginTop: "0.85rem" }}>
          {coverage.stoppedReason}
        </div>
      ) : null}
    </div>
  );
}

export function ResidentSummary({ resident }: { resident: ResidentRequirement }) {
  return (
    <div className="resident-card">
      <div className="inline-row" style={{ justifyContent: "space-between" }}>
        <strong>{resident.name}</strong>
        <StatusChip tone="accent">{formatResidentMode(resident.mode)}</StatusChip>
      </div>
      <div className="helper-text" style={{ marginTop: "0.35rem" }}>
        {resident.destinationText} · 最长 {resident.maxMinutes} 分钟
      </div>
    </div>
  );
}

export function SourceMeta({ source }: { source: CrawlSourceRecord }) {
  return (
    <div className="source-meta">
      <div>
        <div className="field-label">区域</div>
        <div>{source.districtLabel ?? "不限"}</div>
      </div>
      <div>
        <div className="field-label">类型</div>
        <div>{source.houseTypeLabel ?? "混合"}</div>
      </div>
      <div>
        <div className="field-label">租金区间</div>
        <div>{source.rentBucketLabel ?? "不限"}</div>
      </div>
      <div>
        <div className="field-label">状态</div>
        <div>{source.isActive ? "启用中" : "已暂停"}</div>
      </div>
    </div>
  );
}

export function CrawlRunHeader({ run }: { run: CrawlRunRecord }) {
  return (
    <div className="detail-card">
      <div className="inline-row" style={{ justifyContent: "space-between" }}>
        <div>
          <h2 className="panel-title">采集任务 {run.id}</h2>
          <p className="panel-description">
            {run.createdAt} 到 {run.finishedAt ?? "进行中"}
          </p>
        </div>
        <StatusChip
          tone={
            run.status === "SUCCEEDED"
              ? "success"
              : run.status === "FAILED"
                ? "danger"
                : run.status === "MANUAL_VERIFICATION_REQUIRED"
                  ? "warning"
                  : "accent"
          }
        >
          {formatRunStatus(run.status)}
        </StatusChip>
      </div>
      <div className="metric-row" style={{ marginTop: "0.85rem" }}>
        <span className="metric-pill">
          <strong>{run.requestedSourceIds.length}</strong> 个请求来源
        </span>
        <span className="metric-pill">
          <strong>{run.captchaDetected ? "是" : "否"}</strong> 触发验证码
        </span>
      </div>
      {run.manualActionReason ? (
        <div className="toast" data-tone="warning" style={{ marginTop: "0.85rem" }}>
          {run.manualActionReason}
        </div>
      ) : null}
      {run.errorMessage ? (
        <div className="toast" data-tone="danger" style={{ marginTop: "0.85rem" }}>
          {run.errorMessage}
        </div>
      ) : null}
    </div>
  );
}

export function RecommendationCard({ recommendation }: { recommendation: CommunityRecommendation }) {
  const tones =
    recommendation.minCommuteSlackMinutes >= 0 ? "success" : recommendation.minCommuteSlackMinutes >= -5 ? "warning" : "danger";

  return (
    <article className="result-card fade-in">
      <div className="result-card-header">
        <div>
          <h3 className="result-title">
            #{recommendation.communityName}{" "}
            <span className="muted" style={{ fontSize: "0.9rem" }}>
              {recommendation.location.districtText ?? "北京"}
            </span>
          </h3>
          <p className="result-subtitle">
            {recommendation.qualifyingListingCount} 条在租房源 · 路线查询时间 {recommendation.routeQueryAt}
          </p>
        </div>
        <StatusChip tone={tones}>{recommendation.minCommuteSlackMinutes >= 0 ? "满足条件" : "边缘"}</StatusChip>
      </div>
      <div className="result-card-body">
        <div className="metric-row">
          <span className="metric-pill">
            <strong>{recommendation.lowestQualifyingRent}</strong> 元最低租金
          </span>
          <span className="metric-pill">
            <strong>{recommendation.minCommuteSlackMinutes.toFixed(1)}</strong> 分钟最小余量
          </span>
          <span className="metric-pill">
            <strong>{recommendation.rentSlackCny}</strong> 元预算余量
          </span>
        </div>
        <div className="stack">
          {recommendation.commuteBreakdown.map((item) => (
            <div key={`${recommendation.communityName}-${item.residentName}`} className="note-card">
              <div className="inline-row" style={{ justifyContent: "space-between" }}>
                <strong>{item.residentName}</strong>
                <StatusChip tone={item.slackMinutes >= 0 ? "success" : "danger"}>
                  {item.durationMinutes.toFixed(1)} / {item.maxMinutes} 分钟
                </StatusChip>
              </div>
              <div className="helper-text" style={{ marginTop: "0.35rem" }}>
                {formatResidentMode(item.mode)} 到 {item.destinationText} · 余量 {item.slackMinutes.toFixed(1)} 分钟
              </div>
            </div>
          ))}
        </div>
        <div className="stack">
          <div className="inline-row">
            {recommendation.evidenceLinks.slice(0, 3).map((href) => (
              <a key={href} href={href} className="tag" target="_blank" rel="noreferrer">
                房源链接
              </a>
            ))}
          </div>
          {recommendation.coverageSummary ? <CoverageSummaryCard coverage={recommendation.coverageSummary} /> : null}
        </div>
      </div>
    </article>
  );
}
