-- What a meal was made of (Deon, 30 Dec): each part with a kind of food from a fixed list and what
-- it was served in, so a meal can be drawn the same way every time. The estimate always worked
-- these out; until now they were dropped on save. Additive: null for every older meal.

-- Whether a value is a list of at most 12 parts, each with a name, a known kind and a known dish.
create function macros.is_food_parts(parts jsonb) returns boolean
language sql immutable parallel safe
set search_path = ''
as $$
  select case
    when jsonb_typeof(parts) <> 'array' then false
    when jsonb_array_length(parts) > 12 then false
    else not exists (
      select 1 from jsonb_array_elements(parts) as part
      where jsonb_typeof(part) <> 'object'
        or coalesce(char_length(part ->> 'name') between 1 and 120, false) is false
        or coalesce(part ->> 'kind' in
          ('carbs', 'protein', 'vegetables', 'fruit', 'dairy', 'sweets', 'plain'), false) is false
        or coalesce(part ->> 'servedIn' in ('plate', 'bowl', 'cup'), false) is false
    )
  end
$$;

alter table macros.food_entries
  add column parts jsonb
    constraint food_entries_parts_check check (parts is null or macros.is_food_parts(parts));

comment on column macros.food_entries.parts is
  'Parts of the whole portion: [{name, kind, servedIn, grams, calories}]. Null when nobody said.';
