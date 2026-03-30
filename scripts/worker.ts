import { getOrchestrator } from "@/lib/server/container";
import { getEnv } from "@/lib/server/env";
import { sleep } from "@/lib/server/utils";

async function main(): Promise<void> {
  const orchestrator = getOrchestrator();
  const runOnce = process.argv.includes("--once");

  do {
    const processedCrawl = await orchestrator.processNextCrawlRun();
    const processedAnalysis = processedCrawl ? false : await orchestrator.processNextAnalysisRequest();
    if (runOnce) {
      break;
    }
    if (!processedCrawl && !processedAnalysis) {
      await sleep(getEnv().WORKER_POLL_INTERVAL_MS);
    }
  } while (!runOnce);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
