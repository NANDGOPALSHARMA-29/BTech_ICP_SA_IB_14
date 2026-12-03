import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import api from "../api/axios";

const AuthContext = createContext(null);

function extractAuthPayload(data) {
  const payload = data?.data ?? data ?? {};
  return {
    token:
      payload.token ??
      payload.accessToken ??
      data?.token ??
      data?.accessToken ??
      null,
    user: payload.user ?? (payload.email ? payload : null),
  };
}

function getStoredUser() {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem("token")),
  );

  const persistSession = useCallback((nextToken, nextUser) => {
    if (nextToken) {
      localStorage.setItem("token", nextToken);
      setToken(nextToken);
    }
    if (nextUser) {
      localStorage.setItem("user", JSON.stringify(nextUser));
      setUser(nextUser);
    }
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function verifyStoredSession() {
      const storedToken = localStorage.getItem("token");
      if (!storedToken) {
        if (isMounted) setLoading(false);
        return;
      }

      try {
        const res = await api.get("/auth/me");
        const resolvedUser =
          res.data?.data?.user ?? res.data?.user ?? res.data?.data ?? res.data;

        if (isMounted && resolvedUser) {
          localStorage.setItem("user", JSON.stringify(resolvedUser));
          setUser(resolvedUser);
        }
      } catch (err) {
        const status = err?.response?.status;
        if (isMounted && (status === 401 || status === 403)) {
          clearSession();
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    verifyStoredSession();

    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener("auth:unauthorized", handleUnauthorized);

    return () => {
      isMounted = false;
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
    };
  }, [clearSession]);

  const login = useCallback(
    async ({ email, password }) => {
      const res = await api.post("/auth/login", { email, password });
      const { token: nextToken, user: nextUser } = extractAuthPayload(res.data);

      if (!nextToken) {
        throw new Error("Authentication token was not returned by the server.");
      }

      persistSession(nextToken, nextUser);
      return { token: nextToken, user: nextUser };
    },
    [persistSession],
  );

  const signup = useCallback(
    async ({ name, email, password }) => {
      const res = await api.post("/auth/register", { name, email, password });
      const { token: nextToken, user: nextUser } = extractAuthPayload(res.data);

      if (nextToken) {
        persistSession(nextToken, nextUser);
      }

      return { token: nextToken, user: nextUser };
    },
    [persistSession],
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Always clear the local session, even if the server cannot be reached.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}

export default AuthContext;
