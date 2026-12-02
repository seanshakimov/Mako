# Mako

Mako is an always-on AI agent you talk to. She's being built for two jobs:

- **Work on your projects around the clock**, even when your computer is closed: inspect code, run tests, fix what's broken and open changes for review, and operate your computer when you allow it.
- **Plan your events**: scan your email and messages for upcoming events and meetings, add them to your reminders, and flag clashes.
- **Ask from anywhere**: hold a shortcut (⌥ Space) in any app, like a dictation hotkey, and ask out loud to search your email and messages, or to search your code and projects for errors that Mako then fixes for your review.

This repo is the landing site and an early **voice preview**: tap once, say what you need, pause, and Mako answers out loud. She starts speaking while the rest of her reply is still being written, and you can interrupt her mid-sentence. The preview is conversation only; it can't touch your computer, code, email or calendar yet.

The site is static pages plus two small Vercel functions:

| File | What it does |
|---|---|
| `index.html` | The landing page: what Mako is for, plus the working voice preview |
| `mission.html` | The mission: Mako's two jobs, six goals, her rules and a rough roadmap |
| `site.css`, `motion.js` | Shared styles (white and purple) and the page animations |
| `api/chat.js` | Streams Mako's replies from Claude. Mako's personality lives here, and requests are limited to short chats so the endpoint can't be used as a general Claude proxy |
| `api/tts.js` | Optional: a human-sounding ElevenLabs voice. Without it the page uses the browser's built-in voices |

## Deploy to Vercel

1. Import this repo at [vercel.com/new](https://vercel.com/new). No build settings are needed: leave Framework Preset as **Other**.
2. Under **Settings → Environment Variables**, add:

   | Variable | Required | Notes |
   |---|---|---|
   | `ANTHROPIC_API_KEY` | Yes | From [console.anthropic.com](https://console.anthropic.com) |
   | `MAKO_MODEL` | No | Defaults to `claude-opus-5-5`. Set `claude-haiku-5-5` for even faster, cheaper replies |
   | `ELEVENLABS_API_KEY` | No | Turns on the ElevenLabs voice |
   | `ELEVENLABS_VOICE_ID` | No | The ElevenLabs voice to use (needed with the key above) |
   | `ALLOWED_ORIGIN` | No | e.g. `https://mako.vercel.app`, so only your site can call the API |

3. Redeploy after adding variables.

Set a monthly spend limit on your Anthropic account (and ElevenLabs, if used): the demo is public, so anyone who visits can talk to Mako on your key. Each IP is limited to 30 replies a minute.

## Browser support

| Browser | Talk to her | Hear her | Type |
|---|---|---|---|
| Chrome, Edge, Arc | Yes | Yes | Yes |
| Safari on Mac and iPhone | Yes | Yes | Yes |
| Chrome on Android | Yes | Yes | Yes |
| Firefox, Brave | No | Yes | Yes |

Speech recognition is the browser's own. In Chrome it is sent to Google's speech service to be transcribed.

## Run locally

```sh
npm install
npx vercel dev
```

Put your keys in `.env.local` (see `.env.example`). The microphone needs `localhost` or HTTPS.

## Also runs on claude.ai

The same `index.html` works as a claude.ai artifact. There it uses Claude's built-in dictation, voice and replies instead of the `/api` functions, so no keys are needed.
