const DAY_INDEX_TO_LABEL = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LABEL_TO_INDEX = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export const DISPLAY_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function computeEndTime(startTime, durationMin) {
  const [h = 9, m = 0] = String(startTime || '09:00')
    .split(':')
    .map(Number);
  const mins = Math.max(1, Math.round(Number(durationMin) || 25));
  const total = (h * 60 + m + mins) % 1440;
  const endH = Math.floor(total / 60);
  const endM = total % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

export function computeDurationMinutes(startTime, endTime) {
  if (!startTime || !endTime || !startTime.includes(':') || !endTime.includes(':')) {
    return 25;
  }
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if (![sh, sm, eh, em].every(Number.isFinite)) return 25;
  const diff = (eh * 60 + em - (sh * 60 + sm) + 1440) % 1440;
  return diff > 0 ? diff : 25;
}

export function getBrowserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function toBackendSchedulePayload({ title, days, startTime, durationMin, enabled }) {
  const weekdays = Array.from(
    new Set(
      (Array.isArray(days) ? days : [])
        .map((day) => DAY_LABEL_TO_INDEX[day])
        .filter((idx) => Number.isInteger(idx) && idx >= 0 && idx <= 6)
    )
  );

  return {
    name: String(title || '').trim() || 'Focus Block',
    startTime,
    endTime: computeEndTime(startTime, durationMin),
    weekdays,
    timezone: getBrowserTimezone(),
    enabled: Boolean(enabled),
  };
}

export function normalizeScheduleRecord(item) {
  if (!item) return null;
  const weekdays = Array.isArray(item.weekdays)
    ? item.weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    : Array.isArray(item.days)
      ? item.days
          .map((label) => DAY_LABEL_TO_INDEX[label])
          .filter((idx) => Number.isInteger(idx))
      : [];

  const daySet = new Set(
    weekdays.map((idx) => DAY_INDEX_TO_LABEL[idx]).filter(Boolean)
  );
  const days = Array.isArray(item.days)
    ? DISPLAY_DAYS.filter((d) => item.days.includes(d))
    : DISPLAY_DAYS.filter((d) => daySet.has(d));

  const startTime = item.startTime || '09:00';
  const durationMin = Number.isFinite(Number(item.durationMin))
    ? Number(item.durationMin)
    : computeDurationMinutes(startTime, item.endTime);

  return {
    ...item,
    id: item._id || item.id,
    title: item.name || item.title || 'Recurring Focus',
    days,
    weekdays,
    startTime,
    endTime: item.endTime || computeEndTime(startTime, durationMin),
    durationMin,
    enabled: item.enabled !== undefined ? Boolean(item.enabled) : true,
  };
}

export function getNextScheduleOccurrence(schedules, nowMs = Date.now()) {
  if (!Array.isArray(schedules) || schedules.length === 0) return null;
  const now = new Date(nowMs);
  let best = null;

  for (const raw of schedules) {
    const sched = normalizeScheduleRecord(raw);
    if (!sched || !sched.enabled || !sched.weekdays.length) continue;
    const [h, m] = sched.startTime.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) continue;

    for (let offset = 0; offset < 7; offset += 1) {
      const candidate = new Date(now);
      candidate.setDate(now.getDate() + offset);
      candidate.setHours(h, m, 0, 0);

      if (!sched.weekdays.includes(candidate.getDay())) continue;
      if (candidate.getTime() < nowMs - 60 * 1000) continue;

      if (!best || candidate.getTime() < best.scheduledTimeMs) {
        best = {
          label: sched.title,
          durationMin: sched.durationMin,
          scheduledFor: candidate.toISOString(),
          scheduledTimeMs: candidate.getTime(),
        };
      }
      break;
    }
  }

  return best;
}
