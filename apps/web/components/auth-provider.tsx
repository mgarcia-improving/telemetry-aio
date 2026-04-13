"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type LocalUser = {
  email: string;
};

type AuthContextValue = {
  user: LocalUser | null;
  loading: boolean;
  signIn: (email: string) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  signIn: () => {},
  signOut: () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

const STORAGE_KEY = "telemetry_user_email";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<LocalUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      setUser({ email: stored });
    }
    setLoading(false);
  }, []);

  const signIn = useCallback((email: string) => {
    localStorage.setItem(STORAGE_KEY, email);
    setUser({ email });
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
