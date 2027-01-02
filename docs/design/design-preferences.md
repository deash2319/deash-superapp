# Design preferences

What Deon has chosen and turned down, in one place. Read it before designing a screen, and add a line when he picks a design. Details stay in the linked docs; if they disagree, the newer one wins. His word in the moment beats this page.

## Across the superapp
| Topic | Preference | When |
|---|---|---|
| Filters | No stacked filter boxes. He called a stack of grey tabs, a switch and a dropdown "AI slop" | 2 Jan 2027 |
| Feedback list | Grouped by app, plain rows, no filters. Chosen over tabs with a filter line, and over a sentence with tappable words | 2 Jan 2027 |
| Remarks | A thread, like a conversation. Chosen over two buttons, a status pill and a separate close step | 2 Jan 2027 |
| Editing | Never show the same field twice. Two remark boxes on one sheet confused him | 2 Jan 2027 |
| Small choices | Keep them small. The full-width Done / Won't do switch felt too big | 2 Jan 2027 |
| App character | Each app keeps its own colours and fonts, in Glass too | 29 Dec 2026 |
| Style | His laptop is Glass, his phone is Classic. Ash starts on Classic on both | 28 Dec 2026 |
| Glass | Likes bent glass edges, a landscape behind and something falling. Thicker glass on busy screens | 28 Dec 2026 |
| Sidebar | The open app's pages always show in the main sidebar, without making it smaller | 30 Dec 2026 |
| Phone or laptop | The phone is for recording quickly. The laptop is for looking back and planning, with its own layout | 30 Dec 2026 |
| Ash's data | Behind a toggle, not always showing | 28 and 30 Dec 2026 |
| Saving | Never waits for something to load | 2 Jan 2027 |
| Bars | Solid in Classic and Glass, never see-through. On a phone always at the very bottom; nothing shows under it or behind the island | 2 Jan 2027 |
| Wedding forms, phone | Cancel and Save side by side after the last field, not a strip that stays on screen | 2 Jan 2027 |

## By app
| App | Chosen | Details |
|---|---|---|
| Our Hub | Design A (Soft tiles) on phones, L (Desktop) on laptops; then a grid of widgets | repo `docs/design/our-hub/`, ADR-0025 |
| Glass in apps | Glass surfaces and rounder corners only; content stays in place | `claude/handover/2026-12-29-glass-in-apps.md` |
| Wedding, laptop | Same features as the phone, easier to reach. Of the wireframes: "it feels right" | `claude/handover/2026-12-22-wedding-desktop.md` |
| Calendar, laptop | List (should really look like a list), Week as an hour grid, Month. am/pm only, dates as "Dec 28" | `claude/plans/2026-12-30-calendar-desktop.md` |
| Health: This week, Trends | Ridge line for the week; blanket or one long ridge for Trends | `claude/handover/2026-12-30-health-desktop-design.md` |
| Health: Plan, History, Body | Threads he can drag; hills for lifts and a food trail with a fixed legend; trained on the left, how it feels on the right | same |
| Fitness, phone | Just what's needed to log. Analysis goes to the laptop | `claude/handover/2026-12-30-fitness-phone-logging.md` |
| Money, shared bills | Like Splitwise or Tricount: quick to add, sorted later, with icons. Approved 2 Jan 2027, built in seven steps | `claude/plans/2027-01-02-money-us-split-design.md` |
| Nook (books) | White space, serif titles and covers, no boxes, with a shelf of spines as a second view; each book's page in its cover's colours, opening on a saved quote. Boxes, pills and grey-pink panels were "AI slop" | `src/apps/nook/README.md` |
| Feedback | Grouped list and thread | `claude/plans/2027-01-02-feedback-grouped-list-and-thread.md` |

## Patterns Claude noticed (not said by Deon; correct these)
- Picks the design with the most character when it also makes the data easier to read (ridge, threads, conversation).
- Prefers grouping things over asking him to filter them.

## How he likes to choose
- Several different designs side by side, as pictures.
- On the real screens: phone and laptop, inside and outside an app.
- One page at a time on bigger work, with each decision written down.
