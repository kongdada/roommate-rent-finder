import { BEIJING_CITY_NAME } from "@/lib/shared/defaults";
import type { ResolvedPlace } from "@/lib/shared/types";
import { AmapClient } from "@/lib/server/amap-client";
import { normalizeText } from "@/lib/server/utils";

function parseLocation(value: string | null | undefined): { longitude: number; latitude: number } | null {
  if (!value) {
    return null;
  }
  const [longitude, latitude] = value.split(",").map(Number);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    return null;
  }
  return { longitude, latitude };
}

function rankPoiCandidate(candidate: any, targetName: string, districtText: string | null): number {
  const target = normalizeText(targetName);
  const candidateName = normalizeText(candidate?.name);
  const district = normalizeText(districtText);
  const candidateDistrict = normalizeText(candidate?.adname || candidate?.address);
  const candidateCity = normalizeText(candidate?.cityname || candidate?.pname);

  let score = 0;
  if (candidateName === target) {
    score += 0.7;
  } else if (candidateName.includes(target) || target.includes(candidateName)) {
    score += 0.45;
  }
  if (district && candidateDistrict.includes(district)) {
    score += 0.2;
  }
  if (candidateCity.includes(normalizeText(BEIJING_CITY_NAME))) {
    score += 0.1;
  }
  if (candidate?.location) {
    score += 0.05;
  }
  return score;
}

function buildResolvedPlace(input: {
  status: ResolvedPlace["status"];
  confidence: number;
  name: string;
  districtText: string | null;
  longitude: number | null;
  latitude: number | null;
  amapPoiId: string | null;
  notes: string | null;
  raw: unknown;
}): ResolvedPlace {
  return {
    status: input.status,
    confidence: input.confidence,
    name: input.name,
    districtText: input.districtText,
    longitude: input.longitude,
    latitude: input.latitude,
    amapPoiId: input.amapPoiId,
    notes: input.notes,
    raw: input.raw
  };
}

export class CommunityResolver {
  private readonly cache = new Map<string, ResolvedPlace>();

  constructor(private readonly amapClient: AmapClient) {}

  private getCacheKey(name: string, districtText: string | null): string {
    return `${normalizeText(name)}::${normalizeText(districtText)}`;
  }

  async resolveCommunity(name: string, districtText: string | null): Promise<ResolvedPlace> {
    const cacheKey = this.getCacheKey(name, districtText);
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const keyword = [name, districtText, BEIJING_CITY_NAME].filter(Boolean).join(" ");
    const placeSearch = await this.amapClient.placeTextSearch(keyword);
    const pois = Array.isArray(placeSearch?.pois) ? placeSearch.pois : [];
    const rankedPois = pois
      .map((candidate: any) => ({
        candidate,
        score: rankPoiCandidate(candidate, name, districtText)
      }))
      .filter((candidate: { score: number }) => candidate.score > 0.35)
      .sort((left: { score: number }, right: { score: number }) => right.score - left.score);

    const topPoi = rankedPois[0];
    const secondPoi = rankedPois[1];
    if (topPoi) {
      const location = parseLocation(topPoi.candidate?.location);
      if (location && topPoi.score >= 0.72 && (!secondPoi || topPoi.score - secondPoi.score >= 0.12)) {
        const resolved = buildResolvedPlace({
          status: "RESOLVED",
          confidence: Math.min(0.98, topPoi.score),
          name,
          districtText: districtText ?? topPoi.candidate?.adname ?? null,
          longitude: location.longitude,
          latitude: location.latitude,
          amapPoiId: topPoi.candidate?.id ?? null,
          notes: "Resolved with Amap POI search.",
          raw: placeSearch
        });
        this.cache.set(cacheKey, resolved);
        return resolved;
      }
    }

    const geocode = await this.amapClient.geocode([BEIJING_CITY_NAME, districtText, name].filter(Boolean).join(""));
    const firstGeocode = Array.isArray(geocode?.geocodes) ? geocode.geocodes[0] : null;
    const geocodeLocation = parseLocation(firstGeocode?.location);
    if (geocodeLocation) {
      const resolved = buildResolvedPlace({
        status: "RESOLVED",
        confidence: 0.66,
        name,
        districtText: districtText ?? firstGeocode?.district ?? null,
        longitude: geocodeLocation.longitude,
        latitude: geocodeLocation.latitude,
        amapPoiId: null,
        notes: "Resolved with Amap geocode fallback.",
        raw: geocode
      });
      this.cache.set(cacheKey, resolved);
      return resolved;
    }

    const unresolved = buildResolvedPlace({
      status: rankedPois.length > 1 ? "AMBIGUOUS" : "NOT_FOUND",
      confidence: topPoi?.score ?? 0,
      name,
      districtText,
      longitude: null,
      latitude: null,
      amapPoiId: null,
      notes: rankedPois.length > 1 ? "Multiple close POI candidates." : "No POI/geocode match found.",
      raw: { placeSearch, geocode }
    });
    this.cache.set(cacheKey, unresolved);
    return unresolved;
  }

  async resolveDestination(destinationText: string): Promise<ResolvedPlace> {
    const cacheKey = `destination::${normalizeText(destinationText)}`;
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const placeSearch = await this.amapClient.placeTextSearch(destinationText);
    const pois = Array.isArray(placeSearch?.pois) ? placeSearch.pois : [];
    const topPoi = pois
      .map((candidate: any) => ({
        candidate,
        score: rankPoiCandidate(candidate, destinationText, null)
      }))
      .sort((left: { score: number }, right: { score: number }) => right.score - left.score)[0];

    if (topPoi?.candidate?.location) {
      const location = parseLocation(topPoi.candidate.location);
      if (location) {
        const resolved = buildResolvedPlace({
          status: "RESOLVED",
          confidence: Math.min(0.95, topPoi.score || 0.7),
          name: topPoi.candidate.name ?? destinationText,
          districtText: topPoi.candidate.adname ?? null,
          longitude: location.longitude,
          latitude: location.latitude,
          amapPoiId: topPoi.candidate.id ?? null,
          notes: "Destination resolved with Amap POI search.",
          raw: placeSearch
        });
        this.cache.set(cacheKey, resolved);
        return resolved;
      }
    }

    const geocode = await this.amapClient.geocode(destinationText);
    const firstGeocode = Array.isArray(geocode?.geocodes) ? geocode.geocodes[0] : null;
    const location = parseLocation(firstGeocode?.location);
    const resolved = buildResolvedPlace({
      status: location ? "RESOLVED" : "NOT_FOUND",
      confidence: location ? 0.62 : 0,
      name: destinationText,
      districtText: firstGeocode?.district ?? null,
      longitude: location?.longitude ?? null,
      latitude: location?.latitude ?? null,
      amapPoiId: null,
      notes: location ? "Destination resolved with geocode fallback." : "Destination not found.",
      raw: geocode
    });
    this.cache.set(cacheKey, resolved);
    return resolved;
  }
}
