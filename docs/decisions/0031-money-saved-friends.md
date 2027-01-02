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
- `money.save_friend_bill` and `money.record_friend_payment` save everything or nothing. A payment is refused when the balance or the open entries are not what the screen showed, and an edit when the bill is not what the form was opened on. Paying locks the friend, so two phones settle one after the other.
- A receipt with a friend on it is kept whole in `money.scans` and `money.scan_items`, with who had each item. Its two parts are worked out from it: our own shares are one bill in Us, never the whole receipt, and the rest is one friends' bill. `money.save_scan` saves the receipt and both parts or nothing, so a part is only changed on the receipt, and deleting either deletes all of it. A receipt with only the two of us stays a bill in Us with its items.
- Settling between the two of us works as with friends: `money.settle_up` records the payment and the bills it settled (`shared_expenses.settled_by`), or nothing when the balance or the open bills are not what the screen showed. Payments from before settle the bills there were when they left us even.
- Still true from ADR-0024: nothing here counts in the balance between the two of us or in anyone's spending, and no name or amount reaches Our Hub Ask or Gemini.

Consequences: the migration runs before the new app is live, so triggers turn what the old app still writes in those minutes (typed names, `paid_cents`) into friends and payments. They cover adding, paying and deleting; a name corrected or a payer changed there in that time may need a look. They and the old columns can go later (TODO).

Going back to the old app: it expects one of us as the payer of every friends' bill and reads them with everything else, so one bill that a friend paid stops all of Money there, not only Friends. Before going back, hide those bills (they come back with `false`):

```sql
update money.friend_bills set is_deleted = true where paid_by_friend is not null and not is_deleted;
```

The old app shows a receipt's part in Us as a plain bill. Changing it there would no longer change the receipt.
