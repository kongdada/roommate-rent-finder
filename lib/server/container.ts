import { AmapClient } from "@/lib/server/amap-client";
import { CommunityResolver } from "@/lib/server/community-resolver";
import { getSingletonDatabase, openDatabase } from "@/lib/server/db";
import { getEnv, resolveDatabasePath } from "@/lib/server/env";
import { LianjiaCrawler } from "@/lib/server/lianjia/crawler";
import { AppOrchestrator } from "@/lib/server/orchestrator";
import { RoommateRentStore } from "@/lib/server/store";

export function getStore(): RoommateRentStore {
  const db = getSingletonDatabase(() => openDatabase(resolveDatabasePath()));
  return new RoommateRentStore(db);
}

export function getOrchestrator(): AppOrchestrator {
  const store = getStore();
  const amapClient = new AmapClient(getEnv().AMAP_KEY);
  const communityResolver = new CommunityResolver(amapClient);
  const crawler = new LianjiaCrawler();
  return new AppOrchestrator(store, amapClient, communityResolver, crawler);
}
