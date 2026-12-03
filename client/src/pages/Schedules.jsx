import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Clock,
  Info,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import {
  getMockSchedules,
  isOfflineFallbackError,
  saveMockSchedules,
} from '../utils/fallbackData';
import {
  DISPLAY_DAYS,
  normalizeScheduleRecord,
  toBackendSchedulePayload,
} from '../utils/scheduleHelpers';
import { getApiErrorMessage } from '../utils/sessionHelpers';

const DAYS_OF_WEEK = DISPLAY_DAYS;
const DURATION_OPTIONS = [25, 45, 50, 60, 90];

function formatTime12h(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return hhmm || '09:00';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export default function Schedules() {
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);

  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [formValues, setFormValues] = useState({
    title: '',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    startTime: '09:00',
    durationMin: 50,
  });
  const [formErrors, setFormErrors] = useState({});
  const [savingForm, setSavingForm] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchSchedules() {
      try {
        const res = await api.get('/schedules');
        const list =
          res.data?.data?.schedules ??
          res.data?.schedules ??
          res.data?.data ??
          res.data ??
          [];
        if (!active) return;
        setSchedules(
          Array.isArray(list)
            ? list.map(normalizeScheduleRecord).filter(Boolean)
            : []
        );
        setUsingFallback(false);
      } catch (err) {
        if (!active) return;
        if (!isOfflineFallbackError(err)) {
          toast.error(getApiErrorMessage(err, 'Could not load schedules.'));
        }
        setSchedules(
          getMockSchedules().map(normalizeScheduleRecord).filter(Boolean)
        );
        setUsingFallback(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchSchedules();
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditingSchedule(null);
    setFormValues({
      title: '',
      days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      startTime: '09:00',
      durationMin: 50,
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (schedule) => {
    setEditingSchedule(schedule);
    setFormValues({
      title: schedule.title || '',
      days: Array.isArray(schedule.days) ? schedule.days : ['Mon'],
      startTime: schedule.startTime || '09:00',
      durationMin: Number(schedule.durationMin) || 25,
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const toggleDay = (day) => {
    setFormValues((prev) => {
      const exists = prev.days.includes(day);
      const nextDays = exists
        ? prev.days.filter((d) => d !== day)
        : DAYS_OF_WEEK.filter((d) => d === day || prev.days.includes(d));
      return { ...prev, days: nextDays };
    });
    setFormErrors((prev) => ({ ...prev, days: undefined }));
  };

  const validateForm = () => {
    const errors = {};
    if (!formValues.days.length) {
      errors.days = 'Select at least one day of the week.';
    }
    if (!formValues.startTime) {
      errors.startTime = 'Start time is required.';
    }
    const mins = Number(formValues.durationMin);
    if (!Number.isFinite(mins) || mins < 5 || mins > 240) {
      errors.durationMin = 'Duration must be between 5 and 240 minutes.';
    }
    return errors;
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    const errors = validateForm();
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const uiRecord = {
      title: formValues.title.trim() || 'Focus Block',
      days: formValues.days,
      startTime: formValues.startTime,
      durationMin: Math.round(Number(formValues.durationMin)),
      enabled: editingSchedule ? editingSchedule.enabled : true,
    };
    const backendPayload = toBackendSchedulePayload(uiRecord);

    setSavingForm(true);
    try {
      if (editingSchedule) {
        const id = editingSchedule._id || editingSchedule.id;
        let updatedSchedule = normalizeScheduleRecord({
          ...editingSchedule,
          ...uiRecord,
          ...backendPayload,
        });

        try {
          const res = await api.patch(`/schedules/${id}`, backendPayload);
          const raw =
            res.data?.data?.schedule ??
            res.data?.schedule ??
            res.data?.data ??
            null;
          if (raw) updatedSchedule = normalizeScheduleRecord(raw);
        } catch (apiErr) {
          if (!isOfflineFallbackError(apiErr)) throw apiErr;
          const next = schedules.map((item) =>
            (item._id || item.id) === id ? updatedSchedule : item
          );
          saveMockSchedules(next);
          setUsingFallback(true);
        }

        setSchedules((prev) =>
          prev.map((item) =>
            (item._id || item.id) === id ? updatedSchedule : item
          )
        );
        toast.success('Schedule updated.');
      } else {
        let createdSchedule = normalizeScheduleRecord({
          _id: `mock-sched-${Date.now()}`,
          ...uiRecord,
          ...backendPayload,
        });

        try {
          const res = await api.post('/schedules', backendPayload);
          const raw =
            res.data?.data?.schedule ??
            res.data?.schedule ??
            res.data?.data ??
            null;
          if (raw) createdSchedule = normalizeScheduleRecord(raw);
        } catch (apiErr) {
          if (!isOfflineFallbackError(apiErr)) throw apiErr;
          saveMockSchedules([createdSchedule, ...schedules]);
          setUsingFallback(true);
        }

        setSchedules((prev) => [createdSchedule, ...prev]);
        toast.success('Recurring schedule created.');
      }

      setModalOpen(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not save schedule.'));
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleEnabled = async (schedule) => {
    const id = schedule._id || schedule.id;
    const nextEnabled = !schedule.enabled;
    setTogglingId(id);

    const optimistic = schedules.map((item) =>
      (item._id || item.id) === id ? { ...item, enabled: nextEnabled } : item
    );
    setSchedules(optimistic);

    try {
      try {
        await api.patch(`/schedules/${id}`, { enabled: nextEnabled });
      } catch (apiErr) {
        if (!isOfflineFallbackError(apiErr)) throw apiErr;
        saveMockSchedules(optimistic);
        setUsingFallback(true);
      }
      toast.success(
        nextEnabled ? 'Schedule enabled.' : 'Schedule paused.'
      );
    } catch (err) {
      setSchedules(schedules);
      toast.error(
        getApiErrorMessage(err, 'Failed to update schedule state.')
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteSchedule = async (schedule) => {
    const id = schedule._id || schedule.id;
    setDeletingId(id);

    try {
      try {
        await api.delete(`/schedules/${id}`);
      } catch (apiErr) {
        if (!isOfflineFallbackError(apiErr)) throw apiErr;
        const remaining = schedules.filter(
          (item) => (item._id || item.id) !== id
        );
        saveMockSchedules(remaining);
        setUsingFallback(true);
      }

      setSchedules((prev) =>
        prev.filter((item) => (item._id || item.id) !== id)
      );
      toast.success(`Deleted "${schedule.title || 'Schedule'}".`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not delete schedule.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Recurring Focus Schedules
          </h1>
          <p className="mt-1 text-sm text-muted">
            Automate calm deep-work blocks across your weekly routine.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {usingFallback && (
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-muted">
              Preview data · API offline
            </span>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" />
            <span>New Schedule</span>
          </button>
        </div>
      </div>

      {/* Required Local Agent Note */}
      <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs sm:text-sm text-ink">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="font-medium">
          Schedules auto-start only when your local agent is running.
        </p>
      </div>

      {/* Schedules List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-28 w-full animate-pulse rounded-2xl bg-slate-200/70"
            />
          ))}
        </div>
      ) : schedules.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-12 text-center">
          <CalendarClock className="mx-auto h-9 w-9 text-muted" />
          <h2 className="mt-3 text-base font-bold text-ink">
            No recurring schedules yet
          </h2>
          <p className="mt-1 text-sm text-muted">
            Create a recurring focus window for mornings, study blocks, or
            deep-coding afternoons.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" />
            <span>Create Schedule</span>
          </button>
        </section>
      ) : (
        <div className="space-y-3">
          {schedules.map((schedule) => {
            const id = schedule._id || schedule.id;
            const days = Array.isArray(schedule.days) ? schedule.days : [];
            const isToggling = togglingId === id;
            const isDeleting = deletingId === id;

            return (
              <article
                key={id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-colors"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-bold text-ink">
                        {schedule.title || 'Recurring Focus'}
                      </h2>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          schedule.enabled
                            ? 'bg-teal/10 text-teal'
                            : 'bg-slate-100 text-muted'
                        }`}
                      >
                        {schedule.enabled ? 'Active' : 'Paused'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted">
                      <span className="inline-flex items-center gap-1.5 text-ink">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        {formatTime12h(schedule.startTime)}
                      </span>
                      <span>·</span>
                      <span>{schedule.durationMin} minutes</span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {DAYS_OF_WEEK.map((day) => {
                        const active = days.includes(day);
                        return (
                          <span
                            key={day}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                              active
                                ? 'bg-primary/10 text-primary border border-primary/20'
                                : 'bg-surface text-muted/60 border border-slate-100'
                            }`}
                          >
                            {day}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(schedule.enabled)}
                      aria-label={`Toggle ${schedule.title || 'schedule'}`}
                      disabled={isToggling}
                      onClick={() => handleToggleEnabled(schedule)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60 ${
                        schedule.enabled ? 'bg-teal' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                          schedule.enabled ? 'translate-x-5.5' : 'translate-x-1'
                        }`}
                      />
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(schedule)}
                        aria-label={`Edit ${schedule.title || 'schedule'}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSchedule(schedule)}
                        disabled={isDeleting}
                        aria-label={`Delete ${schedule.title || 'schedule'}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-danger/30 hover:bg-danger/5 hover:text-danger disabled:opacity-50"
                      >
                        {isDeleting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span className="sr-only sm:not-sr-only">Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="schedule-modal-title"
        >
          <div
            className="fixed inset-0 bg-ink/50 backdrop-blur-xs"
            onClick={savingForm ? undefined : () => setModalOpen(false)}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2
                id="schedule-modal-title"
                className="text-lg font-bold text-ink"
              >
                {editingSchedule ? 'Edit Schedule' : 'Create Recurring Schedule'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={savingForm}
                className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveSchedule}
              noValidate
              className="mt-5 space-y-4"
            >
              <div>
                <label
                  htmlFor="sched-title"
                  className="block text-sm font-semibold text-ink"
                >
                  Label
                </label>
                <input
                  id="sched-title"
                  type="text"
                  value={formValues.title}
                  onChange={(e) =>
                    setFormValues((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g., Morning Deep Work"
                  className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <span className="block text-sm font-semibold text-ink">
                  Days of the Week
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {DAYS_OF_WEEK.map((day) => {
                    const selected = formValues.days.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          selected
                            ? 'border-primary bg-primary text-white'
                            : 'border-slate-200 bg-surface text-ink hover:border-primary/40'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
                {formErrors.days && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{formErrors.days}</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sched-time"
                    className="block text-sm font-semibold text-ink"
                  >
                    Start Time
                  </label>
                  <input
                    id="sched-time"
                    type="time"
                    value={formValues.startTime}
                    onChange={(e) => {
                      setFormValues((prev) => ({
                        ...prev,
                        startTime: e.target.value,
                      }));
                      setFormErrors((prev) => ({
                        ...prev,
                        startTime: undefined,
                      }));
                    }}
                    className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  {formErrors.startTime && (
                    <p className="mt-1 text-xs font-medium text-danger">
                      {formErrors.startTime}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="sched-duration"
                    className="block text-sm font-semibold text-ink"
                  >
                    Duration (min)
                  </label>
                  <input
                    id="sched-duration"
                    type="number"
                    min={5}
                    max={240}
                    value={formValues.durationMin}
                    onChange={(e) => {
                      setFormValues((prev) => ({
                        ...prev,
                        durationMin: e.target.value,
                      }));
                      setFormErrors((prev) => ({
                        ...prev,
                        durationMin: undefined,
                      }));
                    }}
                    className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  {formErrors.durationMin && (
                    <p className="mt-1 text-xs font-medium text-danger">
                      {formErrors.durationMin}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {DURATION_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      setFormValues((prev) => ({ ...prev, durationMin: mins }))
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      Number(formValues.durationMin) === mins
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-slate-200 bg-surface text-muted hover:text-ink'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={savingForm}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-ink hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  {savingForm ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>
                      {editingSchedule ? 'Save Changes' : 'Save Schedule'}
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
