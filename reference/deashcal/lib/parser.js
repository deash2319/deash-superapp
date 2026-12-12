// Rule-based parser for the chat-style "add event" input.
// Ported directly from the design prototype — free, offline, no API calls.

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function dateOnly(now, daysFromNow) {
  const d = new Date(now);
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(0, 0, 0, 0);
  return d;
}

function absDate(now, monthIdx, day) {
  let year = now.getFullYear();
  let d = new Date(year, monthIdx, day, 0, 0, 0, 0);
  if (d < dateOnly(now, 0)) d.setFullYear(year + 1);
  return d;
}

function extractDate(now, lower) {
  let m;
  if ((m = lower.match(/\btomorrow\b/))) return { date: dateOnly(now, 1), matched: m[0] };
  if ((m = lower.match(/\btoday\b/))) return { date: dateOnly(now, 0), matched: m[0] };
  for (let i = 0; i < WEEKDAYS.length; i++) {
    const re = new RegExp('\\b(next )?' + WEEKDAYS[i] + '\\b');
    if ((m = lower.match(re))) {
      let diff = (i - now.getDay() + 7) % 7;
      if (diff === 0) diff = 7;
      if (m[1]) diff += 7;
      return { date: dateOnly(now, diff), matched: m[0] };
    }
  }
  let re1 = /\b(\d{1,2})(st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;
  if ((m = lower.match(re1))) {
    const day = parseInt(m[1], 10);
    const mon = MONTHS.indexOf(m[3].toLowerCase());
    return { date: absDate(now, mon, day), matched: m[0] };
  }
  let re2 = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(st|nd|rd|th)?\b/i;
  if ((m = lower.match(re2))) {
    const mon = MONTHS.indexOf(m[1].toLowerCase());
    const day = parseInt(m[2], 10);
    return { date: absDate(now, mon, day), matched: m[0] };
  }
  return null;
}

function extractDateRange(now, lower) {
  const d1 = extractDate(now, lower);
  if (!d1) return null;
  const idx = lower.indexOf(d1.matched);
  const afterD1 = lower.slice(idx + d1.matched.length);
  const connMatch = afterD1.match(/^\s*(to|through|until|thru|-|–)\s*/);
  if (!connMatch) return null;
  const afterConn = afterD1.slice(connMatch[0].length);
  const d2 = extractDate(now, afterConn);
  if (!d2) return null;
  return { start: d1.date, end: d2.date, matchedParts: [d1.matched, connMatch[1], d2.matched] };
}

// A single time token: hour, then an optional minute in any of four shapes
// (colon "7:30", dot "7.30", space "7 30", or run-together "730"/"0730"),
// then an optional am/pm. Backtracking on the hour group is what makes the
// run-together case split correctly ("730" -> hour 7 + min 30, "0730" ->
// hour 07 + min 30) — see extractTime/extractTimeRange for how it's read.
const TIME_TOKEN = '(\\d{1,2})(?:[:.](\\d{2})|\\s+([0-5]\\d)|(\\d{2}))?\\s*(am|pm)?';

function readTimeToken(hStr, colonMin, spaceMin, concatMin, ampm) {
  const h = parseInt(hStr, 10);
  let min = 0;
  if (colonMin !== undefined) min = parseInt(colonMin, 10);
  else if (spaceMin !== undefined) min = parseInt(spaceMin, 10);
  else if (concatMin !== undefined) min = parseInt(concatMin, 10);
  return { h, min, ampm };
}

// Turns a raw hour/minute/am-pm reading into a final 24-hour value, and
// figures out whether we actually need to ask the user am or pm.
// - If am/pm was typed, it's never ambiguous.
// - If the hour is 13-23 (or 0), it's an unambiguous 24-hour-clock value
//   ("1430" can only mean 2:30pm) — no need to ask.
// - Otherwise (1-12, no am/pm) we guess — small bare numbers assume pm,
//   same as before — but flag it ambiguous so the UI can confirm.
function finishTime(hRaw, min, ampm, hadAt) {
  const explicit = !!ampm;
  let h = hRaw;
  let ambiguous = !explicit;
  if (explicit) {
    if (ampm === 'pm' && h < 12) h += 12;
    if (ampm === 'am' && h === 12) h = 0;
  } else if (hRaw >= 13 || hRaw === 0) {
    ambiguous = false; // already unambiguous 24-hour value
  } else if (!hadAt && h < 8) {
    h += 12; // bare small numbers -> assume pm (unchanged default guess)
  }
  const guessedPeriod = h >= 12 ? 'pm' : 'am';
  return { h, min, hadAmPm: explicit, ambiguous, guessedPeriod, rawHour: hRaw };
}

function extractTime(lower) {
  const re = new RegExp('\\b(at\\s+)?' + TIME_TOKEN + '\\b');
  const m = lower.match(re);
  if (!m) return null;
  const hRaw = parseInt(m[2], 10);
  if (hRaw > 23) return null;
  const { h, min, ampm } = readTimeToken(m[2], m[3], m[4], m[5], m[6]);
  if (min > 59) return null;
  const t = finishTime(h, min, ampm, !!m[1]);
  return { ...t, matched: m[0] };
}

// "9-11am", "9am-11am", "9 to 11am", "730-900", "7.30 to 9.45pm",
// "7 30 to 9 30" — a start and end time in one phrase. If only one side
// carries am/pm, the other side borrows it (with a small correction for
// ranges that cross noon, e.g. "11-1pm").
function extractTimeRange(lower) {
  const re = new RegExp(
    '\\b' + TIME_TOKEN + '\\s*(?:-|–|to|until|thru|through)\\s*' + TIME_TOKEN + '\\b',
    'i'
  );
  const m = lower.match(re);
  if (!m) return null;

  const h1Raw = parseInt(m[1], 10);
  const h2Raw = parseInt(m[6], 10);
  if (h1Raw > 23 || h2Raw > 23) return null;
  const g1 = readTimeToken(m[1], m[2], m[3], m[4], m[5]);
  const g2 = readTimeToken(m[6], m[7], m[8], m[9], m[10]);
  if (g1.min > 59 || g2.min > 59) return null;

  let ap1 = g1.ampm;
  let ap2 = g2.ampm;
  const explicit1 = !!ap1;
  const explicit2 = !!ap2;
  const unambiguous1 = !explicit1 && (g1.h >= 13 || g1.h === 0);
  const unambiguous2 = !explicit2 && (g2.h >= 13 || g2.h === 0);

  if (!ap1 && !ap2) {
    ap1 = unambiguous1 ? 'pm' : g1.h < 8 ? 'pm' : 'am';
    ap2 = unambiguous2 ? 'pm' : g2.h < 8 ? 'pm' : 'am';
  } else {
    if (!ap1) ap1 = unambiguous1 ? 'pm' : g1.h > g2.h ? (ap2 === 'pm' ? 'am' : 'pm') : ap2;
    if (!ap2) ap2 = unambiguous2 ? 'pm' : ap1;
  }

  function to24(h, ap) {
    if (ap === 'pm' && h < 12) return h + 12;
    if (ap === 'am' && h === 12) return 0;
    return h;
  }
  const h1 = unambiguous1 ? g1.h : to24(g1.h, ap1);
  const h2 = unambiguous2 ? g2.h : to24(g2.h, ap2);

  return {
    h1, min1: g1.min, h2, min2: g2.min,
    rawHour1: g1.h, rawHour2: g2.h,
    matched: m[0],
    ambiguous: !explicit1 && !unambiguous1 ? true : !explicit2 && !unambiguous2 ? true : false,
    ambiguous1: !explicit1 && !unambiguous1,
    ambiguous2: !explicit2 && !unambiguous2,
    guessedPeriod1: ap1,
    guessedPeriod2: ap2,
  };
}

// A bare "am" or "pm" with no digits nearby — used when someone wants a
// schedule pinned to a half of the day without a specific time.
function extractPeriod(lower) {
  const m = lower.match(/\b(am|pm)\b/i);
  if (!m) return null;
  return { period: m[0].toLowerCase(), matched: m[0] };
}

function extractPersonOverride(lower) {
  if (/\bfor ash\b/.test(lower)) return 'ash';
  if (/\bfor deon\b/.test(lower)) return 'deon';
  if (/\bfor (both|us)\b|\btogether\b|\bjoint\b/.test(lower)) return 'joint';
  return null;
}

function extractRecurrence(lower) {
  let m;
  if ((m = lower.match(/\bevery day\b|\bdaily\b/))) return { type: 'daily', matched: m[0] };
  if ((m = lower.match(/\bevery (sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/)))
    return { type: 'weekly', matched: m[0] };
  if ((m = lower.match(/\bevery week\b|\bweekly\b/))) return { type: 'weekly', matched: m[0] };
  if ((m = lower.match(/\bevery month\b|\bmonthly\b/))) return { type: 'monthly', matched: m[0] };
  if ((m = lower.match(/\bevery year\b|\byearly\b|\bannually\b/))) return { type: 'yearly', matched: m[0] };
  return null;
}

function stripWords(title, phrases) {
  phrases.forEach((w) => {
    if (!w) return;
    title = title.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '');
  });
  return title;
}

function cleanTitle(title) {
  title = title
    .replace(/\ball day\b/gi, '')
    .replace(/\bfor (ash|deon|both|us)\b/gi, '')
    .replace(/\btogether\b|\bjoint\b/gi, '')
    .replace(/[,:\-–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!title) title = 'untitled';
  return title.toLowerCase();
}

export function parseAdd(text, { now = new Date(), selectedTarget = 'you' } = {}) {
  const original = text.trim();
  const lower = original.toLowerCase();
  const override = extractPersonOverride(lower);
  const person = override || selectedTarget;

  const recurrence = extractRecurrence(lower);
  const recurType = recurrence ? recurrence.type : null;
  // Title-only: strip the recurrence phrase from the text first so leftover
  // date/time phrases can be stripped after it without fighting over
  // overlapping words (e.g. "every monday" vs "monday"). Date/time
  // *extraction* below always reads from the full, un-stripped `lower`.
  const titleBase = recurrence
    ? original.replace(new RegExp(recurrence.matched.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '')
    : original;

  // multi-day: "aug 10 to aug 15" (recurrence isn't supported on date ranges)
  const range = extractDateRange(now, lower);
  if (range) {
    const title = cleanTitle(stripWords(titleBase, range.matchedParts));
    return { kind: 'add', title, person, allDay: true, start: range.start, end: range.end, recurrence: null };
  }

  // single full day: "all day tomorrow"
  if (/\ball day\b/.test(lower)) {
    const d = extractDate(now, lower);
    if (d) {
      const title = cleanTitle(stripWords(titleBase, [d.matched]));
      return { kind: 'add', title, person, allDay: true, start: d.date, end: d.date, recurrence: recurType };
    }
  }

  // normal timed event
  const d = extractDate(now, lower);
  let start = null;
  let end = null;
  let period = null;
  let matched = '';
  let timeMeta = null;
  const rest = d ? lower.replace(d.matched, '') : lower;

  const timeRange = extractTimeRange(rest);
  const t = timeRange ? null : extractTime(rest);
  const per = timeRange || t ? null : extractPeriod(rest);

  if (d) {
    start = new Date(d.date);
    matched = d.matched;
    if (timeRange) {
      start.setHours(timeRange.h1, timeRange.min1, 0, 0);
      end = new Date(d.date);
      end.setHours(timeRange.h2, timeRange.min2, 0, 0);
      matched += ' ' + timeRange.matched;
    } else if (t) {
      start.setHours(t.h, t.min, 0, 0);
      matched += ' ' + t.matched;
    } else if (per) {
      period = per.period;
      matched += ' ' + per.matched;
    } else {
      start.setHours(9, 0, 0, 0);
    }
  } else if (timeRange) {
    start = dateOnly(now, 0);
    start.setHours(timeRange.h1, timeRange.min1, 0, 0);
    end = dateOnly(now, 0);
    end.setHours(timeRange.h2, timeRange.min2, 0, 0);
    matched = timeRange.matched;
  } else if (t) {
    start = dateOnly(now, 0);
    start.setHours(t.h, t.min, 0, 0);
    matched = t.matched;
  } else if (per) {
    start = dateOnly(now, 0);
    period = per.period;
    matched = per.matched;
  } else if (recurType) {
    // "every day" with no explicit date or time — anchor to today, 9am
    start = dateOnly(now, 0);
    start.setHours(9, 0, 0, 0);
  }

  // Carry along enough info for the UI to pop up an am/pm confirmation
  // when we had to guess, and to redo the guess if the user picks the
  // other option — without re-parsing the original text.
  if (timeRange && timeRange.ambiguous) {
    timeMeta = {
      kind: 'range',
      ambiguous1: timeRange.ambiguous1,
      ambiguous2: timeRange.ambiguous2,
      rawHour1: timeRange.rawHour1,
      min1: timeRange.min1,
      guessedPeriod1: timeRange.guessedPeriod1,
      rawHour2: timeRange.rawHour2,
      min2: timeRange.min2,
      guessedPeriod2: timeRange.guessedPeriod2,
    };
  } else if (t && t.ambiguous) {
    timeMeta = {
      kind: 'single',
      rawHour1: t.rawHour,
      min1: t.min,
      guessedPeriod1: t.guessedPeriod,
    };
  }

  const title = cleanTitle(stripWords(titleBase, matched ? matched.split(' ') : []));
  return { kind: 'add', title, person, allDay: false, start, end, period, recurrence: recurType, timeMeta };
}

export function parseCancel(text, { now = new Date(), events = [] } = {}) {
  const original = text.trim();
  const lower = original
    .toLowerCase()
    .replace(/^\s*(cancel|delete|remove)\b/, '')
    .trim();
  const d = extractDate(now, lower);
  let titleRemainder = lower;
  if (d) titleRemainder = lower.replace(d.matched, '').trim();
  titleRemainder = titleRemainder.replace(/[,:\-–]/g, ' ').replace(/\s+/g, ' ').trim();

  const matches = events.filter((e) => {
    const dateOk = d ? eventCoversDate(e, d.date) : true;
    const titleOk = titleRemainder ? e.title.toLowerCase().includes(titleRemainder) : true;
    return dateOk && titleOk;
  });
  return { kind: 'cancel', date: d ? d.date : null, titleRemainder, matches };
}

export function parseMessage(text, opts) {
  if (/^\s*(cancel|delete|remove)\b/i.test(text)) return parseCancel(text, opts);
  return parseAdd(text, opts);
}

// Local YYYY-MM-DD key, used to match a specific day against a recurring
// event's skipped-occurrence list — deliberately not UTC/ISO, so it lines
// up with how the date actually looks on the user's calendar.
function dateKey(d) {
  const dt = new Date(d);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function eventCoversDate(e, d) {
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);

  if (e.recurrence) {
    const anchor = new Date(e.start);
    anchor.setHours(0, 0, 0, 0);
    if (day < anchor) return false;
    if (e.until) {
      const until = new Date(e.until);
      until.setHours(0, 0, 0, 0);
      if (day > until) return false;
    }
    if (e.skipDates && e.skipDates.includes(dateKey(day))) return false;
    switch (e.recurrence) {
      case 'daily':
        return true;
      case 'weekly':
        return day.getDay() === anchor.getDay();
      case 'monthly':
        return day.getDate() === anchor.getDate();
      case 'yearly':
        return day.getDate() === anchor.getDate() && day.getMonth() === anchor.getMonth();
      default:
        return false;
    }
  }

  if (e.allDay) {
    const s = new Date(e.start);
    s.setHours(0, 0, 0, 0);
    const en = new Date(e.end || e.start);
    en.setHours(0, 0, 0, 0);
    return day >= s && day <= en;
  }
  return new Date(e.start).toDateString() === day.toDateString();
}
