import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BarChart3,
  Clock,
  Flame,
  Sparkles,
  Sun,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { getMockInsights, isOfflineFallbackError } from '../utils/fallbackData';
import { getApiErrorMessage } from '../utils/sessionHelpers';

function formatHoursMinutes(totalMinutes) {
  const mins = Math.max(0, Math.round(totalMinutes || 0));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0]?.payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md">
      <p className="font-bold text-ink">{label}</p>
      <p className="mt-1 font-semibold text-primary">
        {item?.minutes ?? 0} focus min
      </p>
      {typeof item?.completed === 'number' && (
        <p className="mt-0.5 text-muted">
          {item.completed} {item.completed === 1 ? 'session' : 'sessions'}{' '}
          completed
        </p>
      )}
    </div>
  );
}

function formatDayLabel(dateStr) {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function normalizeInsightsPayload(payload) {
  if (!payload || typeof payload !== 'object') return null;

  const daily = Array.isArray(payload.daily)
    ? payload.daily
    : Array.isArray(payload.dailyFocus)
      ? payload.dailyFocus.map((item) => ({
          label: formatDayLabel(item.date),
          minutes: Math.round(Number(item.focusMinutes) || 0),
        }))
      : [];

  const weekly = Array.isArray(payload.weekly)
    ? payload.weekly
    : Array.isArray(payload.weeklyFocus)
      ? payload.weeklyFocus.map((item) => ({
          label: item.label,
          minutes: Math.round(Number(item.focusMinutes) || 0),
        }))
      : typeof payload.weeklyFocusMinutes === 'number'
        ? [
            {
              label: 'Last 7 days',
              minutes: Math.round(payload.weeklyFocusMinutes),
              completed: payload.completedSessions,
            },
          ]
        : [];

  return {
    ...payload,
    daily,
    weekly,
  };
}

export default function Insights() {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);

  const [timeframe, setTimeframe] = useState('daily'); // 'daily' | 'weekly'
  const [chartType, setChartType] = useState('bar'); // 'bar' | 'area'

  useEffect(() => {
    let active = true;

    async function fetchInsights() {
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        const res = await api.get('/insights', { params: { tz } });
        const payload = res.data?.data ?? res.data ?? {};
        if (!active) return;
        setInsights(normalizeInsightsPayload(payload));
        setUsingFallback(false);
      } catch (err) {
        if (!active) return;
        if (!isOfflineFallbackError(err)) {
          toast.error(
            getApiErrorMessage(err, 'Could not load focus insights.')
          );
        }
        setInsights(normalizeInsightsPayload(getMockInsights()));
        setUsingFallback(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchInsights();
    return () => {
      active = false;
    };
  }, []);

  const chartData =
    timeframe === 'weekly'
      ? insights?.weekly || []
      : insights?.daily || [];

  const hasChartActivity = chartData.some((d) => Number(d.minutes) > 0);

  const kpiCards = [
    {
      label: 'Total Focus Time',
      value: formatHoursMinutes(insights?.totalFocusMinutes),
      hint: 'Steady progress adds up every day',
      icon: Clock,
      iconStyle: 'bg-primary/10 text-primary',
    },
    {
      label: 'Current Streak',
      value: `${insights?.currentStreakDays ?? 0} ${
        insights?.currentStreakDays === 1 ? 'day' : 'days'
      }`,
      hint: 'Keep your calm momentum going',
      icon: Flame,
      iconStyle: 'bg-teal/10 text-teal',
    },
    {
      label: 'Completion Rate',
      value: `${insights?.completionRate ?? 0}%`,
      hint: 'Sessions finished without quitting early',
      icon: Award,
      iconStyle: 'bg-primary/10 text-primary',
    },
    {
      label: 'Best Focus Hours',
      value: insights?.bestFocusHours || 'No sessions yet',
      hint: 'Your peak distraction-free window',
      icon: Sun,
      iconStyle: 'bg-teal/10 text-teal',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Focus Insights
          </h1>
          <p className="mt-1 text-sm text-muted">
            Gentle, encouraging trends from your completed deep-work sessions.
          </p>
        </div>

        {usingFallback && (
          <span className="inline-flex w-fit items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-muted">
            Preview data · API offline
          </span>
        )}
      </div>

      {/* Encouraging KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading
          ? [1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="h-32 animate-pulse rounded-2xl bg-slate-200/70"
              />
            ))
          : kpiCards.map(({ label, value, hint, icon: Icon, iconStyle }) => (
              <section
                key={label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    {label}
                  </p>
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconStyle}`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                </div>
                <p className="mt-3 text-2xl font-bold tracking-tight text-ink">
                  {value}
                </p>
                <p className="mt-1 text-xs text-muted">{hint}</p>
              </section>
            ))}
      </div>

      {/* Recharts Focus Minutes Chart */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink">
              {timeframe === 'weekly'
                ? 'Weekly Focus Minutes'
                : 'Daily Focus Minutes'}
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Hover or tap bars/points to inspect minutes and completed
              sessions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Daily / Weekly Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-surface p-1">
              <button
                type="button"
                onClick={() => setTimeframe('daily')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  timeframe === 'daily'
                    ? 'bg-primary text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Daily
              </button>
              <button
                type="button"
                onClick={() => setTimeframe('weekly')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  timeframe === 'weekly'
                    ? 'bg-primary text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Weekly
              </button>
            </div>

            {/* Bar / Area Chart Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-surface p-1">
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  chartType === 'bar'
                    ? 'bg-teal text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Bar
              </button>
              <button
                type="button"
                onClick={() => setChartType('area')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  chartType === 'area'
                    ? 'bg-teal text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Area
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 min-w-0 w-full">
          {loading ? (
            <div className="h-72 w-full animate-pulse rounded-2xl bg-slate-100" />
          ) : !hasChartActivity ? (
            <div className="flex h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-surface px-4 text-center">
              <BarChart3 className="h-8 w-8 text-muted" />
              <p className="mt-2.5 text-sm font-semibold text-ink">
                No focus activity recorded yet
              </p>
              <p className="mt-1 text-xs text-muted">
                Complete your first focus session to see your calm progress
                chart.
              </p>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'bar' ? (
                  <BarChart
                    data={chartData}
                    margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#64748B', fontSize: 12 }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#64748B', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      unit="m"
                    />
                    <Tooltip
                      content={<CustomTooltip />}
                      cursor={{ fill: 'rgba(79, 70, 229, 0.06)' }}
                    />
                    <Bar
                      dataKey="minutes"
                      fill="#4F46E5"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={44}
                    />
                  </BarChart>
                ) : (
                  <AreaChart
                    data={chartData}
                    margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="focusAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0D9488" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#0D9488" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#64748B', fontSize: 12 }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#64748B', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      unit="m"
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="minutes"
                      stroke="#0D9488"
                      strokeWidth={2.5}
                      fill="url(#focusAreaGrad)"
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Calm Reflection Footer */}
      <div className="flex items-center gap-3 rounded-2xl border border-teal/25 bg-teal/5 px-5 py-4 text-sm text-ink">
        <Sparkles className="h-5 w-5 shrink-0 text-teal" />
        <p>
          <span className="font-semibold">Consistent small blocks win.</span>{' '}
          Even two 25-minute sessions a day build over 4 hours of uninterrupted
          deep work each week.
        </p>
      </div>
    </div>
  );
}
