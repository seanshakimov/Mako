// Optional human-sounding voice through ElevenLabs.
// GET  /api/tts  -> { enabled: boolean }
// POST /api/tts  { text } -> audio/mpeg
// Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in Vercel to turn it on; without them the page
// falls back to the browser's built-in voices.
const KEY = process.env.ELEVENLABS_API_KEY;
const VOICE = process.env.ELEVENLABS_VOICE_ID;
const MODEL = process.env.ELEVENLABS_MODEL || "eleven_flash_v2_5"; // ElevenLabs' low-latency model
const MAX_CHARS = 600;

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export function GET() {
  return json(200, { enabled: !!(KEY && VOICE) });
}

export async function POST(request) {
  if (!KEY || !VOICE) return json(404, { code: "unavailable" });
  const allowed = process.env.ALLOWED_ORIGIN;
  const origin = request.headers.get("origin");
  if (allowed && origin && origin !== allowed) return json(403, { code: "forbidden" });

  let text = "";
  try { text = String((await request.json()).text || "").slice(0, MAX_CHARS).trim(); } catch {}
  if (!text) return json(400, { code: "bad_request" });

  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(VOICE)}/stream?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": KEY, "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: MODEL }),
    signal: request.signal,
  });
  if (!r.ok || !r.body) {
    console.error("mako tts error", r.status, await r.text().catch(() => ""));
    return json(r.status === 429 ? 429 : 502, { code: r.status === 429 ? "rate_limited" : "upstream_error" });
  }
  return new Response(r.body, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
}
