// @ts-nocheck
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

  if (typeof payload.website === "string" && payload.website.trim()) {
    return json(200, { success: true }, origin);
  }

  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const mobile = typeof payload.mobile === "string" ? payload.mobile.replace(/\D/g, "") : "";
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const message = typeof payload.message === "string" ? payload.message.trim() : "";

  if (name.length < 2 || name.length > 80) return json(400, { error: "Name 2 se 80 characters ka hona chahiye." }, origin);
  if (!/^\d{10}$/.test(mobile)) return json(400, { error: "Valid 10 digit mobile number daalein." }, origin);
  if (email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return json(400, { error: "Valid email address daalein." }, origin);
  if (message.length < 5 || message.length > 2000) return json(400, { error: "Message 5 se 2000 characters ka hona chahiye." }, origin);

  const ip = req.headers.get("cf-connecting-ip")
    || req.headers.get("x-real-ip")
    || req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (!ip || ip.length > 128) return json(400, { error: "Request source could not be verified." }, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return json(503, { error: "Contact service temporarily unavailable." }, origin);

  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  const ipHash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };

  const rateResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_contact_submission_rate_limit`, {
    method: "POST",
    headers,
    body: JSON.stringify({ p_ip_hash: ipHash }),
  });
  if (!rateResponse.ok) return json(503, { error: "Contact service temporarily unavailable." }, origin);
  if (await rateResponse.json() !== true) {
    return json(429, { error: "Bahut saare messages bheje gaye hain. 15 minute baad dobara try karein." }, origin);
  }

  const insertResponse = await fetch(`${supabaseUrl}/rest/v1/contact_submissions`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=minimal" },
    body: JSON.stringify({ name, mobile, email: email || null, message }),
  });
  if (!insertResponse.ok) return json(500, { error: "Message save nahi ho saka. Dobara try karein." }, origin);

  return json(200, { success: true }, origin);
});
