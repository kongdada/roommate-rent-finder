import { BEIJING_CITY_CODE, BEIJING_CITY_NAME, nowIso, toAmapDateTimeParts } from "@/lib/shared/defaults";
import type { ResidentMode } from "@/lib/shared/types";
import { getEnv } from "@/lib/server/env";

export interface Coordinates {
  longitude: number;
  latitude: number;
}

export interface AmapRouteResult {
  durationSeconds: number;
  distanceMeters: number | null;
  raw: unknown;
}

function formatCoordinates(coordinates: Coordinates): string {
  return `${coordinates.longitude},${coordinates.latitude}`;
}

function parseCoordinates(value: string | null | undefined): Coordinates | null {
  if (!value) {
    return null;
  }
  const [longitude, latitude] = value.split(",").map(Number);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    return null;
  }
  return { longitude, latitude };
}

function pickFirstNumber(candidates: Array<unknown>): number | null {
  for (const candidate of candidates) {
    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      return candidate;
    }
    if (typeof candidate === "string" && candidate.trim()) {
      const parsed = Number(candidate);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return null;
}

function pickRoutePath(payload: any): any {
  return (
    payload?.route?.paths?.[0] ??
    payload?.route?.transits?.[0] ??
    payload?.data?.paths?.[0] ??
    payload?.data?.route?.paths?.[0] ??
    payload?.data?.transits?.[0] ??
    payload?.route ??
    payload?.data ??
    payload
  );
}

export class AmapClient {
  private readonly key: string | undefined;

  constructor(key = getEnv().AMAP_KEY) {
    this.key = key;
  }

  private async request(pathname: string, params: Record<string, string>): Promise<any> {
    if (!this.key) {
      throw new Error("AMAP_KEY is required for Amap requests.");
    }
    const url = new URL(`https://restapi.amap.com${pathname}`);
    const searchParams = new URLSearchParams({ ...params, key: this.key, output: "json" });
    url.search = searchParams.toString();
    const response = await fetch(url.toString(), {
      headers: {
        "User-Agent": "roommate-rent-finder/0.1"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`Amap request failed with ${response.status}: ${pathname}`);
    }

    return response.json();
  }

  async placeTextSearch(keyword: string, region = BEIJING_CITY_NAME): Promise<any> {
    return this.request("/v5/place/text", {
      keywords: keyword,
      region,
      city_limit: "true",
      page_size: "10",
      show_fields: "business,children"
    });
  }

  async geocode(address: string, city = BEIJING_CITY_NAME): Promise<any> {
    return this.request("/v3/geocode/geo", {
      address,
      city
    });
  }

  async resolveAddress(keyword: string): Promise<{ coordinates: Coordinates | null; raw: unknown }> {
    const placeSearch = await this.placeTextSearch(keyword);
    const firstPoi = Array.isArray(placeSearch?.pois) ? placeSearch.pois[0] : null;
    const placeCoordinates = parseCoordinates(firstPoi?.location);
    if (placeCoordinates) {
      return { coordinates: placeCoordinates, raw: placeSearch };
    }

    const geocode = await this.geocode(keyword);
    const firstGeocode = Array.isArray(geocode?.geocodes) ? geocode.geocodes[0] : null;
    const geoCoordinates = parseCoordinates(firstGeocode?.location);
    return { coordinates: geoCoordinates, raw: geoCoordinates ? geocode : { placeSearch, geocode } };
  }

  async route(input: {
    mode: ResidentMode;
    origin: Coordinates;
    destination: Coordinates;
    analysisCommuteAt: string;
  }): Promise<AmapRouteResult> {
    const { date, time } = toAmapDateTimeParts(input.analysisCommuteAt);
    const commonParams = {
      origin: formatCoordinates(input.origin),
      destination: formatCoordinates(input.destination),
      show_fields: "cost,navi,polyline"
    };

    let payload: any;
    if (input.mode === "CAR") {
      payload = await this.request("/v5/direction/driving", commonParams);
    } else if (input.mode === "TRANSIT") {
      payload = await this.request("/v5/direction/transit/integrated", {
        ...commonParams,
        city1: BEIJING_CITY_CODE,
        city2: BEIJING_CITY_CODE,
        strategy: "8",
        date,
        time
      });
    } else {
      payload = await this.request("/v5/direction/electrobike", commonParams);
    }

    const routePath = pickRoutePath(payload);
    const durationSeconds =
      pickFirstNumber([
        routePath?.cost?.duration,
        routePath?.duration,
        routePath?.time,
        payload?.route?.cost?.duration,
        payload?.data?.cost?.duration
      ]) ?? 0;

    const distanceMeters = pickFirstNumber([
      routePath?.distance,
      routePath?.cost?.distance,
      payload?.route?.distance
    ]);

    if (durationSeconds <= 0) {
      throw new Error(`Amap route response missing duration for mode ${input.mode} at ${nowIso()}`);
    }

    return {
      durationSeconds,
      distanceMeters,
      raw: payload
    };
  }
}
