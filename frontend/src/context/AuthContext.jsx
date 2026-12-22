import { createContext, useContext, useEffect, useState } from "react";
import { fetchCurrentUser, loginUser, registerStudent } from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("sg_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem("sg_access_token"));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("sg_access_token")));

  useEffect(() => {
    let active = true;
    async function verifySession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const me = await fetchCurrentUser();
        if (active) {
          setUser(me);
          localStorage.setItem("sg_user", JSON.stringify(me));
        }
      } catch {
        if (active) {
          setUser(null);
          setToken(null);
          localStorage.removeItem("sg_access_token");
          localStorage.removeItem("sg_user");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    verifySession();
    return () => {
      active = false;
    };
  }, [token]);

  const persistSession = (authResponse) => {
    localStorage.setItem("sg_access_token", authResponse.access_token);
    localStorage.setItem("sg_user", JSON.stringify(authResponse.user));
    setToken(authResponse.access_token);
    setUser(authResponse.user);
  };

  const login = async (credentials) => {
    const data = await loginUser(credentials);
    persistSession(data);
    return data.user;
  };

  const register = async (payload) => {
    const data = await registerStudent(payload);
    persistSession(data);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem("sg_access_token");
    localStorage.removeItem("sg_user");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
