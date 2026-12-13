
<p align="center">
  <img src="https://raw.githubusercontent.com/mgazah/Cyntron-X/main/utils/bot_image.jpg" width="100%" />
</p>

<p align="center">
  <img src="https://readme-typing-svg.herokuapp.com?font=Orbitron&weight=700&size=30&duration=3000&color=00FF88&center=true&vCenter=true&width=600&lines=⚡+CYNTRON-X+⚡;OWNER:+UNSTOPPABLE;0116368398" />
</p>

<p align="left">
  <img alt="Version" src="https://img.shields.io/badge/VERSION-1.0.0-blue?style=for-the-badge">
  <img alt="Node" src="https://img.shields.io/badge/NODE-%3E%3D18-339933?style=for-the-badge&logo=node.js&logoColor=white">
  <img alt="Library" src="https://img.shields.io/badge/BAILEYS-7.0.0--rc13-25D366?style=for-the-badge&logo=whatsapp&logoColor=white">
  <img alt="Archived" src="https://img.shields.io/badge/ARCHIVED-NO-00FF88?style=for-the-badge">
</p>

Cyntron-X is a multi-device WhatsApp bot: a single Node.js process that pairs with WhatsApp over Baileys, loads every command from `commands/`, and exposes a small web server (`PORT`) for uptime checks and pairing helpers.

---

## ✨ contents 

| Area | Details |
|---|---|
| Commands | **237** across 17 categories |
| Utils / engine | 33 modules in `utils/` |
| Entry point | `index.js` · loader `handler.js` |
| Runtime | Node.js **>= 18** |
| Session | `SESSION_ID` env var (`Cyntron-X:~<base64>` auth bundle) |

### Command categories

| Category | Count | Category | Count |
|---|---|---|---|
| admin | 56 | owner | 47 |
| general | 39 | media | 22 |
| fun | 20 | textmaker | 19 |
| tools | 18 | anime | 7 |
| utility | 5 | convert | 2 |
| reaction | 2 | religeon | 2 |
| ai | 1 | ephoto | 1 |
| ephoto360 | 1 | movies | 1 |
| sports | 1 | | |

### Included capabilities

- **Group administration** — anti-link, anti-tag, anti-spam, anti-bot, anti-view-once, anti-delete, mute/unmute, promote/demote, welcome & goodbye, warnings
- **Owner controls** — self/public mode, prefix, autoreact, autostatus, autotyping, broadcast, restart, update
- **Media & downloaders** — TikTok, Instagram, Facebook, YouTube, play/song, sticker maker, image tools
- **Text makers** — neon, hacker, glitch, fire, ice, matrix and 14 more ephoto styles
- **AI & utilities** — chatbot, GPT helpers, translate, weather, sports scores, QR, hashing, converters

---

## 🧠 Dynamic personality and mood

The owner can configure Cyntron-X responses with the `.personality` command. The settings are persisted in the existing bot settings database, and the chatbot automatically adapts its tone based on the conversation.

```text
.personality status
.personality mood calm|happy|excited|curious|empathetic|focused
.personality name <bot name>
.personality traits friendly, witty, helpful
.personality style concise and playful
.personality emojis on|off
.personality reset
```

Mood changes are intentionally subtle and never override helpful, respectful, or safe behavior.

## 🚀 Quick start

```bash
git clone https://github.com/mgazah/Cyntron-X.git
cd Cyntron-X
npm install --legacy-peer-deps
cp .env.example .env      # then paste your SESSION_ID
npm start
```

`npm start` runs `node multi-session-manager.js`. Use `node index.js` to run one worker directly.

### Multi-session mode

The default `npm start` command now runs `multi-session-manager.js`. It starts one isolated worker per account under `sessions/<account-id>/`. Each worker has its own Baileys auth files, JSON database, owner number, and reconnect state.

Set a strong `MANAGER_TOKEN` on the bot host. To register a newly paired account automatically, set `BOT_MANAGER_URL` and `BOT_MANAGER_TOKEN` on the pairing server to the bot manager URL and the same token. The pairing server will then register the account after WhatsApp confirms the link.

For an existing single-session deployment, run `node index.js` directly or register its `SESSION_ID` through the manager API.

### Required environment

