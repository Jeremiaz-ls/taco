// AI-IMPLEMENTED
// Lista de materiais com busca, filtros (categoria e situação), ordenação, edição, entrada/saída
// e arquivamento. Todos os dados vêm da API.
import { Archive, ArrowLeftRight, Pencil, Plus, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState, Notice } from "@/components/StateViews";
import { StockStatusBadge } from "@/components/StockStatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useAsync } from "@/hooks/useAsync";
import { errorMessage } from "@/services/api";
import { archiveMaterial, listCategories, listMaterials, type SortBy } from "@/services/materialService";
import type { Material, StockStatus } from "@/types";
import { formatDate, formatQuantity } from "@/utils/format";

const SORT_OPTIONS: { value: string; label: string; sortBy: SortBy; order: "asc" | "desc" }[] = [
  { value: "name:asc", label: "Nome (A–Z)", sortBy: "name", order: "asc" },
  { value: "name:desc", label: "Nome (Z–A)", sortBy: "name", order: "desc" },
  { value: "quantity:asc", label: "Menor saldo primeiro", sortBy: "quantity", order: "asc" },
  { value: "quantity:desc", label: "Maior saldo primeiro", sortBy: "quantity", order: "desc" },
  { value: "createdAt:desc", label: "Cadastro mais recente", sortBy: "createdAt", order: "desc" },
  { value: "createdAt:asc", label: "Cadastro mais antigo", sortBy: "createdAt", order: "asc" },
];

