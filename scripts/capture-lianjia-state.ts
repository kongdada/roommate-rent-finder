import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import path from "node:path";

import { chromium } from "playwright";

import { DEFAULT_SOURCE_URL } from "@/lib/shared/defaults";
import { getEnv } from "@/lib/server/env";
import { detectLianjiaCaptcha } from "@/lib/server/lianjia";
import { ensureDirSync } from "@/lib/server/utils";

async function main(): Promise<void> {
  const env = getEnv();
  const storageStatePath = path.resolve(
    process.cwd(),
    env.LIANJIA_STORAGE_STATE_PATH && env.LIANJIA_STORAGE_STATE_PATH.trim()
      ? env.LIANJIA_STORAGE_STATE_PATH
      : "./data/lianjia-storage-state.json"
  );

  ensureDirSync(path.dirname(storageStatePath));

  const browser = await chromium.launch({
    headless: false,
    slowMo: 150
  });

  const context = await browser.newContext({
    viewport: {
      width: 1440,
      height: 960
    }
  });
  const page = await context.newPage();

  console.log("正在打开链家租房页。");
  console.log("请在浏览器里手动完成任何验证码、人机验证或必要登录。");
  console.log("完成后回到终端按回车，我会检查当前状态并保存 storage state。");

  await page.goto(DEFAULT_SOURCE_URL, {
    waitUntil: "domcontentloaded"
  });

  const rl = readline.createInterface({ input, output });

  try {
    while (true) {
      await rl.question("完成验证后按回车继续：");

      const currentUrl = page.url();
      const html = await page.content();
      const stillBlocked = currentUrl.includes("/captcha") || detectLianjiaCaptcha(html);

      if (stillBlocked) {
        console.log("当前页面看起来仍然处于验证码/验证状态，请继续处理后再按回车。");
        continue;
      }

      await context.storageState({ path: storageStatePath });
      console.log(`已保存链家浏览器状态到: ${storageStatePath}`);
      console.log("接下来可以启动 worker，并在“采集管理”页发起真实采集。");
      break;
    }
  } finally {
    rl.close();
    await context.close();
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
