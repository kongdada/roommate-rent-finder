import { SearchForm } from "@/components/search-form";

export default function HomePage() {
  return (
    <div className="grid">
      <section className="hero-card fade-in">
        <div className="hero-grid">
          <div>
            <span className="hero-kicker">多人通勤约束分析</span>
            <h1 className="hero-title">找到一个大家都住得下、也通勤得动的北京小区。</h1>
            <p className="hero-text">
              输入每位居住者的通勤方式、目的地和可接受时长。系统会先剔除任何一个人不满足条件的小区，再按通勤余量、预算余量和房源覆盖情况排序。
            </p>
            <div className="hero-badges">
              <span className="mini-badge">链家房源采集</span>
              <span className="mini-badge">高德通勤证据</span>
              <span className="mini-badge">前 5 名小区推荐</span>
            </div>
          </div>
          <div className="hero-panel">
            <div className="stat-grid">
              <div className="stat-card">
                <div className="stat-label">筛选规则</div>
                <div className="stat-value">严格</div>
                <div className="stat-caption">只要有一人不满足，就不会进入推荐</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">证据链</div>
                <div className="stat-value">可追溯</div>
                <div className="stat-caption">每条结果都保留路线和采集元数据</div>
              </div>
            </div>
            <div className="note-card">
              <div className="field-label">什么才算合适</div>
              <div className="helper-text">
                一个小区必须同时满足三件事：当前有可租房源、整套总租金不超预算、并且在选定出发时间下每个人都不超自己的通勤上限。
              </div>
            </div>
          </div>
        </div>
      </section>

      <SearchForm />
    </div>
  );
}
