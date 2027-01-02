# ADR-0031: Friends are saved people, can be the payer, and pay back one payment at a time
Date: 2027-01-02 · Status: proposed · Supersedes in part: ADR-0024

Context: ADR-0024 kept friends as names typed on each bill, with a running total of what each had paid. Deon wants one entry per bill that nets off, friends who can be the payer, groups, and a reminder to copy (design of 2 Jan).

Options:
- A) Keep typed names and match them by spelling. Two people of one name, or one renamed, would mix up debts.
- B) Save each friend once and point every bill at them; keep payments as rows.
- C) Invite friends as users. They do not use the app, and RLS is built around one household.

Decision: B.
- `money.friends`, `friend_groups` and `friend_group_members` are household rows. Two friends may share a name, after a warning. Removing one hides them; their bills keep them.
- A bill's payer is one of us or a friend. When a friend paid, only our own shares are kept: what other friends owe that friend is between them.
- `money.friend_shares` says which friend, which of us, which way and how much. `money.friend_payments` has one row per payment, either way. What is left is always shares minus payments, worked out and never stored.
- A payment of the whole balance settles every entry that was on the screen (`settled_by`); any other settles none. The difference between the balance and the open entries shows as Adjustments, so a list always adds up. A settled bill that is changed stays settled.
- `money.record_friend_payment` checks the balance and the entries the screen showed, then saves all of it or nothing. It locks the friend, so two phones settle one after the other.
- Still true from ADR-0024: nothing here counts in the balance between the two of us or in anyone's spending, and no name or amount reaches Our Hub Ask or Gemini.

Consequences: the migration runs before the new app is live, so triggers turn what the old app still writes (typed names, `paid_cents`) into friends and payments; they and the old columns can go later (TODO). Once a friend has paid a bill, the old app cannot read Friends, so going back to it means fixing that row first.
