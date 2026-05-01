import React, { createContext, useContext, useEffect, useState } from "react";
import { parseApiError } from "@/lib/parseError";

const AuthContext = createContext(null);
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

const isTokenExpired = (token) => {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.exp ? Date.now() / 1000 > payload.exp : false;
  } catch { return false; }
};

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthReady, setIsAuthReady]         = useState(false);
  const [userRole, setUserRole]               = useState(null);
  const [username, setUsername]               = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const token = localStorage.getItem("access_token");
    const role  = localStorage.getItem("est-role");
    const uname = localStorage.getItem("est-username");

    if (token && isTokenExpired(token)) {
      localStorage.removeItem("access_token");
      localStorage.removeItem("est-role");
      localStorage.removeItem("est-username");
      setIsAuthReady(true);
      return;
    }

    setIsAuthenticated(!!token);
    setUserRole(role);
    setUsername(uname);
    setIsAuthReady(true);
  }, []);

  const login = async (username, password) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(parseApiError(err));
    }

    const data = await res.json();

    // Try to get role from response, then JWT payload, then default
    let role = data.role;
    if (!role) {
      try {
        const payload = JSON.parse(atob(data.access_token.split(".")[1]));
        role = payload.role || payload.user_role || "operator";
      } catch { role = "operator"; }
    }

    localStorage.setItem("access_token", data.access_token);
    localStorage.setItem("est-role",     role);
    localStorage.setItem("est-username", data.username || username);

    setIsAuthenticated(true);
    setUserRole(role);
    setUsername(data.username || username);

    return { ...data, role };
  };

  const logout = () => {
    setIsAuthenticated(false);
    setUserRole(null);
    setUsername(null);
    localStorage.removeItem("access_token");
    localStorage.removeItem("est-role");
    localStorage.removeItem("est-username");
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, isAuthReady, login, logout, userRole, username }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
