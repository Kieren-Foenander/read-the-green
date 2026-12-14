-- How many browsers finished a day on each total: at most 301 rows a day, however many people play.
-- Ranking a round reads this instead of everyone's scores.
create table daily_totals (
  day integer not null,
  total integer not null check (total between 0 and 300),
  players integer not null check (players >= 0),
  primary key (day, total)
) strict, without rowid;

insert into daily_totals (day, total, players)
select day, total, count(*) from daily_scores group by day, total;

-- Triggers run inside the statement that fires them, so the counts cannot drift from the scores.
-- A duplicate that "on conflict do nothing" skips inserts no row and fires nothing.
CREATE TRIGGER daily_scores_counted AFTER INSERT ON daily_scores
BEGIN
  INSERT INTO daily_totals (day, total, players) VALUES (new.day, new.total, 1)
  ON CONFLICT (day, total) DO UPDATE SET players = players + 1;
END;

-- Lets a bad score be removed by hand. Scores are never updated in place.
CREATE TRIGGER daily_scores_uncounted AFTER DELETE ON daily_scores
BEGIN
  UPDATE daily_totals SET players = players - 1 WHERE day = old.day AND total = old.total;
END;

-- Only the old ranking query used this.
drop index daily_scores_day_total;
