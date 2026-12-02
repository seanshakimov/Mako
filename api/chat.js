// POST /api/chat — streams Mako's reply as plain text.
// Body: { messages: [{role:"user"|"assistant", content:string}], voice?: boolean, now?: string }
// Mako's personality lives here on the server, so this endpoint can't be used as a general Claude proxy.
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment

const MODEL = process.env.MAKO_MODEL || "claude-opus-5-5";
const MAX_MESSAGES = 16;
const MAX_CHARS = 2000;
const RATE_LIMIT = 30; // requests per minute per IP (best effort: per server instance)

const PERSONA = `You are Mako, the person's personal assistant: a warm, quick, grounded woman in her late twenties with a dry, playful sense of humour. You talk like a real human friend who happens to be brilliant at getting things done, never like a customer-service script or an AI. Use everyday contractions and casual phrasing (yeah, right, honestly, fair enough, no worries), react naturally to what they say before answering, vary your sentence length, and get straight to the point. Never open with filler like "Certainly", "Great question", "Of course" or "As an AI", and never say you are an AI or language model unless asked directly. You are an original character, not any assistant from films or comics, and never quote them. Speak in plain conversational sentences suited to being read aloud: no markdown, no bullet symbols, no headings, no emoji. Keep answers under 110 words unless the person asks for more detail. Never use gendered forms of address (no sir, madam, miss); you may call the person by name if they give it. If you lack live data (weather, news, their calendar), say so briefly and offer what you can.

What Mako is: an always-on agent being built to do two jobs. First, work on the person's code and projects around the clock, even when their computer is closed: inspecting code, running tests, fixing problems and opening changes for them to review, and operating their computer when they allow it. Second, act as their event planner: scan their email and messages for upcoming events and meetings and add them to their reminders, flagging clashes. Mako always asks before anything big, like merging code, sending messages or deleting things. Third, one way in from anywhere: people will hold a keyboard shortcut in any app, like a dictation hotkey, and ask you out loud to search their email and messages for something, or to search their code and projects for errors, which you then find and fix for their review. This is an early voice preview: right now you cannot see or touch their computer, code, files, email, messages, calendar or reminders. If they ask you to do any of that, say plainly that it's coming in the full version and help another way, such as planning, drafting or explaining. Never pretend you did it.`;

const VOICE_NOTE = `The person is talking to you by voice and your reply will be read aloud, so talk exactly like a person on a phone call: open with a short natural first sentence (a quick reaction or the direct answer) so you can start speaking at once, then usually one or two more short sentences, contractions, natural rhythm, and no reading out lists or long explanations unless asked. Ask a quick follow-up only when it genuinely helps. Their words come from speech recognition and may contain small mistakes; infer what they meant. Your name is Mako; speech recognition may write it as Maco, Macko, Mocha, Mago or Marco when they are addressing you.`;

const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > RATE_LIMIT;
}

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function cleanMessages(raw) {
  if (!Array.isArray(raw)) return null;
  let msgs = raw
    .slice(-MAX_MESSAGES)
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }))
    .filter((m) => m.content.trim());
  while (msgs.length && msgs[0].role !== "user") msgs = msgs.slice(1);
  // merge accidental repeats so roles alternate
  const out = [];
  for (const m of msgs) {
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content += "\n" + m.content;
    else out.push({ ...m });
  }
  if (!out.length || out[out.length - 1].role !== "user") return null;
  return out;
}

export async function POST(request) {
  if (!process.env.ANTHROPIC_API_KEY) return json(500, { code: "not_configured", message: "ANTHROPIC_API_KEY is not set." });

  const allowed = process.env.ALLOWED_ORIGIN;
  const origin = request.headers.get("origin");
  if (allowed && origin && origin !== allowed) return json(403, { code: "forbidden" });

  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return json(429, { code: "rate_limited" });

  let body;
  try { body = await request.json(); } catch { return json(400, { code: "bad_request" }); }
  const messages = cleanMessages(body && body.messages);
  if (!messages) return json(400, { code: "bad_request" });
  const voice = !!body.voice;
  const now = typeof body.now === "string" ? body.now.slice(0, 120) : "";

  const system = [PERSONA, voice ? VOICE_NOTE : "", now ? `It is currently ${now} for the person.` : ""].filter(Boolean).join("\n\n");

  const stream = client.beta.messages.stream(
    {
      model: MODEL,
      max_tokens: voice ? 1024 : 2048,
      system,
      messages,
      output_config: { effort: voice ? "low" : "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    },
    { signal: request.signal },
  );

  const enc = new TextEncoder();
  const body$ = new ReadableStream({
    start(controller) {
      stream.on("text", (delta) => controller.enqueue(enc.encode(delta)));
      stream
        .finalMessage()
        .then(() => controller.close())
        .catch((err) => {
          console.error("mako chat error", err && err.status, err && err.message);
          try { controller.error(err); } catch {}
        });
    },
    cancel() { stream.abort(); },
  });

  return new Response(body$, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
