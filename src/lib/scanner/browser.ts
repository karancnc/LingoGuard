import "server-only";
import { chromium, type Browser, type BrowserContext } from "playwright";
import { isUrlAllowed, type ValidateUrlOptions } from "@/lib/security/url-guard";

export async function launchBrowser(): Promise<Browser> {
  try {
    return await chromium.launch({
      headless: true,
      args: ["--disable-dev-shm-usage"],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Playwright failed to launch.";
    if (/executable doesn't exist|browserType.launch/i.test(message)) {
      throw new Error("Playwright Chromium is not installed. Run npx playwright install chromium.");
    }
    throw error;
  }
}

export async function guardContext(context: BrowserContext, options: ValidateUrlOptions) {
  const decisions = new Map<string, boolean>();
  await context.route("**/*", async (route) => {
    const target = route.request().url();
    if (target.startsWith("data:") || target.startsWith("blob:") || target === "about:blank") {
      await route.continue();
      return;
    }
    let hostname = target;
    try {
      hostname = new URL(target).hostname.toLowerCase();
    } catch {
      await route.abort();
      return;
    }
    let allowed = decisions.get(hostname);
    if (allowed === undefined) {
      const result = await isUrlAllowed(target, options);
      allowed = result.ok;
      decisions.set(hostname, allowed);
    }
    if (!allowed) {
      await route.abort();
      return;
    }
    await route.continue();
  });
}
