import { AdminSourcesPanel } from "@/components/admin-sources";

export default function AdminSourcesPage() {
  return (
    <div className="grid">
      <section className="hero-card fade-in">
        <div className="hero-grid">
          <div>
            <span className="hero-kicker">采集管理</span>
            <h1 className="hero-title" style={{ maxWidth: "13ch" }}>
              管理北京范围的采集分区。
            </h1>
            <p className="hero-text">
              采集策略要尽量接近人工操作：低并发、明确分区、遇到验证码立刻停下。这一页用于管理决定采集范围的链家种子链接。
            </p>
          </div>
          <div className="hero-panel">
            <div className="note-card">
              <div className="field-label">安全性</div>
              <div className="helper-text">
                如果采集过程被挑战，任务应该转入人工验证，而不是强行重试污染证据链。
              </div>
            </div>
          </div>
        </div>
      </section>
      <AdminSourcesPanel />
    </div>
  );
}
