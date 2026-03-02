const { z } = require('zod');

const EvolutionWebhookSchema = z.object({
  event: z.string().optional(),
  instance: z.string().optional(),
  data: z.any(),
}).passthrough();

function extractText(message) {
  if (!message) return null;
  if (typeof message.conversation === 'string') return message.conversation;
  if (message.extendedTextMessage?.text) return message.extendedTextMessage.text;
  // add more types later: audioMessage, imageMessage, buttonsResponseMessage...
  return null;
}

function normalizeEvolutionWebhook(body) {
  const parsed = EvolutionWebhookSchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: parsed.error };

  const data = body.data || {};
  const key = data.key || {};

  const remoteJid = key.remoteJid;
  const fromMe = !!key.fromMe;
  const messageId = key.id;
  const pushName = data.pushName;

  const text = extractText(data.message);
  const timestamp = data.messageTimestamp || data.message?.messageTimestamp;

  return {
    ok: true,
    msg: {
      remoteJid,
      fromMe,
      messageId,
      pushName,
      text,
      timestamp,
      raw: body,
    },
  };
}

module.exports = { normalizeEvolutionWebhook };
