-- BATCH 10: FIND CAMPUS CALENDAR ROWS WITH A SPELLING-SLIP DUPLICATE (e.g. "Christmas" / "Cristmas")
-- Only reads data. The one extension line below is needed once; it adds a helper, not data.
-- Run in the Supabase SQL editor. Then delete the wrong row from Setup → Campus Annual Calendar (administrator).

create extension if not exists fuzzystrmatch;

select a.id,
       a.title       as title,
       a.from_date,
       a.to_date,
       b.id          as other_id,
       b.title       as other_title
from public.campus_annual_calendar a
join public.campus_annual_calendar b
  on a.id < b.id
 and a.from_date = b.from_date
 and coalesce(a.to_date, '') = coalesce(b.to_date, '')
where levenshtein(lower(a.title), lower(b.title)) between 1 and 2
order by a.from_date;
