import { Navigate, Outlet, useLocation } from "react-router-dom";
import { LoadingState } from "@/components/StateViews";
import { useAuth } from "./AuthProvider";

// Exige usuário logado; senão vai para /login.
export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingState label="Verificando sessão..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  // Senha provisória: só a tela de troca é acessível (o backend também bloqueia o resto).
  if (user.mustChangePassword && location.pathname !== "/trocar-senha") return <Navigate to="/trocar-senha" replace />;
  return <Outlet />;
}

// Exige ao menos uma das permissões; senão mostra aviso de acesso negado.
export function RequirePermission({ any }: { any: string[] }) {
  const { can } = useAuth();
  if (!any.some(can)) {
    return (
      <div role="alert" className="rounded-lg border border-danger-ring bg-danger-bg px-4 py-6 text-danger-fg">
        <p className="font-semibold">Acesso negado</p>
        <p className="text-sm">Seu perfil não tem permissão para acessar esta área.</p>
      </div>
    );
  }
  return <Outlet />;
}

// Página inicial conforme o perfil: dashboard para quem pode vê-lo, materiais para os demais.
export function HomeRedirect({ dashboard }: { dashboard: React.ReactNode }) {
  const { can } = useAuth();
  return can("dashboard:read") ? <>{dashboard}</> : <Navigate to="/materiais" replace />;
}
