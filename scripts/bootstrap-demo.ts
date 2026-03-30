import { getOrchestrator, getStore } from "@/lib/server/container";
import { getEnv } from "@/lib/server/env";

async function main(): Promise<void> {
  const env = getEnv();
  if (env.APP_MODE !== "DEMO") {
    throw new Error("bootstrap:demo can only run when APP_MODE=DEMO.");
  }

  const store = getStore();
  const existing = store.getLatestSuccessfulCrawlRun();
  if (existing) {
    console.log(`Demo crawl already available: ${existing.id}`);
    return;
  }

  const orchestrator = getOrchestrator();
  const crawlRun = orchestrator.queueCrawlRun();
  console.log(`Queued demo crawl ${crawlRun.id}`);
  await orchestrator.processNextCrawlRun();
  console.log(`Processed demo crawl ${crawlRun.id}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