export function MaterialsPage() {
  const { can } = useAuth();
  const canWrite = can("materials:write");
  const canMove = can("stock:entry") || can("stock:exit") || can("stock:adjust");
  const location = useLocation();
  const navigate = useNavigate();
  const stateNotice = (location.state as { notice?: string } | null)?.notice;

  const [notice, setNotice] = useState<string>();
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState<"" | StockStatus>("");
  const [sort, setSort] = useState("name:asc");
  const [toArchive, setToArchive] = useState<Material>();
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState<string>();

  // Espera 300 ms depois da última tecla antes de consultar a API (evita uma requisição por letra).
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  // Guarda o aviso vindo de outra página e o remove do histórico do navegador (não reaparece ao recarregar).
  useEffect(() => {
    if (stateNotice) {
      setNotice(stateNotice);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [stateNotice, navigate, location.pathname]);

  const categories = useAsync(listCategories, []);
  const selectedSort = SORT_OPTIONS.find((option) => option.value === sort) ?? SORT_OPTIONS[0];
  const materials = useAsync(
    () =>
      listMaterials({
        search: search || undefined,
        categoryId: categoryId ? Number(categoryId) : undefined,
        status: status || undefined,
        sortBy: selectedSort.sortBy,
        order: selectedSort.order,
      }),
    [search, categoryId, status, sort],
  );
  const items = materials.data?.data ?? [];
  const hasFilters = Boolean(searchText || categoryId || status);

  function clearFilters() {
    setSearchText("");
    setSearch("");
    setCategoryId("");
    setStatus("");
  }

  async function confirmArchive() {
    if (!toArchive) return;
    setArchiving(true);
    setArchiveError(undefined);
    try {
      await archiveMaterial(toArchive.id);
      setNotice(`Material “${toArchive.name}” arquivado. O histórico de movimentações foi preservado.`);
      setToArchive(undefined);
      materials.reload();
    } catch (error) {
      setArchiveError(errorMessage(error));
      setToArchive(undefined);
    } finally {
      setArchiving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Materiais"
        description="Consulte os itens em estoque, cadastre, edite e arquive materiais."
        action={
          canWrite ? (
            <Button asChild>
              <Link to="/materiais/novo">
                <Plus /> Novo material
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 grid gap-3 empty:hidden">
        {notice && <Notice tone="success">{notice}</Notice>}
        {archiveError && <div role="alert" className="rounded-lg border border-danger-ring bg-danger-bg px-4 py-3 text-sm text-danger-fg">{archiveError}</div>}
      </div>

      <Card>
        <div className="grid gap-3 border-b border-border p-4 md:grid-cols-2 xl:grid-cols-[1fr_12rem_12rem_13rem_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input type="search" aria-label="Buscar material por nome" placeholder="Buscar por nome..." className="pl-9" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
          </div>
          <Select aria-label="Filtrar por categoria" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Todas as categorias</option>
            {categories.data?.data.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </Select>
          <Select aria-label="Filtrar por situação do estoque" value={status} onChange={(e) => setStatus(e.target.value as "" | StockStatus)}>
            <option value="">Todas as situações</option>
            <option value="OK">Normal</option>
            <option value="LOW">Estoque baixo</option>
            <option value="OUT">Sem estoque</option>
          </Select>
          <Select aria-label="Ordenar por" value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </Select>
          <Button variant="ghost" onClick={clearFilters} disabled={!hasFilters}>
            <X /> Limpar
          </Button>
        </div>

        {materials.loading && !materials.data ? (
          <LoadingState label="Carregando materiais..." />
        ) : materials.error ? (
          <ErrorState message={materials.error} onRetry={materials.reload} />
        ) : items.length === 0 ? (
          hasFilters ? (
            <EmptyState
              title="Nenhum material encontrado"
              description="Nenhum item corresponde à busca e aos filtros escolhidos."
              action={<Button variant="outline" size="sm" onClick={clearFilters}>Limpar filtros</Button>}
            />
          ) : (
            <EmptyState
              title="Nenhum material cadastrado"
              description="Cadastre o primeiro item para começar a controlar o estoque."
              action={
                canWrite ? (
                  <Button asChild size="sm">
                    <Link to="/materiais/novo"><Plus /> Novo material</Link>
                  </Button>
                ) : undefined
              }
            />
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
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
                    <td className="px-4 py-3 font-medium tabular-nums">
                      {formatQuantity(material.currentQuantity, material.unit)}
                      {material.reservedQuantity > 0 && (
                        <p className="text-xs font-normal text-muted-foreground">{material.reservedQuantity.toLocaleString("pt-BR")} comprometido(s) · {material.availableQuantity.toLocaleString("pt-BR")} disponível(is)</p>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-muted-foreground">{material.minimumQuantity.toLocaleString("pt-BR")}</td>
                    <td className="px-4 py-3"><StockStatusBadge status={material.stockStatus} /></td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(material.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {canMove && (
                          <Button asChild variant="ghost" size="sm">
                            <Link to={`/movimentacoes?material=${material.id}`} aria-label={`Registrar movimentação de ${material.name}`}>
                              <ArrowLeftRight /> Movimentar
                            </Link>
                          </Button>
                        )}
                        {canWrite && (
                          <>
                            <Button asChild variant="ghost" size="sm">
                              <Link to={`/materiais/${material.id}/editar`} aria-label={`Editar ${material.name}`}>
                                <Pencil /> Editar
                              </Link>
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => { setArchiveError(undefined); setToArchive(material); }} aria-label={`Arquivar ${material.name}`}>
                              <Archive /> Arquivar
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p role="status" className="mt-3 text-sm text-muted-foreground">
        {!materials.loading && !materials.error && items.length > 0 && `${items.length} ${items.length === 1 ? "material encontrado" : "materiais encontrados"}`}
      </p>

      <ConfirmDialog
        open={Boolean(toArchive)}
        title="Arquivar material?"
        description={`“${toArchive?.name ?? ""}” deixará de aparecer nas listas e no dashboard e não aceitará novas movimentações. O histórico é preservado e nada é apagado.`}
        confirmLabel="Arquivar"
        busy={archiving}
        onConfirm={confirmArchive}
        onCancel={() => setToArchive(undefined)}
      />
    </>
  );
}
