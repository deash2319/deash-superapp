# ADR-0020: Church and dinner answered apart, and a held dinner waitlist
Date: 2026-12-22 · Status: proposed

Context: One RSVP covered both events, but some guests will come to only one. Dinner has a pax limit, so 13 people wait for a seat, and everyone should know what they're invited to by the time their invite reaches them.

Options:
- A) A guest_events table, one row per guest per event. Flexible, but every read gains a join, and church and dinner are a fixed pair that won't grow.
- B) Two answers on the guest: church_rsvp and dinner_rsvp, each with a check-back month.
- C) Keep one answer and add "church only" and "dinner only" as values. Can't say yes to one and maybe to the other.

Decision: B.
- The waitlist is ADR-0019's dinner maybe, with an order. People on it are held: their code opens nothing and their group doesn't see them, until they're moved in, made church only, or messaged.
- guests.reply_by gives people invited later their own date.
- A dinner maybe can't check back after their reply-by date, because someone may be waiting for the seat. A church maybe can.
- Someone invited to church only sees nothing about dinner.

Consequences: Seats and headcounts read the dinner answer only. Deon decides on dinner maybes and no-replies past their date; nothing is released by itself. The old rsvp columns stay until a cleanup migration after the next deploy.
