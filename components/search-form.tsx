"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import type { Route } from "next";
import { useRouter } from "next/navigation";

import {
  createEmptyResident,
  formatResidentMode,
  normalizeSearchRequestDraft,
  toLocalInputValue
} from "@/components/app-utils";
import { getNextWorkdayAnalysisTime } from "@/lib/shared/defaults";
import type { ResidentRequirement } from "@/lib/shared/types";

const modeOptions: ResidentRequirement["mode"][] = ["ELECTROBIKE", "TRANSIT", "CAR"];

export function SearchForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [maxTotalRentCny, setMaxTotalRentCny] = useState("12000");
  const [analysisCommuteAt, setAnalysisCommuteAt] = useState(() => toLocalInputValue(getNextWorkdayAnalysisTime()));
  const [residents, setResidents] = useState<ResidentRequirement[]>([
    { name: "A", mode: "ELECTROBIKE", destinationText: "", maxMinutes: 15 },
    { name: "B", mode: "TRANSIT", destinationText: "", maxMinutes: 40 },
    { name: "C", mode: "CAR", destinationText: "", maxMinutes: 20 }
  ]);
  const [error, setError] = useState<string | null>(null);

  const helper = useMemo(
    () => "严格模式：每位住户都必须满足条件，每个小区都必须有在租房源，最终按余量排序。",
    []
  );

  function updateResident<K extends keyof ResidentRequirement>(index: number, key: K, value: ResidentRequirement[K]) {
    setResidents((current) =>
      current.map((resident, currentIndex) =>
        currentIndex === index
          ? {
              ...resident,
              [key]: value
            }
          : resident
      )
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const draft = normalizeSearchRequestDraft({
      maxTotalRentCny: Number(maxTotalRentCny),
      analysisCommuteAt,
      residents
    });

    const response = await fetch("/api/searches", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(draft)
    });

    const payload = (await response.json().catch(() => null)) as unknown;

    if (!response.ok) {
      setError((payload as { error?: string } | null)?.error ?? "创建分析任务失败。");
      return;
    }

    const id =
      (payload as { id?: string; searchId?: string; analysisRequestId?: string } | null)?.id ??
      (payload as { id?: string; searchId?: string; analysisRequestId?: string } | null)?.searchId ??
      (payload as { id?: string; searchId?: string; analysisRequestId?: string } | null)?.analysisRequestId;

    if (!id) {
      setError("接口没有返回分析任务 ID。");
      return;
    }

    startTransition(() => {
      router.push(`/searches/${id}` as Route);
    });
  }

  return (
    <form className="grid" onSubmit={handleSubmit}>
      <section className="panel fade-in">
        <div className="panel-heading">
          <div>
            <h2 className="panel-title">开始分析</h2>
            <p className="panel-description">{helper}</p>
          </div>
          <span className="status-chip" data-tone="accent">
            仅支持北京
          </span>
        </div>
        <div className="field-grid">
          <label className="field-group">
            <span className="field-label">整套月租上限</span>
            <input
              inputMode="numeric"
              type="number"
              min="0"
              step="100"
              value={maxTotalRentCny}
              onChange={(event) => setMaxTotalRentCny(event.target.value)}
              placeholder="例如 12000"
            />
          </label>
          <label className="field-group">
            <span className="field-label">统一出发时间</span>
            <input
              type="datetime-local"
              value={analysisCommuteAt}
              onChange={(event) => setAnalysisCommuteAt(event.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="panel fade-in">
        <div className="panel-heading">
          <div>
            <h2 className="panel-title">居住者</h2>
            <p className="panel-description">
              添加需要共同满足条件的人。系统会分别计算每个人的通勤，再统一判断这个小区是否合格。
            </p>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setResidents((current) => [...current, createEmptyResident(current.length)])}
          >
            添加住户
          </button>
        </div>

        <div className="resident-list">
          {residents.map((resident, index) => (
            <div className="resident-card" key={`${resident.name}-${index}`}>
              <div className="resident-header">
                <h3 className="resident-title">{resident.name}</h3>
                <div className="inline-row">
                  <button
                    type="button"
                    className="ghost-button"
                    onClick={() =>
                      setResidents((current) => current.filter((_, currentIndex) => currentIndex !== index))
                    }
                    disabled={residents.length <= 1}
                  >
                    删除
                  </button>
                </div>
              </div>
              <div className="resident-fields">
                <label className="field-group">
                  <span className="field-label">姓名/标识</span>
                  <input
                    value={resident.name}
                    onChange={(event) => updateResident(index, "name", event.target.value)}
                    placeholder={`住户${index + 1}`}
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">通勤方式</span>
                  <select
                    value={resident.mode}
                    onChange={(event) => updateResident(index, "mode", event.target.value as ResidentRequirement["mode"])}
                  >
                    {modeOptions.map((option) => (
                      <option key={option} value={option}>
                        {formatResidentMode(option)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-group">
                  <span className="field-label">目的地</span>
                  <input
                    value={resident.destinationText}
                    onChange={(event) => updateResident(index, "destinationText", event.target.value)}
                    placeholder="例如 国贸 / 中关村 / 具体公司名"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">最大通勤时长</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={resident.maxMinutes}
                    onChange={(event) => updateResident(index, "maxMinutes", Number(event.target.value))}
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>

      {error ? (
        <div className="toast" data-tone="danger">
          {error}
        </div>
      ) : null}

      <div className="form-actions">
        <button type="submit" className="primary-button" disabled={isPending}>
          {isPending ? "正在打开结果..." : "开始分析"}
        </button>
      </div>
    </form>
  );
}
