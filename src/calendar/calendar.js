const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const tz = require('dayjs/plugin/timezone');
const customParseFormat = require('dayjs/plugin/customParseFormat');
const { google } = require('googleapis');
const { getOAuth2Client } = require('./googleAuth');

dayjs.extend(utc);
dayjs.extend(tz);
dayjs.extend(customParseFormat);

function getCalendarClient() {
  const auth = getOAuth2Client();
  return google.calendar({ version: 'v3', auth });
}

function cfg() {
  return {
    calendarId: process.env.GOOGLE_CALENDAR_ID,
    timezone: process.env.TIMEZONE || 'America/Sao_Paulo',
    slotMinutes: Number(process.env.SLOT_MINUTES || 60),
    workStart: process.env.WORK_START || '08:00',
    workEnd: process.env.WORK_END || '20:00',
  };
}

function isWeekday(d) {
  const dow = d.day(); // 0 Sun ... 6 Sat
  return dow >= 1 && dow <= 5;
}

function roundUpToHour(d) {
  // enforce "horários redondos"
  const minute = d.minute();
  const second = d.second();
  const ms = d.millisecond();
  let x = d;
  if (minute !== 0 || second !== 0 || ms !== 0) x = d.add(1, 'hour');
  return x.minute(0).second(0).millisecond(0);
}

function nextWorkingSlotStart(now) {
  const { timezone, workStart, workEnd } = cfg();
  const [wsH] = workStart.split(':').map(Number);
  const [weH] = workEnd.split(':').map(Number);

  let d = dayjs(now).tz(timezone);
  d = roundUpToHour(d);

  while (true) {
    if (!isWeekday(d)) {
      // jump to next Monday 08:00
      d = d.add(1, 'day').hour(wsH).minute(0).second(0).millisecond(0);
      continue;
    }

    const startOfWork = d.hour(wsH).minute(0).second(0).millisecond(0);
    const endOfWork = d.hour(weH).minute(0).second(0).millisecond(0);

    if (d.isBefore(startOfWork)) return startOfWork;
    if (d.isSame(endOfWork) || d.isAfter(endOfWork)) {
      d = d.add(1, 'day').hour(wsH).minute(0).second(0).millisecond(0);
      continue;
    }
    return d;
  }
}

async function getBusyRanges(timeMin, timeMax) {
  const calendar = getCalendarClient();
  const { calendarId } = cfg();
  if (!calendarId) throw new Error('Missing GOOGLE_CALENDAR_ID');

  const res = await calendar.freebusy.query({
    requestBody: {
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      items: [{ id: calendarId }],
    },
  });

  const busy = res.data.calendars?.[calendarId]?.busy || [];
  return busy.map(b => ({
    start: dayjs(b.start),
    end: dayjs(b.end),
  }));
}

function overlaps(slotStart, slotEnd, busyRanges) {
  for (const b of busyRanges) {
    if (slotStart.isBefore(b.end) && slotEnd.isAfter(b.start)) return true;
  }
  return false;
}

async function suggestNextSlots({ from, count = 3 }) {
  const { timezone, slotMinutes, workStart, workEnd } = cfg();
  const [wsH] = workStart.split(':').map(Number);
  const [weH] = workEnd.split(':').map(Number);

  let cursor = nextWorkingSlotStart(from);

  // Search window: next 14 days
  const searchEnd = dayjs(cursor).add(14, 'day');

  const busyRanges = await getBusyRanges(cursor, searchEnd);

  const slots = [];
  while (slots.length < count && cursor.isBefore(searchEnd)) {
    if (!isWeekday(cursor)) {
      cursor = cursor.add(1, 'day').hour(wsH).minute(0).second(0).millisecond(0);
      continue;
    }

    const endOfWork = cursor.hour(weH).minute(0).second(0).millisecond(0);
    const slotStart = cursor;
    const slotEnd = slotStart.add(slotMinutes, 'minute');

    // don't start at/after end of work
    if (!slotStart.isBefore(endOfWork)) {
      cursor = cursor.add(1, 'day').hour(wsH).minute(0).second(0).millisecond(0);
      continue;
    }

    if (!overlaps(slotStart, slotEnd, busyRanges)) {
      slots.push({
        start: slotStart.tz(timezone),
        end: slotEnd.tz(timezone),
      });
    }

    cursor = cursor.add(1, 'hour').minute(0).second(0).millisecond(0);
  }

  return slots;
}

async function createExperimentalEvent({ name, phone, objective, start }) {
  const calendar = getCalendarClient();
  const { calendarId, timezone, slotMinutes } = cfg();

  const startDt = dayjs(start).tz(timezone);
  const endDt = startDt.add(slotMinutes, 'minute');

  const summary = `Aula Experimental - ${name || phone}`;
  const descriptionLines = [
    `Lead: ${name || ''}`.trim(),
    `Telefone: ${phone}`,
    objective ? `Objetivo: ${objective}` : null,
    'Regras: chegar 5 min antes | 60 min | 14+ | não precisa levar nada',
  ].filter(Boolean);

  const res = await calendar.events.insert({
    calendarId,
    requestBody: {
      summary,
      description: descriptionLines.join('\n'),
      start: { dateTime: startDt.toISOString(), timeZone: timezone },
      end: { dateTime: endDt.toISOString(), timeZone: timezone },
    },
  });

  return res.data;
}

module.exports = { suggestNextSlots, createExperimentalEvent };
