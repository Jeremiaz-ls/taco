// AI-IMPLEMENTED
// Tabela de rotas do frontend. Cada <Route> escolhe qual página aparece dentro do AppLayout.
import { Route, Routes } from "react-router-dom";
import { AppLayout } from "@/layouts/AppLayout";
import { DashboardPage } from "@/pages/DashboardPage";
import { MaterialCreatePage } from "@/pages/MaterialCreatePage";
import { MaterialsPage } from "@/pages/MaterialsPage";
import { MovementsPage } from "@/pages/MovementsPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="materiais" element={<MaterialsPage />} />
        <Route path="materiais/novo" element={<MaterialCreatePage />} />
        {/* TEAM-TO-IMPLEMENT (TACO-004): adicionar aqui a rota de edição, ex.: materiais/:id/editar */}
        <Route path="movimentacoes" element={<MovementsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
