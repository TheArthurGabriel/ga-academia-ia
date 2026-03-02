const axios = require('axios');
const { log } = require('../utils/log');

function evolutionConfig() {
  const serverUrl = process.env.EVOLUTION_SERVER_URL;
  const apikey = process.env.EVOLUTION_APIKEY;
  const instance = process.env.EVOLUTION_INSTANCE;
  if (!serverUrl || !apikey || !instance) {
    throw new Error('Missing Evolution config (EVOLUTION_SERVER_URL/EVOLUTION_APIKEY/EVOLUTION_INSTANCE)');
  }
  return { serverUrl, apikey, instance };
}

async function sendText({ to, text }) {
  const { serverUrl, apikey, instance } = evolutionConfig();

  // Evolution route varies by version. User said "sedText".
  // We'll implement as POST {serverUrl}/sedText/{instance} by default.
  // If your Evolution uses a different path, change EVOLUTION_SEND_PATH.
  const sendPath = process.env.EVOLUTION_SEND_PATH || `/sedText/${encodeURIComponent(instance)}`;
  const url = new URL(sendPath, serverUrl).toString();

  const payload = {
    number: to, // phone digits with country code
    text,
  };

  try {
    const res = await axios.post(url, payload, {
      headers: { apikey, 'content-type': 'application/json' },
      timeout: 10_000,
    });
    return res.data;
  } catch (err) {
    log.error({ err: err?.response?.data || err.message, url, payload }, 'Evolution sendText failed');
    throw err;
  }
}

module.exports = { sendText };
