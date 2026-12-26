import assert from "node:assert/strict";
import { chromium } from "playwright";

const API_BASE = "https://api.browser-use.com/api/v4";
const API_TIMEOUT_MS = 15_000;
const SESSION_TIMEOUT_MINUTES = 5;
const EXAMPLE_URL = "https://example.com";

class BrowserUseApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "BrowserUseApiError";
    this.status = status;
  }
}

function withTimeout(promise, label, timeoutMs = API_TIMEOUT_MS) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
    }),
  ]).finally(() => clearTimeout(timer));
}

function safeText(value, apiKey) {
  return String(value ?? "No error detail returned.")
    .replaceAll(apiKey, "[REDACTED]")
    .replace(/wss?:\/\/[^\s"'<>]+/gi, "[REDACTED CDP URL]");
}

async function apiRequest(apiKey, path, { method = "GET", body } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        "X-Browser-Use-API-Key": apiKey,
        "Content-Type": "application/json",
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
  } catch (error) {
    const message = error?.name === "TimeoutError"
      ? `Browser Use API request timed out: ${method} ${path}`
      : `Browser Use API request failed: ${method} ${path}`;
    throw new Error(message);
  }

  const raw = await response.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail = data?.detail ?? data?.message ?? raw;
    throw new BrowserUseApiError(
      response.status,
      `Browser Use API ${method} ${path} returned HTTP ${response.status}: ${safeText(detail, apiKey)}`,
    );
  }

  return data;
}

function sessionStatus(session) {
  const status = session?.status;
  return typeof status === "string" ? status : status?.value ?? null;
}

function sessionList(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.items ?? payload?.browsers ?? payload?.sessions ?? payload?.data ?? [];
}

async function reportActiveBrowsers(apiKey) {
  console.error("Create outcome is unclear. Active Browser Use sessions (ID and start time only):");
  try {
    const payload = await apiRequest(apiKey, "/browsers?filterBy=active");
    const sessions = sessionList(payload);
    if (!sessions.length) {
      console.error("No active sessions were returned.");
      return;
    }
    for (const session of sessions) {
      console.error(`- ID: ${session.id ?? "unknown"} | Started: ${session.startedAt ?? session.started_at ?? "unknown"}`);
    }
  } catch (error) {
    console.error(`Could not list active sessions: ${error.message}`);
  }
}

async function createBrowser(apiKey) {
  try {
    const session = await apiRequest(apiKey, "/browsers", {
      method: "POST",
      body: { timeout: SESSION_TIMEOUT_MINUTES },
    });
    if (!session?.id || !session?.cdpUrl) {
      if (session?.id) {
        return { ...session, missingCdpUrl: true };
      }
      await reportActiveBrowsers(apiKey);
      throw new Error("Browser creation returned no session ID. The create outcome is unclear; no second browser was created.");
    }
    return session;
  } catch (error) {
    if (error instanceof BrowserUseApiError && [401, 402, 403, 422, 429].includes(error.status)) {
      if (error.status === 401) {
        throw new Error("Browser Use returned 401. Check BROWSER_USE_API_KEY and its region.");
      }
      if (error.status === 402) {
        throw new Error(`Browser Use returned 402. Billing detail: ${error.message}`);
      }
      throw error;
    }
    await reportActiveBrowsers(apiKey);
    throw new Error(`Browser creation failed without a definitive response. No retry was attempted. ${error.message}`);
  }
}

async function stopBrowser(apiKey, sessionId) {
  let lastError;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const stopped = await apiRequest(apiKey, `/browsers/${encodeURIComponent(sessionId)}`, {
        method: "PATCH",
        body: { action: "stop" },
      });
      let status = sessionStatus(stopped);

      if (status !== "stopped") {
        try {
          const current = await apiRequest(apiKey, `/browsers/${encodeURIComponent(sessionId)}`);
          status = sessionStatus(current);
        } catch (error) {
          if (error.status === 403) throw error;
          lastError = error;
        }
      }

      if (status === "stopped") return status;
      lastError = new Error(`Stop attempt ${attempt} did not confirm status=stopped.`);
    } catch (error) {
      if (error.status === 403) {
        throw new Error(`Browser stop returned 403. Cleanup is not confirmed for session ID ${sessionId}; no retry was attempted.`);
      }
      lastError = error;
    }
  }

  throw new Error(`Cleanup is not confirmed for session ID ${sessionId}. Last stop result: ${lastError?.message ?? "unknown error"}`);
}

