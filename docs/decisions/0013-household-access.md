# ADR-0013: Who sees whose data, in each app and in Hub Ask
Date: 2026-12-14 · Status: proposed

Context: with six apps in, Deon set who sees what (14 Dec). Each of us should open an app on our own data and be able to look at the other person's, apart from private money. The Hub assistant (Ask) should read the same things the person asking can see. Until now each app decided this on its own: Aligner only showed the other wearer's treatment to someone with none of their own, and Ask read only the asker's own aligner treatment.

Options:
- A) Each app invents its own way to show the other person's data.
- B) One pattern: every app opens on your own data, with one shared person switch to the other person's, view only, and a per-app table of what each person and Ask may read.
- C) Merge both people's data into one view everywhere.

Decision: B.

What each app shows (Deon's words, 14 Dec):

| App | In the app | Hub Ask reads |
| --- | --- | --- |
| Aligner | your own treatment first; switch to the other wearer's, view only | both treatments, each labelled with whose it is |
| Calendar | every event from both of you, as now (badges show whose) | every event |
| Fitness | your own first; switch to the other person's workouts as a view-only timeline | both people's, labelled |
| Macros | your own first; switch to the other person's food log as a view-only timeline | both people's, labelled |
| Money | Mine is private to each person (ADR-0008); Us, the shared tracker of who owes whom, is shared; Split stays | the asker's Mine, Us and Split only, never the other person's Mine |
| Wedding | everything shared, no split | everything |

How the pattern works:
- `PersonSwitch` (`src/lib/ui/person-switch.tsx`) shows "You" and the other person's name; it hides when there is nobody else to show. Each app holds "whose data am I viewing" in its own store, opens on your own data, and only remembers a different choice while you have none of your own.
- Viewing someone else's data is view only: changes are hidden in the screens, refused by the app's store and refused by the database (each row's owner alone can write it, as `aligner_wearer_only_writes` does). Reads that change nothing, such as Aligner's AI photo comparison, still work.
- Data is read as the signed-in person, so RLS decides: household-shared rows are readable by both of us, private rows (ADR-0008) only by their owner. An app that keeps data private, like Money's Mine, simply shows no switch for it.
- Ask reads through each app's `server/<slug>.assistant.ts` the same way, as the person asking; a read that returns more than one person's data labels each part with the person's name and whether it is the asker's.

Consequences: Aligner is the first app on the pattern (this PR). Fitness and Macros need the switch and a view-only timeline; their tables already let the household read both people's rows (`person_id`). Calendar and Wedding need no app change, only Ask reads. Money keeps its current privacy rules. To undo: remove the switch from an app; nothing in the database depends on it.

Update (21 Dec): Hub Ask now has reads for every app on this table, each in `server/<slug>.assistant.ts`: Aligner, Fitness and Macros return both people's data labelled `asker` and `otherPerson`; Calendar every event with a legend of whose badge is whose; Wedding everything; Money only the asker's Mine plus Us (shared bills, who owes whom, settle-ups, pots), with a test that feeds it the other person's Mine to prove it never appears. Fitness and Macros still have no person switch in the app itself. Status stays proposed until Deon accepts it.

Update (27 Dec): Money's Cards tab is seen by both of you and changed only by each card's holder; either of you ticks a check off (ADR-0023). Hub Ask does not read cards yet.

Amendment (proposed, 2 Jan 2027): in Nook both of us read both libraries, and only the owner writes. A rating or note marked private stays with its owner, in the app and in Ask (ADR-0032).
