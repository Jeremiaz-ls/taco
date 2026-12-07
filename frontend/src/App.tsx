// Tabela de rotas do frontend. Tudo exige login (exceto /login); cada grupo exige também uma
// permissão. Isso só controla a NAVEGAÇÃO: o backend valida as permissões de qualquer forma.
import { Route, Routes } from "react-router-dom";
import { HomeRedirect, RequireAuth, RequirePermission } from "@/auth/guards";
import { AppLayout } from "@/layouts/AppLayout";
import { DashboardPage } from "@/pages/DashboardPage";
import { ChangePasswordPage } from "@/pages/ChangePasswordPage";
import { LoginPage } from "@/pages/LoginPage";
import { MaterialCreatePage } from "@/pages/MaterialCreatePage";
import { MaterialEditPage } from "@/pages/MaterialEditPage";
import { MaterialsPage } from "@/pages/MaterialsPage";
import { MovementsPage } from "@/pages/MovementsPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { PurchasesPage } from "@/pages/PurchasesPage";
import { RequestFormPage } from "@/pages/RequestFormPage";
import { RequestsPage } from "@/pages/RequestsPage";
import { UsersPage } from "@/pages/UsersPage";

export default function App() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="trocar-senha" element={<ChangePasswordPage />} />
          <Route index element={<HomeRedirect dashboard={<DashboardPage />} />} />
          <Route element={<RequirePermission any={["materials:read"]} />}>
            <Route path="materiais" element={<MaterialsPage />} />
          </Route>
          <Route element={<RequirePermission any={["materials:write"]} />}>
            <Route path="materiais/novo" element={<MaterialCreatePage />} />
            <Route path="materiais/:id/editar" element={<MaterialEditPage />} />
          </Route>
          <Route element={<RequirePermission any={["request:read:all", "request:read:own"]} />}>
            <Route path="solicitacoes" element={<RequestsPage />} />
          </Route>
          <Route element={<RequirePermission any={["request:create", "withdrawal:create"]} />}>
            <Route path="solicitacoes/nova" element={<RequestFormPage />} />
          </Route>
          <Route element={<RequirePermission any={["purchase:read"]} />}>
            <Route path="compras" element={<PurchasesPage />} />
          </Route>
          <Route element={<RequirePermission any={["history:read"]} />}>
            <Route path="movimentacoes" element={<MovementsPage />} />
          </Route>
          <Route element={<RequirePermission any={["user:manage"]} />}>
            <Route path="usuarios" element={<UsersPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
