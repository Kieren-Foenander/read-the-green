-- Every daily round one browser has finished, oldest first.
select day, first, second, third, total
from daily_scores
where player = :player
order by day
