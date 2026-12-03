function formatHourRange(hour24) {
  if (!Number.isInteger(hour24) || hour24 < 0 || hour24 > 23) return null;
  const formatHour = (h) => {
    const normalized = ((h % 24) + 24) % 24;
    const period = normalized >= 12 ? 'PM' : 'AM';
    const hour12 = normalized % 12 === 0 ? 12 : normalized % 12;
    return `${hour12}:00 ${period}`;
  };
  return `${formatHour(hour24)} – ${formatHour(hour24 + 1)}`;
}

function buildWeeklyFocus(dailyMinutesByDate, utcToday) {
  const weeks = [];
  for (let w = 3; w >= 0; w -= 1) {
    let total = 0;
    for (let d = 0; d < 7; d += 1) {
      const date = new Date(utcToday);
      date.setUTCDate(date.getUTCDate() - (w * 7 + d));
      const key = date.toISOString().slice(0, 10);
      total += dailyMinutesByDate.get(key) || 0;
    }
    const label = w === 0 ? 'This week' : w === 1 ? 'Last week' : `${w} wks ago`;
    weeks.push({
      label,
      focusMinutes: Number(total.toFixed(2)),
    });
  }
  return weeks;
}

function getDateKeyInTimezone(date, timezone = 'UTC') {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function calculateInsights(
  summaryRows,
  dailyRows,
  completedDayRows,
  now = new Date(),
  hourlyRows = [],
  timezone = 'UTC',
) {
  const todayKey = getDateKeyInTimezone(now, timezone);
  const [y, m, d] = todayKey.split('-').map(Number);
  const utcToday = new Date(Date.UTC(y, m - 1, d));
  const dailyMinutesByDate = new Map(
    dailyRows.map((row) => [row._id, row.totalMs / 60000]),
  );
  const dailyFocus = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(utcToday);
    date.setUTCDate(date.getUTCDate() - (6 - index));
    const dateKey = date.toISOString().slice(0, 10);
    return {
      date: dateKey,
      focusMinutes: Number((dailyMinutesByDate.get(dateKey) || 0).toFixed(2)),
    };
  });
  const weeklyFocus = buildWeeklyFocus(dailyMinutesByDate, utcToday);

  const completedDays = new Set(completedDayRows.map((row) => row._id));
  const yesterday = new Date(utcToday);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  let cursor = completedDays.has(todayKey) ? utcToday : yesterday;
  let currentStreakDays = 0;
  while (completedDays.has(cursor.toISOString().slice(0, 10))) {
    currentStreakDays += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  const summary = summaryRows[0] || { totalMs: 0, completedSessions: 0, terminalSessions: 0 };
  const weeklyFocusMinutes = dailyFocus.reduce((sum, day) => sum + day.focusMinutes, 0);
  const completionRate = summary.terminalSessions
    ? Number(((summary.completedSessions / summary.terminalSessions) * 100).toFixed(2))
    : 0;

  let bestFocusHours = null;
  if (Array.isArray(hourlyRows) && hourlyRows.length > 0) {
    const topHour = [...hourlyRows]
      .filter((row) => Number.isInteger(row._id) && row.totalMs > 0)
      .sort((a, b) => b.totalMs - a.totalMs)[0];
    if (topHour) {
      bestFocusHours = formatHourRange(topHour._id);
    }
  }

  return {
    totalFocusMinutes: Number((summary.totalMs / 60000).toFixed(2)),
    dailyFocus,
    weeklyFocus,
    weeklyFocusMinutes: Number(weeklyFocusMinutes.toFixed(2)),
    currentStreakDays,
    completionRate,
    completedSessions: summary.completedSessions,
    eligibleSessions: summary.terminalSessions,
    bestFocusHours,
  };
}

module.exports = { calculateInsights, formatHourRange };
