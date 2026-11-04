# 🎅 Secret Santa Workshop

Minimalist Secret Santa assignment tool with guaranteed derangement + bijection verification, Maileroo email delivery, and **100% anonymous Santa-to-Giftee Q&A**.

<img width="1512" height="839" alt="Secret Santa Workshop UI" src="https://github.com/user-attachments/assets/a8f6ec1d-3299-4ba8-820a-307a6f2d1693" />

## Features

- **Verified Secret Santa Pairings**: Automatically checks for derangement (no self-assignments) and bijection (every participant gets a unique Secret Santa), sealing pairings on-screen with one-way AES-GCM tokens.
- **Anonymous Santa Q&A**: Santas can anonymously send questions to the person they're shopping for (e.g., *"What candy do you like?"* or *"Do you drink coffee?"*), and recipients can reply back without ever seeing their Secret Santa's name or email.
- **Maileroo Integration**: Dispatches assignment emails and anonymous Q&A notifications via the Maileroo API.
- **Durable Activity Log**: Every email and draw is recorded to an append-only JSONL file with recipient identifiers hashed, so you can confirm things actually happened. The log survives container restarts, rebuilds, and redeploys.

## Setup

Copy the environment template and fill in your Maileroo key:

```bash
cp .env.example .env.local
```

### Environment Variables (`.env.local`)

```env
MAILEROO_API_KEY=your_maileroo_sending_key
MAILEROO_API_URL=https://smtp.maileroo.com/api/v2/emails
MAILEROO_FROM="Secret Santa <automated@tomtait.dev>"
MAILEROO_FROM_ADDRESS=automated@tomtait.dev
MAILEROO_FROM_NAME="Secret Santa"
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `MAILEROO_API_KEY` | Yes | Maileroo HTTP API v2 sending key. Used for outbound email. |
| `MAILEROO_API_URL` | No | API endpoint. Defaults to `https://smtp.maileroo.com/api/v2/emails`. |
| `MAILEROO_FROM` | No | Display name and address of the sender. |
| `SECRET_SANTA_TOKEN_SECRET` | No | Secret used to derive the Q&A token encryption key and salt the activity-log hashes. Falls back to `MAILEROO_API_KEY`, then to a random secret generated and persisted in the data directory. Set this explicitly if you want to keep token keys independent of your Maileroo key. |
| `APP_DATA_DIR` | No | Where the activity log and generated secret live. Defaults to `./data`. Set it explicitly in Docker so it does not depend on the process working directory. |

### Running with Docker

```bash
docker compose up -d --build
```

The container listens on port `5007` and is reverse-proxied via Caddy at `https://santa.tomjt.com`.

Activity log entries are written to `./data/email-logs.jsonl` on the host (bind-mounted into the container at `/app/data`), so they survive container recreation, image rebuilds, and redeploys.

### Running locally

```bash
npm install
npm run dev
```

## Notes

- The activity log stores **hashed** recipient identifiers, not raw email addresses, and never stores message bodies. The Q&A token itself is encrypted, one-way, and never logged in plaintext.
- `data/` and `.env.local` are git-ignored. `.env.example` is committed as a template and contains no secrets.
