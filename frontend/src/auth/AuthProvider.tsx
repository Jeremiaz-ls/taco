// Estado de autenticação. A interface usa can() só para MOSTRAR/ESCONDER itens; quem de fato
// bloqueia operações não autorizadas é o backend (retorna 401/403).
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchMe, login as loginRequest, logoutRequest } from "@/services/authService";
import { getToken, setPasswordChangeHandler, setToken, setUnauthorizedHandler } from "@/services/api";
import type { SessionUser } from "@/types";

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  // Chamado depois de trocar a senha provisória: libera a navegação.
  passwordChanged: () => void;
  can: (permission: string) => boolean;
}
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(() => !!getToken());

  useEffect(() => {
    setUnauthorizedHandler(() => { setToken(null); setUser(null); });
    // O backend é quem decide: se ele exigir a troca, a interface acompanha.
    setPasswordChangeHandler(() => setUser((u) => (u ? { ...u, mustChangePassword: true } : u)));
    if (!getToken()) return;
    fetchMe()
      .then((r) => setUser(r.data))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
    return () => { setUnauthorizedHandler(null); setPasswordChangeHandler(null); };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await loginRequest(email, password);
    setToken(data.token);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    try { await logoutRequest(); } catch { /* encerra localmente mesmo se a API estiver fora */ }
    setToken(null);
    setUser(null);
  }, []);

  const passwordChanged = useCallback(() => setUser((u) => (u ? { ...u, mustChangePassword: false } : u)), []);

  const can = useCallback((permission: string) => !!user?.permissions.includes(permission), [user]);
  const value = useMemo(() => ({ user, loading, login, logout, passwordChanged, can }), [user, loading, login, logout, passwordChanged, can]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de <AuthProvider>.");
  return ctx;
}
