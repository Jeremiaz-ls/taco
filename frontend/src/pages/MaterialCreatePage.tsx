// AI-IMPLEMENTED
import { useNavigate } from "react-router-dom";
import { MaterialForm } from "@/components/MaterialForm";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import { Card, CardContent } from "@/components/ui/card";
import { useAsync } from "@/hooks/useAsync";
import { createMaterial, listCategories } from "@/services/materialService";
import type { MaterialInput } from "@/types";

export function MaterialCreatePage() {
  const navigate = useNavigate();
  const categories = useAsync(listCategories, []);

  async function handleSubmit(input: MaterialInput) {
    const { data } = await createMaterial(input);
    navigate("/materiais", { state: { notice: `Material “${data.name}” cadastrado com sucesso.` } });
  }

  return (
    <>
      <PageHeader title="Novo material" description="Cadastre um item no estoque. A quantidade inicial gera uma entrada no histórico." />
      <Card className="max-w-3xl">
        <CardContent className="pt-5">
          {categories.loading && !categories.data ? (
            <LoadingState label="Carregando categorias..." />
          ) : categories.error ? (
            <ErrorState message={categories.error} onRetry={categories.reload} />
          ) : categories.data && categories.data.data.length === 0 ? (
            <EmptyState title="Nenhuma categoria cadastrada" description="Execute o seed do banco (npm run db:seed) para criar as categorias iniciais." />
          ) : (
            <MaterialForm categories={categories.data?.data ?? []} onSubmit={handleSubmit} onCancel={() => navigate("/materiais")} />
          )}
        </CardContent>
      </Card>
    </>
  );
}
