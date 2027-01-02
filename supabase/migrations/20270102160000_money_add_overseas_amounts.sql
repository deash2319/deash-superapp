-- Money: a bill of Us can be paid in another currency.
-- Additive: amount_cents stays what the bill comes to in SGD, and every balance is still made of it
-- alone. The app that is live now neither reads nor writes these columns.

alter table money.shared_expenses
  add column original_currency text
    check (original_currency ~ '^[A-Z]{3}$' and original_currency <> 'SGD'),
  add column original_amount bigint check (original_amount > 0),
  add column original_rate numeric(20, 8) check (original_rate > 0),
  add column is_estimate boolean not null default false,
  add constraint shared_expenses_original_together
    check ((original_currency is null) = (original_amount is null)),
  add constraint shared_expenses_rate_needs_original
    check (original_rate is null or original_currency is not null),
  add constraint shared_expenses_estimate_needs_rate
    check (not is_estimate or original_rate is not null);
comment on column money.shared_expenses.original_amount is
  'What was paid, in the smallest unit of original_currency: whole yen, cents of a dollar.';
comment on column money.shared_expenses.original_rate is
  'How much of original_currency one SGD was that day. Null when there was no rate to go by.';
comment on column money.shared_expenses.is_estimate is
  'True while amount_cents comes from the rate; false once someone typed what the card charged.';