| Variable | Required | Purpose |
|---|---|---|
| `SESSION_ID` | ✅ | WhatsApp auth bundle, format `Cyntron-X:~<base64>`; includes `creds.json` and Signal/app-state keys |
| `PREFIX` | — | Command prefix (default `.`) |
| `GROUP_INVITES` | — | Comma/newline-separated current group invite URLs or codes for automatic joining |
| `PORT` | — | HTTP port for hosts that inject one |
| `IMGBB_API_KEY` | — | Image uploads used by some commands |
| `NVIDIA_API_KEY` | — | AI commands that call NVIDIA endpoints |
| `TELEGRAM_TOKEN` | — | `telegramsticker` and Telegram helpers |
| `GROQ_API_KEY` | — | `transcribe` (speech-to-text via Groq) |
| `OPENWEATHER_API_KEY` | — | `weather` command |
| `AI_API_URL` / `AI_API_KEY` / `AI_BOT_ID` | — | `.chatbot` AI replies |
| `PAIR_API` | — | pairing service used by `.pair` |

Never commit `.env`, `auth/`, or session folders — they are git-ignored. The host must use persistent storage for `sessions/`; `creds.json` alone is not a complete Baileys session.

---

## ☁️ Deployment

Deploy configs are already in the repo: `Procfile` (Heroku), `app.json` (Heroku button), `render.yaml` (Render), `railway.json` (Railway), `cx-platform.json` (CypherX Host).

| Platform | How |
|---|---|
| **Render** | New → Blueprint → point at this repo (`render.yaml`) |
| **Railway** | New project → Deploy the bot from GitHub (`railway.json`), then add the pairing API and pairing-site services using the roots below |
| **Heroku** | `heroku create && git push heroku main`, set `SESSION_ID` |
| **Koyeb / Replit / panel** | Start command `node index.js`, Node 18+ |

Set `SESSION_ID` **before** the first boot, otherwise the process exits waiting for a pairing code.

### Railway: bot + pairing site in one project

Railway should contain three services from this repository:

1. **Cyntron-X bot** — root directory `/`, start command `node multi-session-manager.js` (or `npm start`). Add `MANAGER_TOKEN` and keep the generated bot domain private unless you need the manager API.
2. **Pairing API** — root directory `/pairing-server`, start command `npm start`, health check `/health`. Add `ALLOWED_ORIGINS` with the public HTTPS URL of the pairing-site service, plus `BOT_MANAGER_URL` set to the bot service's public HTTPS URL and `BOT_MANAGER_TOKEN` equal to the bot's `MANAGER_TOKEN`.
3. **Pairing site** — root directory `/pairing-site`, start command `npm start`. Add `PAIRING_API_URL` with the public HTTPS URL of the pairing API service.

Generate a public domain for the pairing-site and pairing API services. After the domains exist, update `ALLOWED_ORIGINS` on the pairing API and redeploy it. The pairing API can then register linked accounts directly with the bot manager; no session string needs to be pasted into Railway for each newly linked account.

---

## 📁 Repository layout

```
Cyntron-X/
├── index.js            # bootstrap, pairing, web server
├── handler.js          # message pipeline + command dispatch
├── database.js         # JSON-backed store
├── config.js           # owner, prefix, defaults, messages
├── launcher.js         # interactive launcher
├── commands/           # 237 commands in 17 categories
├── utils/              # helpers, converters, anti-delete, sticker engine
├── database/           # runtime JSON state (users, groups, warnings)
├── data/               # menu & font settings
├── assets/             # menu images
├── Procfile · app.json · render.yaml · railway.json
└── README_launcher.md  # extra launcher/deploy notes
```

---

## ⚠️ Security notes

- Hardcoded API keys were removed from the source and replaced with env lookups: Telegram (`config.js`, `commands/general/telegramsticker.js`), Groq (`commands/general/transcribe.js`), imgbb (`commands/tools/imgbb.js`), NVIDIA (`utils/nvidia.js`), OpenWeather (`commands/utility/weather.js`). Supply your own via `.env`.
- **Revoke the old keys** — they were embedded in earlier copies of this source and are considered public.
- Rotate any credential that was ever pasted into a chat, commit, or gist.
- `.env`, `auth/`, session folders and `node_modules/` are git-ignored.
- The source is fully unpacked at the repository root — no archive is committed. Use GitHub's **Code → Download ZIP** if you need a packaged copy.

---

## 👑 Credits

| | |
|---|---|
| Owner | UNSTOPPABLE |
| Bot name | Cyntron-X |
| GitHub | [github.com/mgazah](https://github.com/mgazah) |
| Library | [@whiskeysockets/baileys](https://github.com/WhiskeySockets/Baileys) |

> Built by unstoppable · made in Kenya 🇰🇪
