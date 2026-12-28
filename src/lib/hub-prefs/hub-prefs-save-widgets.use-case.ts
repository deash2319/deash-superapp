import { widgetListSchema, type WidgetPlacement } from '@/lib/hub-widgets/hub-widget.entity'
import type { Result } from '@/lib/result'
import type { HubPrefsError, HubScreen } from './hub-prefs.entity'
import type { HubPrefsRepository } from './hub-prefs.ports'

/**
 * Keeps how the person arranged one screen. It only ever changes this list: taking a widget off
 * the page never touches the app the widget reads.
 */
export const saveHubWidgets =
  ({ prefs }: { prefs: HubPrefsRepository }) =>
  async (
    screen: HubScreen,
    widgets: WidgetPlacement[] | null,
  ): Promise<Result<null, HubPrefsError>> => {
    const parsed = widgetListSchema.nullable().safeParse(widgets)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    await prefs.saveWidgets(screen, parsed.data)
    return { ok: true, value: null }
  }
