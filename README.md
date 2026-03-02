# GA Academia IA (WhatsApp + Evolution + Google Calendar)

## Run

```bash
cp .env.example .env
# fill envs
npm i
npm run dev
```

## Webhook (Evolution -> this server)

Set Evolution webhook destination to:

`POST https://SEU-DOMINIO.com/webhooks/evolution`

Health:

`GET /health`

## Notes
- Gmail requires OAuth refresh token. Put it in `GOOGLE_REFRESH_TOKEN`.
- By default, this project calls Evolution send endpoint at:
  `POST {EVOLUTION_SERVER_URL}/sedText/{EVOLUTION_INSTANCE}`
  Override with `EVOLUTION_SEND_PATH` if your Evolution uses a different path.
