import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const allowedOrigins = new Set([
  "https://www.studentbrief.in",
  "https://studentbrief.in",
]);

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function json(status: number, body: Record<string, unknown>, origin: string | null) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...corsHeaders,
  });
  if (origin && allowedOrigins.has(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return new Response(JSON.stringify(body), { status, headers });
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function authenticatedUserId(req: Request, supabaseUrl: string, anonKey: string) {
  const authorization = req.headers.get("authorization") || "";
  if (!authorization || authorization === "Bearer " + anonKey) return null;
  try {
    const response = await fetch(supabaseUrl + "/auth/v1/user", {
      headers: { apikey: anonKey, Authorization: authorization },
    });
    if (!response.ok) return null;
    const user = await response.json();
    return typeof user.id === "string" ? user.id : null;
  } catch {
    return null;
  }
}

function coordinate(value: unknown, min: number, max: number) {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n >= min && n <= max
    ? Math.round(n * 100) / 100
    : null;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    if (!origin || !allowedOrigins.has(origin)) return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: {
      ...corsHeaders,
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Max-Age": "86400",
    }});
  }

  if (req.method !== "POST") return json(405, { error: "Method not allowed" }, origin);
  if (!origin || !allowedOrigins.has(origin)) return json(403, { error: "Origin not allowed" }, origin);
  if (!(req.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
    return json(415, { error: "Content-Type must be application/json." }, origin);
  }

  const declaredLength = Number(req.headers.get("content-length") || "0");
  if (declaredLength > 10_000) return json(413, { error: "Request too large" }, origin);

  let payload: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 10_000) return json(413, { error: "Request too large" }, origin);
    payload = JSON.parse(raw);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("Invalid payload");
  } catch {
    return json(400, { error: "Invalid request" }, origin);
  }

  if (text(payload.website, 200)) return json(200, { success: true }, origin);

  const action = text(payload.type || "contact", 30);
  if (!["contact", "feedback", "pdf_download", "user_activity", "live_test_registration", "analytics_event"].includes(action)) {
    return json(400, { error: "Unsupported event type." }, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !serviceKey || !anonKey) {
    return json(503, { error: "Service temporarily unavailable." }, origin);
  }

  // Supabase documents the first X-Forwarded-For entry as the originating client IP.
  // Do not use the last entry: it is commonly a proxy address and can be influenced by forwarding chains.
  const ip = (req.headers.get("cf-connecting-ip")
    || req.headers.get("x-forwarded-for")?.split(",")[0]
    || "").trim();
  if (!ip || ip.length > 64 || /[\s,]/.test(ip)) {
    return json(400, { error: "Request source could not be verified." }, origin);
  }

  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  const ipHash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");

  const serviceHeaders = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };

  const rateResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_public_event_rate_limit`, {
    method: "POST",
    headers: serviceHeaders,
    body: JSON.stringify({ p_ip_hash: ipHash, p_action: action }),
  });
  if (!rateResponse.ok) return json(503, { error: "Service temporarily unavailable." }, origin);
  if (await rateResponse.json() !== true) {
    const retryMessage = action === "feedback"
      ? "Aaj ka feedback limit poora ho gaya hai. Kal dobara try karein."
      : "Bahut saare requests aaye hain. Thodi der baad dobara try karein.";
    return json(429, { error: retryMessage }, origin);
  }

  let table: string;
  let row: Record<string, unknown>;

  if (action === "contact") {
    const name = text(payload.name, 80);
    const mobile = text(payload.mobile, 20).replace(/\D/g, "");
    const email = text(payload.email, 254).toLowerCase();
    const message = text(payload.message, 2000);
    if (name.length < 2) return json(400, { error: "Name 2 se 80 characters ka hona chahiye." }, origin);
    if (!/^\d{10}$/.test(mobile)) return json(400, { error: "Valid 10 digit mobile number daalein." }, origin);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: "Valid email address daalein." }, origin);
    if (message.length < 5) return json(400, { error: "Message 5 se 2000 characters ka hona chahiye." }, origin);
    table = "contact_submissions";
    row = { name, mobile, email: email || null, message };
  } else if (action === "feedback") {
    const rating = Number(payload.rating);
    const comment = text(payload.comment, 1000);
    const page = text(payload.page, 200);
    const device = text(payload.device, 40);
    const likedService = text(payload.liked_service, 80);
    const allowedServices = ["Jobs", "Results", "Admit Cards", "Answer Keys", "Mock Test", "Subject Mock", "PYQ", "Live Test", "Syllabus", "Exam Pattern", "Articles", "Careers"];
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return json(400, { error: "Invalid rating." }, origin);
    if (page && !page.startsWith("/")) return json(400, { error: "Invalid page." }, origin);
    if (likedService && !allowedServices.includes(likedService)) return json(400, { error: "Invalid service selection." }, origin);
    const userId = await authenticatedUserId(req, supabaseUrl, anonKey);
    table = "feedback";
    row = { rating, comment: comment || null, page: page || null, device: device || null, liked_service: likedService || null, user_id: userId };
  } else if (action === "analytics_event") {
    const service = text(payload.service, 80);
    const itemTitle = text(payload.item_title, 250);
    const eventAction = text(payload.action, 30).toLowerCase();
    const page = text(payload.page, 200);
    const device = text(payload.device, 40);
    const allowedServices = ["Jobs", "Results", "Admit Cards", "Answer Keys", "Mock Test", "Subject Mock", "PYQ", "Live Test", "Syllabus", "Exam Pattern", "Articles", "Careers"];
    if (!allowedServices.includes(service)) return json(400, { error: "Invalid service." }, origin);
    if (!["click", "view", "download", "test_start", "test_complete"].includes(eventAction)) return json(400, { error: "Invalid analytics action." }, origin);
    if (page && !page.startsWith("/")) return json(400, { error: "Invalid page." }, origin);
    const userId = await authenticatedUserId(req, supabaseUrl, anonKey);
    const locationName = payload.location_consent === true ? text(payload.location_name, 250) : "";
    table = "analytics_events";
    row = {
      user_id: userId, service, item_title: itemTitle || service, action: eventAction,
      page: page || null, device: device || null, location_name: locationName || null,
    };
  } else if (action === "pdf_download") {
    const title = text(payload.pdf_title, 250);
    const type = text(payload.pdf_type, 80);
    const pdfUrl = text(payload.pdf_url, 2048);
    try {
      if (new URL(pdfUrl).protocol !== "https:") throw new Error("Invalid URL");
    } catch {
      return json(400, { error: "Invalid PDF URL." }, origin);
    }
    const userId = await authenticatedUserId(req, supabaseUrl, anonKey);
    const locationConsent = payload.location_consent === true;
    table = "pdf_downloads";
    row = {
      user_id: userId,
      pdf_title: title || null,
      pdf_type: type || null,
      pdf_url: pdfUrl,
      location_lat: locationConsent ? coordinate(payload.location_lat, -90, 90) : null,
      location_lng: locationConsent ? coordinate(payload.location_lng, -180, 180) : null,
      location_name: locationConsent ? text(payload.location_name, 250) || null : null,
      device: text(payload.device, 40) || null,
      category: text(payload.category, 120) || null,
    };
  } else if (action === "live_test_registration") {
    const name = text(payload.name, 100).replace(/\s+/g, " ");
    const mobile = text(payload.mobile, 16);
    const testStartAt = text(payload.test_start_at, 64);
    const deviceTokenHash = text(payload.device_token_hash, 64);
    if (name.length < 2 || name.length > 100) return json(400, { error: "Invalid name." }, origin);
    if (!/^\+91[6-9]\d{9}$/.test(mobile)) return json(400, { error: "Invalid mobile number." }, origin);
    if (payload.age_verified !== true) return json(400, { error: "Age verification is required." }, origin);
    if (!/^[a-f0-9]{64}$/.test(deviceTokenHash)) return json(400, { error: "Invalid registration token." }, origin);
    const scheduleResponse = await fetch(`${supabaseUrl}/rest/v1/live_test_schedule?id=eq.1&select=start_at,is_enabled`, {
      headers: serviceHeaders,
    });
    if (!scheduleResponse.ok) return json(503, { error: "Schedule verification failed." }, origin);
    const schedules = await scheduleResponse.json();
    const scheduledStart = schedules?.[0]?.start_at;
    if (!schedules?.[0]?.is_enabled || !scheduledStart || new Date(scheduledStart).getTime() <= Date.now()
      || new Date(scheduledStart).getTime() !== new Date(testStartAt).getTime()) {
      return json(409, { error: "Registration closed. Test start hone se pehle hi registration ho sakta hai." }, origin);
    }
    table = "live_test_registrations";
    row = { name, mobile, age_verified: true, test_start_at: scheduledStart, device_token_hash: deviceTokenHash };
  } else {
    const authorization = req.headers.get("authorization") || "";
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: authorization },
    });
    if (!userResponse.ok) return json(401, { error: "Login required to record test activity." }, origin);
    const user = await userResponse.json();
    const testId = text(payload.test_id, 64);
    const testType = text(payload.test_type, 20);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(testId)) {
      return json(400, { error: "Invalid test." }, origin);
    }
    if (!["mock", "pyp"].includes(testType)) return json(400, { error: "Invalid test type." }, origin);
    const locationConsent = payload.location_consent === true;
    table = "user_activity";
    row = {
      user_id: user.id,
      test_id: testId,
      test_type: testType,
      test_title: text(payload.test_title, 200) || null,
      location_lat: locationConsent ? coordinate(payload.location_lat, -90, 90) : null,
      location_lng: locationConsent ? coordinate(payload.location_lng, -180, 180) : null,
      location_name: locationConsent ? text(payload.location_name, 250) || null : null,
      device: text(payload.device, 40) || null,
    };
  }

  const insertResponse = await fetch(`${supabaseUrl}/rest/v1/${table}`, {
    method: "POST",
    headers: { ...serviceHeaders, Prefer: "return=minimal" },
    body: JSON.stringify(row),
  });
  if (!insertResponse.ok) {
    const failure = await insertResponse.json().catch(() => ({}));
    if (failure.code === "23505") return json(409, { error: "Is mobile number se is Live Test ke liye registration pehle se hai." }, origin);
    return json(500, { error: "Request could not be saved." }, origin);
  }

  return json(200, { success: true }, origin);
});
