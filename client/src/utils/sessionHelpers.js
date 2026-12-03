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

export function extractSessionDeviceId(sess) {
  if (!sess?.deviceId) return null;
  return typeof sess.deviceId === 'string'
    ? sess.deviceId
    : sess.deviceId._id || sess.deviceId.id || null;
}

function getStaleTerminalStatus(sess) {
  const startedAtMs = sess?.startedAt ? new Date(sess.startedAt).getTime() : NaN;
  const plannedMin = Number(sess?.plannedDurationMinutes ?? sess?.durationMin) || 0;
  if (Number.isFinite(startedAtMs) && plannedMin > 0) {
    if (Date.now() >= startedAtMs + plannedMin * 60000) {
      return 'completed';
    }
  }
  return 'cancelled';
}

export async function reconcileStaleDeviceSessions(deviceId, activeSessions = null) {
  if (!isMongoObjectId(deviceId)) return [];

  let candidates = Array.isArray(activeSessions) ? activeSessions : null;
  if (!candidates) {
    try {
      const res = await api.get('/sessions', { params: { status: 'active', limit: 20 } });
      candidates = res.data?.data?.sessions ?? res.data?.sessions ?? [];
    } catch {
      return [];
    }
  }

  const staleForDevice = candidates.filter(
    (sess) =>
      String(sess.status || '').toLowerCase() === 'active' &&
      extractSessionDeviceId(sess) === deviceId &&
      isMongoObjectId(sess._id || sess.id)
  );

  const patchedIds = [];
  for (const sess of staleForDevice) {
    const id = sess._id || sess.id;
    try {
      await api.patch(`/sessions/${id}`, {
        status: getStaleTerminalStatus(sess),
      });
      patchedIds.push(id);
    } catch {
      // Ignore already-ended or transient failures
    }
  }
  return patchedIds;
}

export async function syncEndedSessionFromAgent(detail) {
  const meta = getActiveBackendSessionMeta();
  const targetId = detail?.sessionId || meta?.sessionId || null;
  const completedReasons = new Set(['COMPLETED', 'EXPIRED_WHILE_ASLEEP']);
  const nextStatus = completedReasons.has(detail?.reason)
    ? 'completed'
    : 'cancelled';

  if (targetId && isMongoObjectId(targetId)) {
    try {
      await api.patch(`/sessions/${targetId}`, { status: nextStatus });
    } catch (apiErr) {
      const code = apiErr?.response?.data?.error?.code;
      if (code !== 'SESSION_ALREADY_ENDED' && !isOfflineFallbackError(apiErr)) {
        throw new Error(
          getApiErrorMessage(apiErr, 'Could not sync ended session to server.'),
          { cause: apiErr }
        );
      }
    }
  } else if (targetId) {
    const mockSessions = getMockSessions();
    const updated = mockSessions.map((item) =>
      (item._id || item.id) === targetId
        ? {
            ...item,
            status: nextStatus.toUpperCase(),
            endedAt: new Date().toISOString(),
          }
        : item
    );
    saveMockSessions(updated);
  }

  setActiveBackendSessionMeta(null);
  window.dispatchEvent(new CustomEvent('sessions:updated'));
  return { sessionId: targetId, status: nextStatus };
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
        const code = apiErr?.response?.data?.error?.code;
        if (code !== 'SESSION_ALREADY_ENDED' && !isOfflineFallbackError(apiErr)) {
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
  window.dispatchEvent(new CustomEvent('sessions:updated'));
}
