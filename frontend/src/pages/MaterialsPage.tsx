// AI-IMPLEMENTED
// Lista de materiais com dados reais da API e busca por nome.
import { useAuth } from "@/auth/AuthProvider";
import { Pencil, Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState, Notice } from "@/components/StateViews";
import { StockStatusBadge } from "@/components/StockStatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useAsync } from "@/hooks/useAsync";
import { listMaterials } from "@/services/materialService";
import { formatDate, formatQuantity } from "@/utils/format";

export function MaterialsPage() {
  const { can } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const createdName = (location.state as { created?: string } | null)?.created;

  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");

  // Espera 300 ms depois da última tecla antes de consultar a API (evita uma requisição por letra).
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  // Limpa o aviso de sucesso do histórico do navegador para que ele não reapareça ao recarregar.
  useEffect(() => {
    if (createdName) navigate(location.pathname, { replace: true, state: null });
  }, [createdName, navigate, location.pathname]);

  const materials = useAsync(() => listMaterials({ search: search || undefined }), [search]);
  const items = materials.data?.data ?? [];

  return (
    <>
      <PageHeader
        title="Materiais"
        description="Consulte os itens em estoque e cadastre novos materiais."
        action={
          can("materials:write") ? (
            <Button asChild>
              <Link to="/materiais/novo">
                <Plus /> Novo material
              </Link>
            </Button>
          ) : undefined
        }
      />

      {createdName && (
        <div className="mb-4">
          <Notice tone="success">Material “{createdName}” cadastrado com sucesso.</Notice>
        </div>
      )}

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input type="search" aria-label="Buscar material por nome" placeholder="Buscar por nome..." className="pl-9" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
          </div>
          {/* TEAM-TO-IMPLEMENT (TACO-005)
              Estes dois filtros estão desabilitados de propósito. Para concluí-los: carregar as
              categorias (listCategories), guardar a seleção no estado, enviá-la em listMaterials()
              e tratá-la no backend (materialService.listMaterials). */}
          <Select aria-label="Filtrar por categoria (indisponível)" disabled className="w-48" aria-describedby="filters-hint" defaultValue="">
            <option value="">Todas as categorias</option>
          </Select>
          <Select aria-label="Filtrar por situação do estoque (indisponível)" disabled className="w-48" aria-describedby="filters-hint" defaultValue="">
            <option value="">Todas as situações</option>
          </Select>
        </div>
        <p id="filters-hint" className="border-b border-border bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
          Os filtros por categoria e por situação do estoque ainda não estão disponíveis. A busca por nome já funciona.
        </p>

        {materials.loading && !materials.data ? (
          <LoadingState label="Carregando materiais..." />
        ) : materials.error ? (
          <ErrorState message={materials.error} onRetry={materials.reload} />
        ) : items.length === 0 ? (
          search ? (
            <EmptyState title="Nenhum material encontrado" description={`Não há materiais com “${search}” no nome.`} />
          ) : (
            <EmptyState
              title="Nenhum material cadastrado"
              description="Cadastre o primeiro item para começar a controlar o estoque."
              action={
                can("materials:write") ? (
                  <Button asChild size="sm">
                    <Link to="/materiais/novo">
                      <Plus /> Novo material
                    </Link>
                  </Button>
                ) : undefined
              }
            />
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <caption className="sr-only">Lista de materiais em estoque</caption>
              <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Material</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Categoria</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Saldo</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Mínimo</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Situação</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Cadastro</th>
                  <th scope="col" className="px-4 py-3 font-semibold"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((material) => (
                  <tr key={material.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <p className="font-medium">{material.name}</p>
                      {material.description && <p className="text-xs text-muted-foreground">{material.description}</p>}
                    </td>
                    <td className="px-4 py-3">{material.category?.name}</td>
                    <td className="px-4 py-3 font-medium tabular-nums">{formatQuantity(material.currentQuantity, material.unit)}</td>
                    <td className="px-4 py-3 tabular-nums text-muted-foreground">{material.minimumQuantity.toLocaleString("pt-BR")}</td>
                    <td className="px-4 py-3"><StockStatusBadge status={material.stockStatus} /></td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(material.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      {/* TEAM-TO-IMPLEMENT (TACO-004)
                          Botão desabilitado até a edição existir. Ao implementar, troque por um
                          <Link> para a página de edição e remova o "disabled". */}
                      <Button variant="ghost" size="sm" disabled title="A edição ainda não está disponível" aria-label={`Editar ${material.name} (indisponível)`}>
                        <Pencil /> Editar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {!materials.loading && !materials.error && items.length > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">{items.length} {items.length === 1 ? "material" : "materiais"}</p>
      )}
    </>
  );
}
