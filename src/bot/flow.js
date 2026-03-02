const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const tz = require('dayjs/plugin/timezone');
const customParseFormat = require('dayjs/plugin/customParseFormat');
const { suggestNextSlots, createExperimentalEvent } = require('../calendar/calendar');
const { getLeadState, setLeadState } = require('../state/memoryStore');

dayjs.extend(utc);
dayjs.extend(tz);
dayjs.extend(customParseFormat);

function formatSlot(slot) {
  const timezone = process.env.TIMEZONE || 'America/Sao_Paulo';
  const d = dayjs(slot.start).tz(timezone);
  // Ex: Seg 10:00
  const weekday = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][d.day()];
  return `${weekday} ${d.format('HH:mm')}`;
}

function parseChoice(text, slots) {
  if (!text) return null;
  const t = String(text).trim().toLowerCase();
  const m = t.match(/\b([1-3])\b/);
  if (m) {
    const idx = Number(m[1]) - 1;
    return slots[idx] || null;
  }
  return null;
}

async function handleInbound({ phone, name, text }) {
  const state = getLeadState(phone);

  // stage machine: new -> askObjective -> choosingSlot -> askedName(optional) -> confirmed
  if (state.stage === 'new') {
    state.profile.pushName = name;
    state.stage = 'askObjective';
    setLeadState(phone, state);
    return {
      text: `Oi${name ? `, ${name}` : ''}! Vamos agendar sua aula experimental gratuita (60 min) na GA Academia.\n\nQual seu objetivo principal: emagrecer, ganhar massa ou saúde/condicionamento?`,
    };
  }

  if (state.stage === 'askObjective') {
    state.profile.objective = text?.slice(0, 120);

    const slots = await suggestNextSlots({ from: new Date(), count: 3 });
    state.lastSlots = slots.map(s => ({ start: s.start.toISOString() }));
    state.stage = 'choosingSlot';
    setLeadState(phone, state);

    const lines = slots.map((s, i) => `${i + 1}) ${formatSlot(s)}`).join('\n');
    return {
      text: `Perfeito. Tenho estes horários livres (seg–sex, 08:00–20:00):\n${lines}\n\nQual você prefere? (responda 1, 2 ou 3)`,
    };
  }

  if (state.stage === 'choosingSlot') {
    const slots = (state.lastSlots || []).map(s => ({ start: s.start }));
    const chosen = parseChoice(text, slots);

    if (!chosen) {
      return { text: 'Me diga qual opção você prefere: 1, 2 ou 3.' };
    }

    // create event
    const start = chosen.start;
    const pushName = state.profile.pushName || name;
    const objective = state.profile.objective;

    const event = await createExperimentalEvent({
      name: pushName,
      phone,
      objective,
      start,
    });

    state.stage = 'confirmed';
    state.profile.eventId = event.id;
    setLeadState(phone, state);

    return {
      text: `Fechado! Aula experimental agendada: ${formatSlot({ start })}.\n\n✅ Duração: 60 min\n✅ Chegar 5 min antes\n✅ Idade mínima: 14+\n✅ Não precisa levar nada\n\nSe precisar remarcar, é só me avisar aqui.`,
    };
  }

  if (state.stage === 'confirmed') {
    return { text: 'Seu agendamento já está confirmado. Se quiser, posso te ajudar a remarcar: você prefere manhã, tarde ou noite?' };
  }

  return { text: 'Vamos agendar sua aula experimental gratuita. Quer para qual dia/horário?' };
}

module.exports = { handleInbound };
