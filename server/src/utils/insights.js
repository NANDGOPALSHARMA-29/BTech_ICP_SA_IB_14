function calculateInsights(summaryRows, dailyRows, completedDayRows, now = new Date()) {
  const utcToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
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
  const completedDays = new Set(completedDayRows.map((row) => row._id));
  const todayKey = utcToday.toISOString().slice(0, 10);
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

  return {
    totalFocusMinutes: Number((summary.totalMs / 60000).toFixed(2)),
    dailyFocus,
    weeklyFocusMinutes: Number(weeklyFocusMinutes.toFixed(2)),
    currentStreakDays,
    completionRate,
    completedSessions: summary.completedSessions,
    eligibleSessions: summary.terminalSessions,
  };
}

module.exports = { calculateInsights };