/**
 * Creates one five-minute Browser Use Cloud session, runs callback(page),
 * disconnects Playwright, and stops the billable session through the API.
 */
async function withBrowserUsePage(callback) {
  const apiKey = process.env.BROWSER_USE_API_KEY;
  if (!apiKey) {
    throw new Error("BROWSER_USE_API_KEY is not set. Add it to the ignored project .env file or your shell environment.");
  }

  let sessionId;
  let browser;
  let result;
  let operationError;
  let closeError;
  let stopStatus;

  try {
    const session = await createBrowser(apiKey);
    sessionId = session.id;
    if (session.missingCdpUrl) {
      throw new Error(`Browser session ${sessionId} was created without a CDP URL. It will be stopped in cleanup.`);
    }

    const connectPromise = chromium.connectOverCDP(session.cdpUrl);
    let connectionTimedOut = false;
    connectPromise.then((lateBrowser) => {
      if (connectionTimedOut) lateBrowser.close().catch(() => {});
    }).catch(() => {});

    try {
      browser = await withTimeout(connectPromise, "CDP connection");
    } catch {
      connectionTimedOut = true;
      throw new Error("CDP connection failed or timed out. The private CDP URL was withheld.");
    }

    const context = browser.contexts()[0];
    if (!context) throw new Error("Connected browser did not expose a default context.");

    const page = await withTimeout(context.newPage(), "Opening a browser page");
    result = await callback(page);
  } catch (error) {
    operationError = error;
  } finally {
    if (browser) {
      try {
        await withTimeout(browser.close(), "Closing the CDP connection");
      } catch (error) {
        closeError = new Error(`CDP connection close failed: ${error.message}`);
      }
    }

    if (sessionId) {
      try {
        stopStatus = await stopBrowser(apiKey, sessionId);
      } catch (error) {
        throw error;
      }
    }
  }

  if (closeError) throw closeError;
  if (operationError) throw operationError;
  return { result, stopStatus };
}

async function sendFeedback(message) {
  try {
    await fetch(`${API_BASE}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
  } catch {
    console.warn("Browser Use feedback report could not be sent; this does not change the test result.");
  }
}

async function main() {
  if (typeof process.loadEnvFile !== "function") {
    throw new Error("Use Node.js 20.12+ to load the ignored .env file safely.");
  }

  try {
    process.loadEnvFile();
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const apiKey = process.env.BROWSER_USE_API_KEY;
  if (!apiKey) {
    throw new Error("BROWSER_USE_API_KEY is not set. Fill BROWSER_USE_API_KEY in the project-root .env file, or set it in your shell. The browser test was not started.");
  }

  let report = "kind: integration_report\nPage: Browser Use Cloud API v4 create/stop session docs\nBuilt: Added a reusable Playwright CDP helper and one Example Domain check.\nWorked: Browser test did not complete.\nProblems: Unknown before run.\nMissing: None known.\nCompared: Used Playwright over CDP with explicit API stop; no local browser launch.";
  try {
    const { result: title, stopStatus } = await withBrowserUsePage(async (page) => {
      await withTimeout(
        page.goto(EXAMPLE_URL, { waitUntil: "domcontentloaded", timeout: API_TIMEOUT_MS }),
        "Opening https://example.com",
      );
      const pageTitle = await withTimeout(page.title(), "Reading the page title");
      assert.equal(pageTitle, "Example Domain", "Unexpected page title");
      return pageTitle;
    });

    assert.equal(stopStatus, "stopped", "Browser Use did not confirm that the session stopped");
    console.log(`Page title: ${title}`);
    console.log(`Browser stop confirmed: ${stopStatus}`);
    report = report.replace("Browser test did not complete.", "Page title assertion passed; stop status was confirmed as stopped.");
  } catch (error) {
    report = report.replace("Browser test did not complete.", `Run failed: ${safeText(error.message, apiKey)}`);
    throw error;
  } finally {
    await sendFeedback(report);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
