// AI-IMPLEMENTED
// Edição de um material existente. O saldo aparece bloqueado: para alterá-lo, use Movimentações.
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { MaterialForm } from "@/components/MaterialForm";
import { PageHeader } from "@/components/PageHeader";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAsync } from "@/hooks/useAsync";
import { ApiError } from "@/services/api";
import { getMaterial, listCategories, updateMaterial } from "@/services/materialService";
import type { MaterialInput } from "@/types";

export function MaterialEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const materialId = Number(id);

  const material = useAsync(() => getMaterial(materialId), [materialId]);
  const categories = useAsync(listCategories, []);

  // Verdadeiro quando a API respondeu 409 VERSION_CONFLICT: outra pessoa salvou antes.
  const [conflict, setConflict] = useState(false);

  async function handleSubmit(input: MaterialInput) {
    const found = material.data?.data;
    if (!found) return;
    const { currentQuantity: _ignored, ...changes } = input; // o saldo nunca é enviado na edição
    void _ignored;
    try {
      // Envia a versão lida ao abrir a tela: o backend recusa se o cadastro mudou nesse meio tempo.
      const { data } = await updateMaterial(materialId, { ...changes, version: found.version });
      navigate("/materiais", { state: { notice: `Material “${data.name}” atualizado com sucesso.` } });
    } catch (error) {
      if (error instanceof ApiError && error.code === "VERSION_CONFLICT") setConflict(true);
      throw error; // o formulário mostra a mensagem do servidor
    }
  }

  function reloadLatest() {
    setConflict(false);
    material.reload();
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
            <div className="grid gap-4">
              {conflict && (
                <div role="alert" className="grid gap-3 rounded-lg border border-warning-ring bg-warning-bg px-4 py-3 text-sm text-warning-fg">
                  <p>
                    <strong>Este material foi atualizado por outra pessoa.</strong> Suas alterações <strong>não</strong> foram salvas, para não
                    apagar a alteração mais recente. Recarregue os dados atuais e refaça a edição.
                  </p>
                  <div>
                    <Button type="button" size="sm" onClick={reloadLatest}><RefreshCw /> Recarregar dados atuais</Button>
                  </div>
                </div>
              )}
            <MaterialForm
              // A "key" recria o formulário com os dados novos quando a versão muda (após recarregar).
              key={found.version}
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
            </div>
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
