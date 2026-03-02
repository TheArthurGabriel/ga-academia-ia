function jidToPhone(remoteJid) {
  if (!remoteJid) return null;
  return String(remoteJid).split('@')[0];
}

module.exports = { jidToPhone };
