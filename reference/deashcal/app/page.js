import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabaseServer';
import CalendarApp from '@/components/CalendarApp';

export default async function Home() {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

const { data: peopleRows } = await supabase.from('people').select('*').order('id');
  const { data: eventRows } = await supabase.from('events').select('*').order('start_at');
  const { data: settingsRow } = await supabase.from('app_settings').select('icon_color').eq('id', 'main').single();
  const { data: ackRows } = await supabase.from('event_acks').select('event_id').eq('user_id', user.id);

  const ackedIds = new Set((ackRows || []).map((r) => r.event_id));
  const newFromOther = (eventRows || []).filter(
    (e) => e.created_by && e.created_by !== user.id && !ackedIds.has(e.id)
  );
  const initialNewEvents = newFromOther.map((e) => ({
    id: e.id,
    title: e.title,
    allDay: e.all_day,
    start: e.start_at,
    end: e.end_at || null,
    period: e.period || null,
  }));

  const initialPeople = (peopleRows || []).map((p) => ({ id: p.id, name: p.name, color: p.color }));
  // Dates are passed across the server/client boundary as ISO strings and
  // converted back to Date objects inside CalendarApp — safer than relying
  // on Date instances surviving RSC serialization.
  const initialEvents = (eventRows || []).map((e) => ({
    id: e.id,
    title: e.title,
    person: e.person_id,
    allDay: e.all_day,
    start: e.start_at,
    end: e.end_at || null,
    recurrence: e.recurrence || null,
    period: e.period || null,
    location: e.location || null,
    notes: e.notes || null,
    link: e.link || null,
    until: e.recurrence_until || null,
    skipDates: e.skip_dates || [],
  }));
  const initialIconColor = settingsRow?.icon_color || '#1F8A70';

  return (
    <CalendarApp
      initialPeople={initialPeople}
      initialEvents={initialEvents}
      initialNewEvents={initialNewEvents}
      userId={user.id}
      userEmail={user.email}
      initialIconColor={initialIconColor}
    />
  );
}