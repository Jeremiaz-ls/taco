import { Select } from "@/components/ui/input";
import { useAsync } from "@/hooks/useAsync";
import { listMaterials } from "@/services/materialService";
import { formatQuantity } from "@/utils/format";

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  // "filter": mostra opção "Todos os materiais"; "form": mostra a disponibilidade de cada item.
  mode?: "filter" | "form";
  invalid?: boolean;
}

export function MaterialSelect({ id, value, onChange, mode = "form", invalid }: Props) {
  const materials = useAsync(() => listMaterials(), []);
  const items = materials.data?.data ?? [];
  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={invalid ? `${id}-error` : undefined}>
      <option value="">{mode === "filter" ? "Todos os materiais" : materials.loading ? "Carregando..." : "Selecione o material"}</option>
      {items.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
          {mode === "form" ? ` — disponível: ${formatQuantity(m.availableQuantity, m.unit)}` : ""}
        </option>
      ))}
    </Select>
  );
}
