import { afterEach, describe, expect, it, vi } from "vitest";

import { AmapClient } from "@/lib/server/amap-client";
import { CommunityResolver } from "@/lib/server/community-resolver";

describe("community resolver", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("accepts a clear POI match", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          pois: [
            {
              id: "B0FFAAA",
              name: "望京西园四区",
              adname: "朝阳区",
              cityname: "北京市",
              location: "116.485,39.995"
            }
          ]
        })
      }))
    );

    const resolver = new CommunityResolver(new AmapClient("test-key"));
    const resolved = await resolver.resolveCommunity("望京西园四区", "朝阳区");
    expect(resolved.status).toBe("RESOLVED");
    expect(resolved.longitude).toBe(116.485);
    expect(resolved.latitude).toBe(39.995);
    expect(resolved.amapPoiId).toBe("B0FFAAA");
  });

  it("flags ambiguous communities when multiple close candidates exist and geocode also fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          pois: [
            {
              id: "A1",
              name: "青年汇公寓东区",
              adname: "朝阳区",
              cityname: "北京市",
              location: "116.48,39.92"
            },
            {
              id: "A2",
              name: "青年汇公寓西区",
              adname: "朝阳区",
              cityname: "北京市",
              location: "116.481,39.921"
            }
          ]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          geocodes: []
        })
      });

    vi.stubGlobal("fetch", fetchMock);

    const resolver = new CommunityResolver(new AmapClient("test-key"));
    const resolved = await resolver.resolveCommunity("青年汇公寓", "朝阳区");
    expect(resolved.status).toBe("AMBIGUOUS");
    expect(resolved.longitude).toBeNull();
    expect(resolved.notes).toContain("Multiple");
  });
});
