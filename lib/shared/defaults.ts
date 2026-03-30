import type { SearchRequest } from "@/lib/shared/types";

export const BEIJING_CITY_NAME = "北京";
export const BEIJING_CITY_CODE = "010";
export const SHANGHAI_OFFSET = "+08:00";
export const DEFAULT_SOURCE_URL =
  "https://bj.lianjia.com/zufang/rt200600000001l1ra3rp5rp4/?showMore=1";

export function nowIso(): string {
  return new Date().toISOString();
}

function formatDatePart(value: number): string {
  return String(value).padStart(2, "0");
}

function getShanghaiCalendarParts(date: Date): {
  year: number;
  month: number;
  day: number;
  weekday: number;
} {
  const shanghaiDate = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return {
    year: shanghaiDate.getUTCFullYear(),
    month: shanghaiDate.getUTCMonth() + 1,
    day: shanghaiDate.getUTCDate(),
    weekday: shanghaiDate.getUTCDay()
  };
}

export function getNextWorkdayAnalysisTime(defaultTime = "08:30"): string {
  const now = new Date();
  const { year, month, day, weekday } = getShanghaiCalendarParts(now);
  const base = new Date(Date.UTC(year, month - 1, day));
  const currentLocalMinutes = now.getUTCHours() * 60 + now.getUTCMinutes() + 8 * 60;
  const [defaultHour, defaultMinute] = defaultTime.split(":").map(Number);
  const targetMinutes = defaultHour * 60 + defaultMinute;

  let offsetDays = 1;
  if (weekday >= 1 && weekday <= 4 && currentLocalMinutes < targetMinutes) {
    offsetDays = 0;
  } else if (weekday === 5) {
    offsetDays = currentLocalMinutes < targetMinutes ? 0 : 3;
  } else if (weekday === 6) {
    offsetDays = 2;
  } else if (weekday === 0) {
    offsetDays = 1;
  }

  const target = new Date(base.getTime() + offsetDays * 24 * 60 * 60 * 1000);
  return [
    target.getUTCFullYear(),
    formatDatePart(target.getUTCMonth() + 1),
    formatDatePart(target.getUTCDate())
  ].join("-") + `T${defaultTime}:00${SHANGHAI_OFFSET}`;
}

export function normalizeAnalysisCommuteAt(input: string): string {
  if (input.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(input)) {
    const date = new Date(input);
    const shanghaiDate = new Date(date.getTime() + 8 * 60 * 60 * 1000);
    return [
      shanghaiDate.getUTCFullYear(),
      formatDatePart(shanghaiDate.getUTCMonth() + 1),
      formatDatePart(shanghaiDate.getUTCDate())
    ].join("-") +
      `T${formatDatePart(shanghaiDate.getUTCHours())}:${formatDatePart(shanghaiDate.getUTCMinutes())}:${formatDatePart(
        shanghaiDate.getUTCSeconds()
      )}${SHANGHAI_OFFSET}`;
  }

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)) {
    return `${input}:00${SHANGHAI_OFFSET}`;
  }

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(input)) {
    return `${input}${SHANGHAI_OFFSET}`;
  }

  return input;
}

export function toDatetimeLocalValue(isoString: string): string {
  const normalized = normalizeAnalysisCommuteAt(isoString).replace(SHANGHAI_OFFSET, "");
  return normalized.slice(0, 16);
}

export function toAmapDateTimeParts(analysisCommuteAt: string): { date: string; time: string } {
  const normalized = normalizeAnalysisCommuteAt(analysisCommuteAt);
  const match = normalized.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
  if (!match) {
    throw new Error(`Unsupported analysis commute time: ${analysisCommuteAt}`);
  }

  return {
    date: match[1],
    time: `${Number(match[2])}-${Number(match[3])}`
  };
}

export function createDefaultSearchRequest(defaultTime = "08:30"): SearchRequest {
  return {
    city: "BEIJING",
    maxTotalRentCny: 12000,
    analysisCommuteAt: getNextWorkdayAnalysisTime(defaultTime),
    residents: [
      {
        name: "A",
        mode: "ELECTROBIKE",
        destinationText: "国贸",
        maxMinutes: 15
      },
      {
        name: "B",
        mode: "TRANSIT",
        destinationText: "中关村",
        maxMinutes: 40
      }
    ]
  };
}
