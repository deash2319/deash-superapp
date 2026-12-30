begin;
select plan(8);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'eater@test.local');
insert into core.households (id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Home');
insert into core.household_members (household_id, user_id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

prepare log_food(jsonb) as
  insert into macros.food_entries (household_id, eaten_on, meal, name, calories, parts)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', current_date, 'lunch', 'Test meal', 500, $1);

select lives_ok($$execute log_food(null)$$, 'a meal may have no parts');
select lives_ok($$execute log_food('[]')$$, 'or an empty list of them');
select lives_ok(
  $$execute log_food('[{"name":"Rice","kind":"carbs","servedIn":"plate","grams":250,"calories":330},
    {"name":"Tea","kind":"plain","servedIn":"cup","grams":null,"calories":null}]')$$,
  'parts are kept, measured or not');
select throws_ok(
  $$execute log_food('[{"name":"Rice","kind":"grain","servedIn":"plate"}]')$$,
  '23514', null, 'a kind outside the list is refused');
select throws_ok(
  $$execute log_food('[{"name":"Rice","kind":"carbs"}]')$$,
  '23514', null, 'so is a part with no dish');
select throws_ok($$execute log_food('{"name":"Rice"}')$$, '23514', null, 'and something not a list');
select throws_ok(
  $$insert into macros.food_entries (household_id, eaten_on, meal, name, calories, parts)
    select 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', current_date, 'lunch', 'Too many', 500,
      jsonb_agg(jsonb_build_object('name', 'Rice', 'kind', 'carbs', 'servedIn', 'plate'))
    from generate_series(1, 13)$$,
  '23514', null, 'and more than 12 parts');
select is(
  (select parts -> 0 ->> 'kind' from macros.food_entries where jsonb_array_length(parts) = 2),
  'carbs', 'the parts read back as they were saved');

select * from finish();
rollback;
