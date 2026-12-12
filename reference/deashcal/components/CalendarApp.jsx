'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabaseClient';
import { parseMessage, eventCoversDate } from '@/lib/parser';
import ThemeToggle from './ThemeToggle';

function tint(hex, alpha) {
  const m = hex.replace('#', '').match(/.{1,2}/g);
  const [r, g, b] = m.map((x) => parseInt(x, 16));
  return `rgba(${r},${g},${b},${alpha})`;
}

function dateOnly(daysFromNow) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(0, 0, 0, 0);
  return d;
}
function at(daysFromNow, h, m) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(h, m, 0, 0);
  return d;
}
function dayLabel(d) {
  const today = dateOnly(0);
  const tmr = dateOnly(1);
  const dd = new Date(d);
  dd.setHours(0, 0, 0, 0);
  if (dd.getTime() === today.getTime()) return 'Today';
  if (dd.getTime() === tmr.getTime()) return 'Tomorrow';
  return dd.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
}
function fmtTime(d) {
  return new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
// compact form used for ranges, e.g. "9am" or "9:30pm" — lowercase, no space
function fmtTimeCompact(d) {
  const dt = new Date(d);
  let h = dt.getHours();
  const m = dt.getMinutes();
  const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12;
  if (h === 0) h = 12;
  return m === 0 ? `${h}${ap}` : `${h}:${String(m).padStart(2, '0')}${ap}`;
}
function fmtRange(s, en) {
  return `${fmtTimeCompact(s)}–${fmtTimeCompact(en)}`;
}
// true if the title mentions "kiv" (case-insensitive, whole word)
function isKiv(title) {
  return /\bkiv\b/i.test(title || '');
}
function fmtDateNum(d) {
  return new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function monthMatrix(year, month) {
  const first = new Date(year, month, 1);
  // getDay() is 0=Sunday..6=Saturday; shift so 0=Monday..6=Sunday, which
  // is what makes the grid (and the header row below) start on a Monday.
  const startOffset = (first.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);
  const weeks = [];
  let cursor = new Date(gridStart);
  for (let w = 0; w < 6; w++) {
    const row = [];
    for (let d = 0; d < 7; d++) {
      row.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(row);
  }
  return weeks;
}

const RECUR_LABEL = { daily: 'Repeats daily', weekly: 'Repeats weekly', monthly: 'Repeats monthly', yearly: 'Repeats yearly' };
function recurLabel(e) {
  const base = RECUR_LABEL[e.recurrence];
  if (!base) return '';
  if (!e.until) return base;
  return `${base}, until ${new Date(e.until).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

// For a recurring event, re-anchors its displayed start to the given
// calendar day (keeping the original time-of-day) so it sorts and shows
// correctly on every occurrence, not just the first one.
function occurrenceOn(e, day) {
  if (!e.recurrence || e.allDay) return e;
  const occ = new Date(day);
  occ.setHours(e.start.getHours(), e.start.getMinutes(), 0, 0);
  return { ...e, start: occ };
}

export default function CalendarApp({
  initialPeople,
  initialEvents,
  initialNewEvents,
  userId,
  userEmail,
  initialIconColor,
}) {
  const supabase = useMemo(() => createClient(), []);
  const [people, setPeople] = useState(initialPeople);
  const [iconColor, setIconColor] = useState(initialIconColor || '#1F8A70');
  const [events, setEvents] = useState(() =>
    initialEvents.map((e) => ({
      ...e,
      start: new Date(e.start),
      end: e.end ? new Date(e.end) : null,
      until: e.until ? new Date(e.until) : null,
    }))
  );
  const [view, setView] = useState('agenda');
  const [selectedTarget, setSelectedTarget] = useState(initialPeople[0]?.id || null);
  const [input, setInput] = useState('');
  const [pendingAmPm, setPendingAmPm] = useState(null);
  const [editingEvent, setEditingEvent] = useState(null);
  const [newEvents, setNewEvents] = useState(initialNewEvents || []);
  const [showNewModal, setShowNewModal] = useState((initialNewEvents || []).length > 0);
  const [selectedMonthDate, setSelectedMonthDate] = useState(dateOnly(0));
  const [monthCursor, setMonthCursor] = useState({ year: new Date().getFullYear(), month: new Date().getMonth() });

  const peopleMap = useMemo(() => {
    const map = {};
    people.forEach((p) => (map[p.id] = p));
    return map;
  }, [people]);

  const preview = input.trim() ? parseMessage(input, { selectedTarget, events }) : null;

  // realtime sync so both people see each other's changes live
  useEffect(() => {
    const channel = supabase
      .channel('events-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => {
        refreshEvents();
      })
      .subscribe();
    return () => supabase.removeChannel(channel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshEvents() {
    const { data } = await supabase.from('events').select('*').order('start_at');
    if (data) {
      setEvents(
        data.map((e) => ({
          id: e.id,
          title: e.title,
          person: e.person_id,
          allDay: e.all_day,
          start: new Date(e.start_at),
          end: e.end_at ? new Date(e.end_at) : null,
          recurrence: e.recurrence || null,
          period: e.period || null,
          location: e.location || null,
          notes: e.notes || null,
          link: e.link || null,
          until: e.recurrence_until ? new Date(e.recurrence_until) : null,
          skipDates: e.skip_dates || [],
        }))
      );
    }
  }

  async function addEvent(p) {
    const { error } = await supabase.from('events').insert({
      title: p.title,
      person_id: p.person,
      all_day: p.allDay,
      start_at: p.start.toISOString(),
      end_at: p.end ? p.end.toISOString() : p.allDay ? p.start.toISOString() : null,
      recurrence: p.recurrence || null,
      period: p.period || null,
      location: p.location || null,
      notes: p.notes || null,
      link: p.link || null,
    });
    if (!error) refreshEvents();
  }

  async function updateEvent(id, patch) {
    const payload = {};
    if ('title' in patch) payload.title = patch.title;
    if ('person' in patch) payload.person_id = patch.person;
    if ('allDay' in patch) payload.all_day = patch.allDay;
    if ('start' in patch) payload.start_at = patch.start ? patch.start.toISOString() : null;
    if ('end' in patch) payload.end_at = patch.end ? patch.end.toISOString() : null;
    if ('recurrence' in patch) payload.recurrence = patch.recurrence || null;
    if ('period' in patch) payload.period = patch.period || null;
    if ('location' in patch) payload.location = patch.location || null;
    if ('notes' in patch) payload.notes = patch.notes || null;
    if ('link' in patch) payload.link = patch.link || null;
    if ('until' in patch) payload.recurrence_until = patch.until || null;
    if ('skipDates' in patch) payload.skip_dates = patch.skipDates || [];
    const { error } = await supabase.from('events').update(payload).eq('id', id);
    if (!error) refreshEvents();
    return !error;
  }

  async function acknowledgeAll() {
    if (newEvents.length === 0) {
      setShowNewModal(false);
      return;
    }
    const rows = newEvents.map((e) => ({ event_id: e.id, user_id: userId }));
    await supabase.from('event_acks').upsert(rows, { onConflict: 'event_id,user_id' });
    setShowNewModal(false);
  }

  async function deleteOccurrence(event) {
    const key = toDateInputValue(event.start);
    const updated = Array.from(new Set([...(event.skipDates || []), key]));
    const ok = await updateEvent(event.id, { skipDates: updated });
    if (ok) setEditingEvent(null);
  }

  async function removeEvent(id) {
    setEvents((prev) => prev.filter((e) => e.id !== id));
    await supabase.from('events').delete().eq('id', id);
  }

  async function removeMany(ids) {
    setEvents((prev) => prev.filter((e) => !ids.includes(e.id)));
    await supabase.from('events').delete().in('id', ids);
  }

  async function updatePerson(id, patch) {
    setPeople((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    await supabase.from('people').update(patch).eq('id', id);
  }

  async function updateIconColor(color) {
    setIconColor(color);
    await supabase.from('app_settings').update({ icon_color: color }).eq('id', 'main');
  }

  function handleSubmit(e) {
    e.preventDefault();
    const val = input.trim();
    if (!val) return;
    const p = parseMessage(val, { selectedTarget, events });
    if (p.kind === 'cancel') {
      if (p.matches.length > 0) removeMany(p.matches.map((m) => m.id));
      setInput('');
      return;
    }
    if (p.start && p.timeMeta) {
      // couldn't tell am or pm from the text — hold off and ask first
      setPendingAmPm({
        event: p,
        choice1: p.timeMeta.guessedPeriod1,
        choice2: p.timeMeta.kind === 'range' ? p.timeMeta.guessedPeriod2 : null,
      });
      return;
    }
    if (p.start) addEvent(p);
    setInput('');
  }

  function to24(h, ap) {
    if (ap === 'pm' && h < 12) return h + 12;
    if (ap === 'am' && h === 12) return 0;
    return h;
  }

  function confirmAmPm() {
    if (!pendingAmPm) return;
    const { event, choice1, choice2 } = pendingAmPm;
    const meta = event.timeMeta;
    const start = new Date(event.start);
    start.setHours(to24(meta.rawHour1, choice1), meta.min1, 0, 0);
    let end = event.end ? new Date(event.end) : null;
    if (meta.kind === 'range' && end) {
      end.setHours(to24(meta.rawHour2, choice2), meta.min2, 0, 0);
    }
    addEvent({ ...event, start, end });
    setPendingAmPm(null);
    setInput('');
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    window.location.href = '/login';
  }

  function eventRow(e) {
    const p = peopleMap[e.person];
    const kiv = isKiv(e.title);
    return (
      <li
        key={e.id}
        onClick={() => setEditingEvent(e)}
        className="flex items-center gap-3 bg-white dark:bg-card-dark border border-line dark:border-line-dark rounded-xl2 py-2.5 pr-2 overflow-hidden cursor-pointer"
      >
        <span className="w-1.5 self-stretch rounded" style={{ background: p.color }} />
        {e.allDay ? (
          <span className="text-[9.5px] tracking-wide uppercase font-medium text-subtle dark:text-subtle-dark w-16 flex-shrink-0">
            all day
          </span>
        ) : e.period ? (
          <span className="text-[9.5px] tracking-wide uppercase font-medium text-subtle dark:text-subtle-dark w-16 flex-shrink-0">
            {e.period}
          </span>
        ) : (
          <span className="font-display text-[12px] text-subtle dark:text-subtle-dark w-16 flex-shrink-0 tabular-nums leading-tight">
            {e.end ? fmtRange(e.start, e.end) : fmtTime(e.start)}
          </span>
        )}
        <span
          className="flex-1 text-[15px]"
          style={{ fontStyle: kiv ? 'italic' : 'normal', color: kiv ? '#5FA378' : undefined }}
        >
          <span className={kiv ? '' : 'text-ink dark:text-ink-dark'}>{e.title}</span>
          {e.recurrence && (
            <span className="ml-1.5 text-subtle dark:text-subtle-dark text-xs align-middle not-italic" title={recurLabel(e)}>
              ↻
            </span>
          )}
        </span>
        <button
          onClick={(ev) => {
            ev.stopPropagation();
            removeEvent(e.id);
          }}
          className="text-subtle dark:text-subtle-dark opacity-40 hover:opacity-100 text-xs px-2"
        >
          ✕
        </button>
      </li>
    );
  }

  function renderAgenda() {
    let daysToShow = 7;
    events.forEach((e) => {
      const refEnd = e.allDay ? e.end || e.start : e.start;
      const diff = Math.ceil((new Date(refEnd).setHours(0, 0, 0, 0) - dateOnly(0)) / 86400000);
      if (diff + 1 > daysToShow) daysToShow = diff + 1;
    });
    const days = [];
    for (let i = 0; i < daysToShow; i++) days.push(at(i, 0, 0));

    // Days with nothing on them are left out entirely — only days that
    // actually have something show up in the list.
    const sections = days
      .map((dayDate) => {
        const list = events
          .filter((e) => eventCoversDate(e, dayDate))
          .map((e) => occurrenceOn(e, dayDate))
          .sort((a, b) => (a.allDay === b.allDay ? a.start - b.start : a.allDay ? -1 : 1));
        return { dayDate, list };
      })
      .filter((s) => s.list.length > 0);

    if (sections.length === 0) {
      return (
        <div className="text-[13px] text-subtle dark:text-subtle-dark py-3 px-1 border border-dashed border-line dark:border-line-dark rounded-xl2">
          nothing on the calendar yet
        </div>
      );
    }

    return (
      <div>
        {sections.map(({ dayDate, list }, i) => (
          <div className="mb-5" key={i}>
            <div className="font-display font-medium text-[13px] mb-2 pb-1.5 border-b border-line dark:border-line-dark flex justify-between text-ink dark:text-ink-dark">
              <span>{dayLabel(dayDate)}</span>
              <span className="text-subtle dark:text-subtle-dark font-normal">{fmtDateNum(dayDate)}</span>
            </div>
            <ul className="flex flex-col gap-1.5">{list.map(eventRow)}</ul>
          </div>
        ))}
      </div>
    );
  }

  function renderWeek() {
    const days = [];
    for (let i = 0; i < 7; i++) days.push(at(i, 0, 0));
    return (
      <div>
        {days.map((dayDate, i) => {
          const list = events
            .filter((e) => eventCoversDate(e, dayDate))
            .map((e) => occurrenceOn(e, dayDate))
            .sort((a, b) => (a.allDay === b.allDay ? a.start - b.start : a.allDay ? -1 : 1));
          return (
            <div className="flex items-start gap-2.5 py-2 border-b border-line dark:border-line-dark" key={i}>
              <div className="w-10 flex-shrink-0">
                <div className="font-display text-[11px] text-subtle dark:text-subtle-dark">
                  {dayDate.toLocaleDateString([], { weekday: 'short' })}
                </div>
                <div className="font-display text-[15px] font-medium text-ink dark:text-ink-dark">
                  {dayDate.getDate()}
                </div>
              </div>
              {list.length === 0 ? (
                <div className="text-xs text-subtle dark:text-subtle-dark pt-1">—</div>
              ) : (
                <div className="flex-1 flex flex-wrap gap-1.5">
                  {list.map((e) => {
                    const p = peopleMap[e.person];
                    const kiv = isKiv(e.title);
                    const timePart = e.allDay
                      ? 'all day'
                      : e.period
                      ? e.period
                      : e.end
                      ? fmtRange(e.start, e.end)
                      : fmtTime(e.start);
                    const label = `${timePart} · ${e.title}` + (e.recurrence ? ' ↻' : '');
                    return (
                      <span
                        key={e.id}
                        onClick={() => setEditingEvent(e)}
                        className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-full text-white cursor-pointer"
                        style={{ background: p.color, fontStyle: kiv ? 'italic' : 'normal' }}
                      >
                        {label}
                        <span
                          className="opacity-70 ml-0.5"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            removeEvent(e.id);
                          }}
                        >
                          ✕
                        </span>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  function renderMonth() {
    const { year, month } = monthCursor;
    const weeks = monthMatrix(year, month);
    const monthLabel = new Date(year, month, 1).toLocaleDateString([], { month: 'long', year: 'numeric' });
    const todayKey = dateOnly(0).toDateString();

    const dayEvents = events
      .filter((e) => eventCoversDate(e, selectedMonthDate))
      .map((e) => occurrenceOn(e, selectedMonthDate))
      .sort((a, b) => (a.allDay === b.allDay ? a.start - b.start : a.allDay ? -1 : 1));

    return (
      <div>
        <div className="flex items-center justify-between my-1 mb-2.5">
          <button
            onClick={() => shiftMonth(-1)}
            className="bg-white dark:bg-card-dark border border-line dark:border-line-dark rounded-lg w-8 h-8 text-ink dark:text-ink-dark"
          >
            ‹
          </button>
          <span className="font-display font-medium text-sm text-ink dark:text-ink-dark">{monthLabel}</span>
          <button
            onClick={() => shiftMonth(1)}
            className="bg-white dark:bg-card-dark border border-line dark:border-line-dark rounded-lg w-8 h-8 text-ink dark:text-ink-dark"
          >
            ›
          </button>
        </div>
        <div className="grid grid-cols-7 text-center text-[10px] text-subtle dark:text-subtle-dark mb-1">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-[3px]">
          {weeks.flat().map((d, i) => {
            const inMonth = d.getMonth() === month;
            const key = d.toDateString();
            const dEvents = events.filter((e) => eventCoversDate(e, d));
            const allDayEvents = dEvents.filter((e) => e.allDay).slice(0, 2);
            const timedPeople = [...new Set(dEvents.filter((e) => !e.allDay).map((e) => e.person))].slice(0, 3);
            const isToday = key === todayKey;
            const isSelected = key === selectedMonthDate.toDateString();
            return (
              <div
                key={i}
                onClick={() => setSelectedMonthDate(new Date(key))}
                className={[
                  'aspect-square rounded-[10px] flex flex-col items-center justify-center gap-0.5 cursor-pointer text-xs py-1 border',
                  inMonth ? '' : 'opacity-40',
                  isToday ? 'border-ink dark:border-ink-dark' : 'border-transparent',
                  isSelected ? 'bg-ink dark:bg-ink-dark text-paper dark:text-paper-dark' : 'text-ink dark:text-ink-dark',
                ].join(' ')}
              >
                <span>{d.getDate()}</span>
                {allDayEvents.length > 0 && (
                  <span className="flex flex-col gap-[1px] w-[76%]">
                    {allDayEvents.map((e, j) => (
                      <span
                        key={j}
                        className="h-[2.5px] rounded"
                        style={{ background: isSelected ? '#fff' : peopleMap[e.person].color }}
                      />
                    ))}
                  </span>
                )}
                {timedPeople.length > 0 && (
                  <span className="flex gap-[2px]">
                    {timedPeople.map((pid, j) => (
                      <span
                        key={j}
                        className="w-1 h-1 rounded-full"
                        style={{ background: isSelected ? '#fff' : peopleMap[pid].color }}
                      />
                    ))}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-4">
          <div className="font-display font-medium text-[13px] mb-2 pb-1.5 border-b border-line dark:border-line-dark text-ink dark:text-ink-dark">
            {dayLabel(selectedMonthDate)}
          </div>
          {dayEvents.length === 0 ? (
            <div className="text-[13px] text-subtle dark:text-subtle-dark py-3 px-1 border border-dashed border-line dark:border-line-dark rounded-xl2">
              Nothing yet
            </div>
          ) : (
            <ul className="flex flex-col gap-1.5">{dayEvents.map(eventRow)}</ul>
          )}
        </div>
      </div>
    );
  }

  function shiftMonth(delta) {
    let { year, month } = monthCursor;
    month += delta;
    if (month < 0) {
      month = 11;
      year--;
    }
    if (month > 11) {
      month = 0;
      year++;
    }
    setMonthCursor({ year, month });
  }

  return (
    <div className="min-h-screen flex justify-center bg-paper dark:bg-paper-dark">
      <div className="w-full max-w-[420px] min-h-screen flex flex-col">
        <header className="px-5 pt-6 pb-2.5 flex items-center justify-between gap-3">
          <h1 className="font-display font-bold text-[21px] tracking-tight m-0 text-ink dark:text-ink-dark">deash's cal!</h1>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {people.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full"
                style={{ background: tint(p.color, 0.14) }}
              >
                <label
                  className="w-3.5 h-3.5 rounded-full relative cursor-pointer flex-shrink-0"
                  style={{ background: p.color, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.08)' }}
                  title="Change color"
                >
                  <input
                    type="color"
                    value={p.color}
                    onChange={(e) => updatePerson(p.id, { color: e.target.value })}
                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                  />
                </label>
                <span className="text-[11px] font-medium" style={{ color: p.color }}>
                  {p.name}
                </span>
              </div>
            ))}
            <ThemeToggle />
          </div>
        </header>

        <nav className="flex gap-1 mx-5 mb-3 mt-0.5 bg-[#EAEBE7] dark:bg-[#212325] p-[3px] rounded-xl">
          {['agenda', 'week', 'month'].map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={[
                'flex-1 border-none py-2 text-[13px] font-medium rounded-lg transition-colors',
                view === v
                  ? 'bg-white dark:bg-card-dark text-ink dark:text-ink-dark shadow-sm'
                  : 'bg-transparent text-subtle dark:text-subtle-dark',
              ].join(' ')}
            >
              {v}
            </button>
          ))}
        </nav>

        <div className="sticky top-0 px-5 pb-3.5 pt-0.5 bg-paper/95 dark:bg-paper-dark/95 backdrop-blur z-10">
          <div className="flex gap-1.5 mb-2">
            {people.map((p) => {
              const sel = p.id === selectedTarget;
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedTarget(p.id)}
                  className={[
                    'flex-1 text-center text-xs font-medium py-1.5 rounded-[10px] border-[1.5px] cursor-pointer transition-all bg-white dark:bg-card-dark',
                    sel ? 'text-white border-transparent' : 'text-subtle dark:text-subtle-dark border-line dark:border-line-dark',
                  ].join(' ')}
                  style={sel ? { background: p.color } : undefined}
                >
                  add to {p.name}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="relative">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="beach holiday, aug 10 to aug 15"
              autoComplete="off"
              className="w-full border border-line dark:border-line-dark bg-white dark:bg-card-dark text-ink dark:text-ink-dark rounded-xl2 py-3.5 pl-4 pr-[70px] text-[15px] outline-none focus:border-ink dark:focus:border-ink-dark"
            />
            <button
              type="submit"
              className={[
                'absolute right-1.5 top-1.5 bottom-1.5 px-4 border-none rounded-[10px] text-sm font-medium transition-opacity',
                input.trim() ? 'opacity-100' : 'opacity-30',
                preview && preview.kind === 'cancel' ? 'bg-danger text-white' : 'bg-ink dark:bg-ink-dark text-paper dark:text-paper-dark',
              ].join(' ')}
            >
              {preview && preview.kind === 'cancel' ? 'remove' : 'add'}
            </button>
          </form>

          {preview && (
            <div
              className={[
                'mt-2 flex items-center gap-2 text-xs min-h-[16px]',
                preview.kind === 'cancel' ? 'text-danger' : 'text-subtle dark:text-subtle-dark',
              ].join(' ')}
            >
              <span
                className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{ background: preview.kind === 'cancel' ? '#C0432F' : peopleMap[preview.person]?.color }}
              />
              <PreviewText preview={preview} peopleMap={peopleMap} />
            </div>
          )}
        </div>

        <main className="flex-1 px-5 pb-10">
          {view === 'agenda' && renderAgenda()}
          {view === 'week' && renderWeek()}
          {view === 'month' && renderMonth()}
        </main>

        <p className="text-center text-[11px] text-subtle dark:text-subtle-dark px-8 pb-2 leading-relaxed">
          Signed in as {userEmail}. For multi-day events say "Aug 10 to Aug 15"; for one full day say "all day
          tomorrow"; to repeat, add "every week", "daily", "every Monday", or "monthly". "Cancel" removes the
          whole thing, including all future repeats. ·{' '}
          <button onClick={handleSignOut} className="underline">
            Sign out
          </button>{' '}
          ·{' '}
          <label className="underline cursor-pointer" style={{ color: iconColor }}>
            icon color
            <input
              type="color"
              value={iconColor}
              onChange={(e) => updateIconColor(e.target.value)}
              className="sr-only"
            />
          </label>
        </p>
      </div>

      {pendingAmPm && (
        <AmPmModal
          pending={pendingAmPm}
          accentColor={peopleMap[pendingAmPm.event.person]?.color || '#1B1D1E'}
          onChoose={(key, val) => setPendingAmPm((prev) => ({ ...prev, [key]: val }))}
          onConfirm={confirmAmPm}
          onCancel={() => setPendingAmPm(null)}
        />
      )}

      {editingEvent && (
        <EventDetailModal
          event={editingEvent}
          people={people}
          accentColor={peopleMap[editingEvent.person]?.color || '#1B1D1E'}
          onSave={async (patch) => {
            const ok = await updateEvent(editingEvent.id, patch);
            if (ok) setEditingEvent(null);
            return ok;
          }}
          onDelete={() => {
            removeEvent(editingEvent.id);
            setEditingEvent(null);
          }}
          onDeleteOccurrence={() => deleteOccurrence(editingEvent)}
          onClose={() => setEditingEvent(null)}
        />
      )}

      {showNewModal && <NewEventsModal events={newEvents} onAcknowledge={acknowledgeAll} />}
    </div>
  );
}

function toDateInputValue(d) {
  const dt = new Date(d);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
function toTimeInputValue(d) {
  const dt = new Date(d);
  const hh = String(dt.getHours()).padStart(2, '0');
  const mi = String(dt.getMinutes()).padStart(2, '0');
  return `${hh}:${mi}`;
}
function fromDateAndTime(dateStr, timeStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [h, mi] = (timeStr || '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, h, mi, 0, 0);
}

function buildEventDraft(event) {
  const whenMode = event.allDay ? 'allday' : event.period ? 'period' : 'timed';
  return {
    title: event.title || '',
    person: event.person,
    recurrence: event.recurrence || '',
    until: event.until ? toDateInputValue(event.until) : '',
    whenMode,
    startDate: toDateInputValue(event.start),
    endDate: event.end ? toDateInputValue(event.end) : toDateInputValue(event.start),
    startTime: whenMode === 'timed' ? toTimeInputValue(event.start) : '09:00',
    hasEndTime: whenMode === 'timed' && !!event.end,
    endTime: whenMode === 'timed' && event.end ? toTimeInputValue(event.end) : '10:00',
    period: event.period || 'am',
    location: event.location || '',
    notes: event.notes || '',
    link: event.link || '',
  };
}

function buildEventPatch(draft) {
  const patch = {
    title: draft.title.trim() || 'untitled',
    person: draft.person,
    recurrence: draft.recurrence || null,
    until: draft.recurrence ? draft.until || null : null,
    location: draft.location.trim(),
    notes: draft.notes.trim(),
    link: draft.link.trim(),
  };
  if (draft.whenMode === 'allday') {
    patch.allDay = true;
    patch.period = null;
    patch.start = fromDateAndTime(draft.startDate, '00:00');
    patch.end = fromDateAndTime(draft.endDate || draft.startDate, '00:00');
  } else if (draft.whenMode === 'period') {
    patch.allDay = false;
    patch.period = draft.period;
    patch.start = fromDateAndTime(draft.startDate, '00:00');
    patch.end = null;
  } else {
    patch.allDay = false;
    patch.period = null;
    patch.start = fromDateAndTime(draft.startDate, draft.startTime);
    patch.end = draft.hasEndTime ? fromDateAndTime(draft.startDate, draft.endTime) : null;
  }
  return patch;
}

const fieldLabel = 'text-[11px] uppercase tracking-wide text-subtle dark:text-subtle-dark mb-1.5 block';
const fieldInput =
  'w-full border border-line dark:border-line-dark bg-white dark:bg-card-dark text-ink dark:text-ink-dark rounded-[10px] py-2 px-2.5 text-[14px] outline-none focus:border-ink dark:focus:border-ink-dark disabled:opacity-60 disabled:bg-transparent disabled:border-transparent disabled:pl-0';

function EventDetailModal({ event, people, accentColor, onSave, onDelete, onDeleteOccurrence, onClose }) {
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState(() => buildEventDraft(event));
  const [saving, setSaving] = useState(false);

  function set(key, val) {
    setDraft((prev) => ({ ...prev, [key]: val }));
  }

  function startEdit() {
    setDraft(buildEventDraft(event));
    setEditMode(true);
  }

  function cancelEdit() {
    setDraft(buildEventDraft(event));
    setEditMode(false);
  }

  async function handleSave() {
    setSaving(true);
    const ok = await onSave(buildEventPatch(draft));
    setSaving(false);
    if (ok) setEditMode(false);
  }

  const showOptional = (val) => editMode || val;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6">
      <div className="w-full max-w-[340px] max-h-[85vh] overflow-y-auto bg-white dark:bg-card-dark border border-line dark:border-line-dark rounded-xl2 p-5 shadow-xl">
        <div>
          <label className={fieldLabel}>title</label>
          <input
            type="text"
            value={draft.title}
            disabled={!editMode}
            onChange={(e) => set('title', e.target.value)}
            className={fieldInput + ' mb-3.5 text-[16px] font-medium'}
          />
        </div>

        <div className="mb-3.5">
          <label className={fieldLabel}>who</label>
          <select
            value={draft.person}
            disabled={!editMode}
            onChange={(e) => set('person', e.target.value)}
            className={fieldInput}
          >
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-3.5">
          <label className={fieldLabel}>when</label>
          {editMode && (
            <div className="flex gap-1.5 mb-2">
              {[
                ['timed', 'time'],
                ['period', 'am/pm'],
                ['allday', 'all day'],
              ].map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => set('whenMode', val)}
                  className={[
                    'flex-1 py-1.5 rounded-[10px] text-xs font-medium border-[1.5px] transition-colors',
                    draft.whenMode === val
                      ? 'text-white border-transparent'
                      : 'bg-white dark:bg-card-dark text-subtle dark:text-subtle-dark border-line dark:border-line-dark',
                  ].join(' ')}
                  style={draft.whenMode === val ? { background: accentColor } : undefined}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}

          {draft.whenMode === 'allday' ? (
            <div className="flex gap-2">
              <input
                type="date"
                value={draft.startDate}
                disabled={!editMode}
                onChange={(e) => set('startDate', e.target.value)}
                className={fieldInput}
              />
              <input
                type="date"
                value={draft.endDate}
                disabled={!editMode}
                onChange={(e) => set('endDate', e.target.value)}
                className={fieldInput}
              />
            </div>
          ) : draft.whenMode === 'period' ? (
            <div className="flex gap-2">
              <input
                type="date"
                value={draft.startDate}
                disabled={!editMode}
                onChange={(e) => set('startDate', e.target.value)}
                className={fieldInput}
              />
              <select
                value={draft.period}
                disabled={!editMode}
                onChange={(e) => set('period', e.target.value)}
                className={fieldInput}
              >
                <option value="am">am</option>
                <option value="pm">pm</option>
              </select>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <input
                  type="date"
                  value={draft.startDate}
                  disabled={!editMode}
                  onChange={(e) => set('startDate', e.target.value)}
                  className={fieldInput}
                />
                <input
                  type="time"
                  value={draft.startTime}
                  disabled={!editMode}
                  onChange={(e) => set('startTime', e.target.value)}
                  className={fieldInput}
                />
              </div>
              {editMode && (
                <label className="flex items-center gap-1.5 text-xs text-subtle dark:text-subtle-dark">
                  <input
                    type="checkbox"
                    checked={draft.hasEndTime}
                    onChange={(e) => set('hasEndTime', e.target.checked)}
                  />
                  ends at a specific time
                </label>
              )}
              {draft.hasEndTime && (
                <input
                  type="time"
                  value={draft.endTime}
                  disabled={!editMode}
                  onChange={(e) => set('endTime', e.target.value)}
                  className={fieldInput}
                />
              )}
            </div>
          )}
        </div>

        <div className="mb-3.5">
          <label className={fieldLabel}>repeats</label>
          <select
            value={draft.recurrence}
            disabled={!editMode}
            onChange={(e) => set('recurrence', e.target.value)}
            className={fieldInput}
          >
            <option value="">doesn't repeat</option>
            <option value="daily">daily</option>
            <option value="weekly">weekly</option>
            <option value="monthly">monthly</option>
            <option value="yearly">yearly</option>
          </select>
        </div>

        {draft.recurrence && (editMode || draft.until) && (
          <div className="mb-3.5">
            <label className={fieldLabel}>ends on</label>
            <input
              type="date"
              value={draft.until}
              disabled={!editMode}
              placeholder={editMode ? 'optional — leave blank to repeat forever' : ''}
              onChange={(e) => set('until', e.target.value)}
              className={fieldInput}
            />
            {editMode && !draft.until && (
              <p className="text-[11px] text-subtle dark:text-subtle-dark mt-1">
                leave blank to repeat forever
              </p>
            )}
          </div>
        )}

        {editMode && event.recurrence && (
          <p className="text-[11px] text-subtle dark:text-subtle-dark -mt-2.5 mb-3.5">
            editing here changes the whole series, not just this occurrence
          </p>
        )}

        {showOptional(draft.location) && (
          <div className="mb-3.5">
            <label className={fieldLabel}>location</label>
            <input
              type="text"
              value={draft.location}
              disabled={!editMode}
              placeholder={editMode ? 'optional' : ''}
              onChange={(e) => set('location', e.target.value)}
              className={fieldInput}
            />
          </div>
        )}

        {showOptional(draft.notes) && (
          <div className="mb-3.5">
            <label className={fieldLabel}>notes</label>
            <textarea
              value={draft.notes}
              disabled={!editMode}
              placeholder={editMode ? 'optional' : ''}
              onChange={(e) => set('notes', e.target.value)}
              rows={2}
              className={fieldInput + ' resize-none'}
            />
          </div>
        )}

        {showOptional(draft.link) && (
          <div className="mb-1">
            <label className={fieldLabel}>link</label>
            <input
              type="url"
              value={draft.link}
              disabled={!editMode}
              placeholder={editMode ? 'optional' : ''}
              onChange={(e) => set('link', e.target.value)}
              className={fieldInput}
            />
          </div>
        )}

        <div className="flex items-center justify-between mt-5 pt-4 border-t border-line dark:border-line-dark">
          {event.recurrence ? (
            <div className="flex flex-col gap-1 items-start">
              <button
                type="button"
                onClick={onDeleteOccurrence}
                className="text-xs font-medium text-danger"
              >
                delete this one
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="text-xs font-medium text-danger opacity-70"
              >
                delete whole series
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onDelete}
              className="text-xs font-medium text-danger"
            >
              delete
            </button>
          )}
          <div className="flex gap-2">
            {editMode ? (
              <>
                <button
                  type="button"
                  onClick={cancelEdit}
                  disabled={saving}
                  className="py-2 px-4 rounded-[10px] text-sm font-medium border-[1.5px] border-line dark:border-line-dark text-subtle dark:text-subtle-dark"
                >
                  cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="py-2 px-4 rounded-[10px] text-sm font-medium bg-ink dark:bg-ink-dark text-paper dark:text-paper-dark disabled:opacity-60"
                >
                  {saving ? 'saving…' : 'save'}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2 px-4 rounded-[10px] text-sm font-medium border-[1.5px] border-line dark:border-line-dark text-subtle dark:text-subtle-dark"
                >
                  close
                </button>
                <button
                  type="button"
                  onClick={startEdit}
                  className="py-2 px-4 rounded-[10px] text-sm font-medium bg-ink dark:bg-ink-dark text-paper dark:text-paper-dark"
                >
                  edit
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function fmtHourMin(h, min) {
  let hh = h % 12;
  if (hh === 0) hh = 12;
  return min === 0 ? `${hh}` : `${hh}:${String(min).padStart(2, '0')}`;
}

function AmPmModal({ pending, accentColor, onChoose, onConfirm, onCancel }) {
  const { event, choice1, choice2 } = pending;
  const meta = event.timeMeta;

  function toggleRow(label, timeLabel, choiceKey, value) {
    return (
      <div className="mb-4 last:mb-0">
        <p className="text-[11px] uppercase tracking-wide text-subtle dark:text-subtle-dark mb-1.5">
          {label} — {timeLabel}
        </p>
        <div className="flex gap-1.5">
          {['am', 'pm'].map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onChoose(choiceKey, opt)}
              className={[
                'flex-1 py-2 rounded-[10px] text-sm font-medium uppercase border-[1.5px] transition-colors',
                value === opt
                  ? 'text-white border-transparent'
                  : 'bg-white dark:bg-card-dark text-subtle dark:text-subtle-dark border-line dark:border-line-dark',
              ].join(' ')}
              style={value === opt ? { background: accentColor } : undefined}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6">
      <div className="w-full max-w-[320px] bg-white dark:bg-card-dark border border-line dark:border-line-dark rounded-xl2 p-5 shadow-xl">
        <p className="text-[13px] text-subtle dark:text-subtle-dark mb-1">just to confirm —</p>
        <p className="text-[15px] font-medium text-ink dark:text-ink-dark mb-4">{event.title}</p>

        {toggleRow(
          meta.kind === 'range' ? 'start time' : 'time',
          fmtHourMin(meta.rawHour1, meta.min1),
          'choice1',
          choice1
        )}
        {meta.kind === 'range' &&
          toggleRow('end time', fmtHourMin(meta.rawHour2, meta.min2), 'choice2', choice2)}

        <div className="flex gap-2 mt-5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-[10px] text-sm font-medium border-[1.5px] border-line dark:border-line-dark text-subtle dark:text-subtle-dark"
          >
            cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-[10px] text-sm font-medium bg-ink dark:bg-ink-dark text-paper dark:text-paper-dark"
          >
            confirm
          </button>
        </div>
      </div>
    </div>
  );
}

function PreviewText({ preview, peopleMap }) {
  if (preview.kind === 'cancel') {
    if (preview.matches.length === 0) return <span>Nothing matches that yet</span>;
    if (preview.matches.length === 1) {
      return (
        <span>
          Will cancel: <strong>{preview.matches[0].title}</strong> · {dayLabel(preview.matches[0].start)}
        </span>
      );
    }
    return (
      <span>
        Will cancel <strong>{preview.matches.length} events</strong>
      </span>
    );
  }
  if (preview.start && preview.allDay) {
    const range =
      preview.end && preview.end.getTime() !== preview.start.getTime()
        ? `${fmtDateNum(preview.start)}–${fmtDateNum(preview.end)}`
        : `${fmtDateNum(preview.start)}, all day`;
    return (
      <span>
        <strong>{preview.title}</strong> · {range} · {peopleMap[preview.person]?.name}
      </span>
    );
  }
  if (preview.start) {
    const dayPart = dayLabel(preview.start) === 'Today' || dayLabel(preview.start) === 'Tomorrow'
      ? dayLabel(preview.start)
      : preview.start.toLocaleDateString([], { weekday: 'short' });
    const timePart = preview.period
      ? preview.period
      : preview.end
      ? fmtRange(preview.start, preview.end)
      : preview.start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return (
      <span>
        <strong>{preview.title}</strong> · {dayPart} {timePart} · {peopleMap[preview.person]?.name}
        {preview.recurrence ? ` · repeats ${preview.recurrence}` : ''}
      </span>
    );
  }
  return <span>no time found yet — add one, like &apos;thursday 7pm&apos;</span>;
}

function NewEventsModal({ events, onAcknowledge }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6">
      <div className="w-full max-w-[320px] max-h-[80vh] overflow-y-auto bg-white dark:bg-card-dark border border-line dark:border-line-dark rounded-xl2 p-5 shadow-xl">
        <p className="text-[15px] font-medium text-ink dark:text-ink-dark mb-1">
          new since you were last here
        </p>
        <p className="text-[13px] text-subtle dark:text-subtle-dark mb-4">
          {events.length} {events.length === 1 ? 'thing was' : 'things were'} added while you were away.
        </p>

        <ul className="flex flex-col gap-1.5 mb-5">
          {events.map((e) => {
            const timePart = e.allDay
              ? 'all day'
              : e.period
              ? e.period
              : e.end
              ? fmtRange(e.start, e.end)
              : fmtTime(e.start);
            return (
              <li
                key={e.id}
                className="text-[13px] text-ink dark:text-ink-dark border border-line dark:border-line-dark rounded-[10px] px-3 py-2"
              >
                <span className="font-medium">{e.title}</span>
                <span className="text-subtle dark:text-subtle-dark">
                  {' '}
                  · {dayLabel(e.start)} {timePart}
                </span>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          onClick={onAcknowledge}
          className="w-full py-2.5 rounded-[10px] text-sm font-medium bg-ink dark:bg-ink-dark text-paper dark:text-paper-dark"
        >
          acknowledge all
        </button>
      </div>
    </div>
  );
}
