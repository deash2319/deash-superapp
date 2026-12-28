# Moods (`src/lib/moods`)

One face per person per day, for the hub's Mood widget (ADR-0025). Table `core.moods`: both of you read both, each sets only their own (ADR-0013), and taking a face back is a soft delete (ADR-0003). The day is the person's own, worked out on the server from the time zone cookie.

It sits in `core` and `src/lib` because it belongs to the hub, not to an app. The widget is `src/app/(shell)/(hub)/_widgets/hub-mood.widget.tsx`.
