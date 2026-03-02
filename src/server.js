require('dotenv').config();
const express = require('express');
const { log } = require('./utils/log');
const { normalizeEvolutionWebhook } = require('./evolution/normalize');
const { jidToPhone } = require('./utils/phone');
const { sendText } = require('./evolution/client');
const { handleInbound } = require('./bot/flow');

const app = express();
app.use(express.json({ limit: '2mb' }));

app.get('/health', (req, res) => res.status(200).send('ok'));

app.post('/webhooks/evolution', async (req, res) => {
  // ACK fast
  res.status(200).json({ ok: true });

  try {
    const norm = normalizeEvolutionWebhook(req.body);
    if (!norm.ok) {
      log.warn({ err: norm.error }, 'Invalid webhook payload');
      return;
    }

    const msg = norm.msg;
    if (msg.fromMe) return;

    const phone = jidToPhone(msg.remoteJid);
    const text = msg.text;
    const name = msg.pushName;

    if (!phone || !text) {
      log.info({ phone, hasText: !!text }, 'Ignoring non-text / missing phone');
      return;
    }

    const out = await handleInbound({ phone, name, text });
    if (out?.text) {
      await sendText({ to: phone, text: out.text });
    }
  } catch (err) {
    log.error({ err: err?.response?.data || err.message }, 'Webhook processing failed');
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => log.info({ port }, 'GA Academia IA server listening'));
