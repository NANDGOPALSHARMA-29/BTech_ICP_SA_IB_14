import api from '../api/axios';
import {
  getActiveBackendSessionMeta,
  getMockSessions,
  isOfflineFallbackError,
  saveMockSessions,
  setActiveBackendSessionMeta,
} from './fallbackData';

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

export function isMongoObjectId(value) {
  return typeof value === 'string' && OBJECT_ID_REGEX.test(value);
}

export function getApiErrorMessage(err, fallback = 'Something went wrong.') {
  const apiError = err?.response?.data?.error;
  const nestedMessage =
    typeof apiError === 'string' ? apiError : apiError?.message;
  const rawMessage =
    nestedMessage ||
    err?.response?.data?.message ||
    err?.message ||
    fallback;

  return typeof rawMessage === 'string' && rawMessage.trim()
    ? rawMessage
    : fallback;
}

export function normalizeSessionRecord(sess) {
  if (!sess) return null;
  const startedAt = sess.startedAt || sess.createdAt || null;
  const endedAt = sess.endedAt || null;
  const plannedMinutes =
    Number(sess.plannedDurationMinutes ?? sess.durationMin) || 25;

  let displayMinutes = Number(sess.actualDurationMin);
  if (!Number.isFinite(displayMinutes)) {
    if (startedAt && endedAt) {
      const diffMins = Math.round(
        (new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 60000
      );
      displayMinutes = Math.max(1, diffMins);
    } else {
      displayMinutes = plannedMinutes;
    }
  }

  return {
    ...sess,
    id: sess._id || sess.id,
    durationMin: plannedMinutes,
    actualDurationMin: displayMinutes,
    status: String(sess.status || 'completed').toUpperCase(),
    allowList: Array.isArray(sess.allowList) ? sess.allowList : [],
  };
}

export async function endTrackedSession({
  endFocus,
  fallbackSessionId = null,
  isNaturalComplete = false,
}) {
  const meta = getActiveBackendSessionMeta();
  const targetId = meta?.sessionId || fallbackSessionId;
  const reason = isNaturalComplete ? 'COMPLETED' : 'USER_ENDED';
  const nextBackendStatus = isNaturalComplete ? 'completed' : 'cancelled';

  await endFocus(reason);

  if (targetId) {
    if (isMongoObjectId(targetId)) {
      try {
        await api.patch(`/sessions/${targetId}`, {
          status: nextBackendStatus,
        });
      } catch (apiErr) {
        if (!isOfflineFallbackError(apiErr)) {
          throw new Error(
            getApiErrorMessage(
              apiErr,
              'Focus ended locally, but server sync failed.'
            ),
            { cause: apiErr }
          );
        }
      }
    } else {
      const mockSessions = getMockSessions();
      const updated = mockSessions.map((item) =>
        (item._id || item.id) === targetId
          ? {
              ...item,
              status: nextBackendStatus.toUpperCase(),
              endedAt: new Date().toISOString(),
            }
          : item
      );
      saveMockSessions(updated);
    }
  }

  setActiveBackendSessionMeta(null);
}
