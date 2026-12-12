import { ImageResponse } from 'next/og';
import { createClient } from '@/lib/supabaseServer';

// Renders the home-screen / browser-tab icon as a plain solid-color square,
// using whatever color is currently saved in app_settings. Regenerated on
// every request so it always reflects the latest color — iOS only actually
// re-fetches it the moment you tap "Add to Home Screen", so a color change
// won't retroactively update an icon someone already added.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const size = parseInt(searchParams.get('size') || '512', 10);

  let color = '#1F8A70';
  try {
    const supabase = createClient();
    const { data } = await supabase.from('app_settings').select('icon_color').eq('id', 'main').single();
    if (data?.icon_color) color = data.icon_color;
  } catch {
    // fall back to the default color above
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: color,
        }}
      />
    ),
    {
      width: size,
      height: size,
      headers: {
        'Cache-Control': 'public, max-age=300, must-revalidate',
      },
    }
  );
}