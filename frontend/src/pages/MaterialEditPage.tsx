// AI-IMPLEMENTED
// Edição de um material existente. O saldo aparece bloqueado: para alterá-lo, use Movimentações.
import { Link, useNavigate, useParams } from "react-router-dom";
import { MaterialForm } from "@/components/MaterialForm";
import { PageHeader } from "@/components/PageHeader";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAsync } from "@/hooks/useAsync";
import { getMaterial, listCategories, updateMaterial } from "@/services/materialService";
import type { MaterialInput } from "@/types";

export function MaterialEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const materialId = Number(id);

  const material = useAsync(() => getMaterial(materialId), [materialId]);
  const categories = useAsync(listCategories, []);

  async function handleSubmit(input: MaterialInput) {
    const { currentQuantity: _ignored, ...changes } = input; // o saldo nunca é enviado na edição
    void _ignored;
    const { data } = await updateMaterial(materialId, changes);
    navigate("/materiais", { state: { notice: `Material “${data.name}” atualizado com sucesso.` } });
  }

  const loading = (material.loading && !material.data) || (categories.loading && !categories.data);
  const error = material.error ?? categories.error;
  const found = material.data?.data;

  return (
    <>
      <PageHeader title="Editar material" description="Altere os dados do item. O saldo só muda por entradas e saídas." />
      <Card className="max-w-3xl">
        <CardContent className="pt-5">
          {loading ? (
            <LoadingState label="Carregando material..." />
          ) : error ? (
            <div className="grid gap-3">
              <ErrorState message={error} onRetry={() => { material.reload(); categories.reload(); }} />
              <div className="text-center">
                <Button asChild variant="outline" size="sm"><Link to="/materiais">Voltar para a lista</Link></Button>
              </div>
            </div>
          ) : found ? (
            <MaterialForm
              mode="edit"
              categories={categories.data?.data ?? []}
              initialValues={{
                name: found.name,
                categoryId: found.categoryId,
                currentQuantity: found.currentQuantity,
                minimumQuantity: found.minimumQuantity,
                unit: found.unit,
                description: found.description ?? "",
              }}
              onSubmit={handleSubmit}
              onCancel={() => navigate("/materiais")}
            />
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
