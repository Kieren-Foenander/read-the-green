-- One row per browser per day. `player` is the SHA-256 of an anonymous cookie, never the cookie itself.
create table daily_scores (
  player text not null,
  day integer not null,
  first integer not null check (first between 0 and 100),
  second integer not null check (second between 0 and 100),
  third integer not null check (third between 0 and 100),
  total integer not null generated always as (first + second + third) stored,
  primary key (player, day)
) strict, without rowid;

create index daily_scores_day_total on daily_scores (day, total);
