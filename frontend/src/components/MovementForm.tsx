// Formulário de entrada, saída e ajuste de estoque. Mostra o saldo, o comprometido e o saldo previsto,
// valida no navegador e exibe os erros que a API devolver (a API é a validação oficial: saldo
// insuficiente, material arquivado etc.). Os tipos oferecidos dependem das permissões do usuário.
import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { ApiError } from "@/services/api";
import type { CreateMovementType, Material, MovementInput } from "@/types";
import { formatQuantity } from "@/utils/format";

interface MovementFormProps {
  materials: Material[];
  allowedTypes: CreateMovementType[];
  initialMaterialId?: number;
  onSubmit: (input: MovementInput) => Promise<void>;
  onCancel: () => void;
}

type Errors = Partial<Record<"materialId" | "type" | "quantity" | "note" | "direction", string>>;

const TYPE_LABEL: Record<CreateMovementType, string> = { ENTRADA: "Entrada", SAIDA: "Saída", AJUSTE: "Ajuste de estoque" };

export function MovementForm({ materials, allowedTypes, initialMaterialId, onSubmit, onCancel }: MovementFormProps) {
  const [materialId, setMaterialId] = useState(initialMaterialId ? String(initialMaterialId) : "");
  const [type, setType] = useState<CreateMovementType>(allowedTypes[0] ?? "ENTRADA");
  const [direction, setDirection] = useState<"AUMENTAR" | "DIMINUIR">("AUMENTAR");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const material = materials.find((m) => String(m.id) === materialId);
  const amount = /^\d+$/.test(quantity.trim()) ? Number(quantity.trim()) : NaN;
  const increases = type === "ENTRADA" || (type === "AJUSTE" && direction === "AUMENTAR");
  const projected = material && Number.isInteger(amount) ? material.currentQuantity + (increases ? amount : -amount) : undefined;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(undefined);
    const found: Errors = {};
    if (!material) found.materialId = "Selecione um material.";
    if (!Number.isInteger(amount) || amount <= 0) found.quantity = "Informe um número inteiro maior que zero.";
    else if (material && !increases && amount > material.availableQuantity) {
      found.quantity = `Saldo insuficiente: há ${formatQuantity(material.availableQuantity, material.unit)} disponível(is) em estoque.`;
    }
    if (note.trim().length > 300) found.note = "A observação pode ter no máximo 300 caracteres.";
    if (type === "AJUSTE" && !note.trim()) found.note = "Informe o motivo do ajuste.";
    setErrors(found);
    if (Object.keys(found).length > 0 || !material) return;

    setSubmitting(true);
    try {
      await onSubmit({ materialId: material.id, type, quantity: amount, note: note.trim() || undefined, direction: type === "AJUSTE" ? direction : undefined });
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors.length > 0) {
        const server: Errors = {};
        for (const item of error.fieldErrors) server[item.field as keyof Errors] = item.message;
        setErrors(server);
      }
      setFormError(error instanceof Error ? error.message : "Não foi possível registrar a movimentação.");
    } finally {
      setSubmitting(false);
    }
  }

  const describe = (field: keyof Errors) => ({
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `mv-${field}-error` : undefined,
  });
  const fieldError = (field: keyof Errors) =>
    errors[field] ? <p id={`mv-${field}-error`} className="text-sm text-destructive">{errors[field]}</p> : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5 p-5">
      {formError && (
        <div role="alert" className="rounded-lg border border-danger-ring bg-danger-bg px-4 py-3 text-sm text-danger-fg">{formError}</div>
      )}
      <div className="grid gap-5 md:grid-cols-4">
        <div className="grid gap-2 md:col-span-2">
          <Label htmlFor="mv-material">Material *</Label>
          <Select id="mv-material" value={materialId} onChange={(e) => setMaterialId(e.target.value)} {...describe("materialId")}>
            <option value="">Selecione...</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>{m.name} — saldo {m.currentQuantity}{m.reservedQuantity > 0 ? ` (disponível ${m.availableQuantity})` : ""}</option>
            ))}
          </Select>
          {fieldError("materialId")}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="mv-type">Tipo *</Label>
          <Select id="mv-type" value={type} onChange={(e) => setType(e.target.value as CreateMovementType)} {...describe("type")}>
            {allowedTypes.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </Select>
          {type === "AJUSTE" && (
            <Select aria-label="Sentido do ajuste" value={direction} onChange={(e) => setDirection(e.target.value as "AUMENTAR" | "DIMINUIR")} {...describe("direction")}>
              <option value="AUMENTAR">Aumentar saldo</option>
              <option value="DIMINUIR">Diminuir saldo</option>
            </Select>
          )}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="mv-quantity">Quantidade *</Label>
          <Input id="mv-quantity" type="number" min={1} step={1} inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} {...describe("quantity")} />
          {fieldError("quantity")}
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="mv-note">{type === "AJUSTE" ? "Motivo do ajuste *" : "Observação (opcional)"}</Label>
        <Input id="mv-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Ex.: Compra NF 123, contagem física, troca no setor financeiro..." {...describe("note")} />
        {fieldError("note")}
      </div>

      {material && (
        <p role="status" className="text-sm text-muted-foreground">
          Saldo atual: <strong className="text-foreground">{formatQuantity(material.currentQuantity, material.unit)}</strong>
          {material.reservedQuantity > 0 && <> · comprometido: <strong className="text-foreground">{material.reservedQuantity}</strong></>}
          {projected !== undefined && projected >= 0 && (
            <> · após a movimentação: <strong className="text-foreground">{formatQuantity(projected, material.unit)}</strong></>
          )}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>Cancelar</Button>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
          {submitting ? "Registrando..." : "Registrar movimentação"}
        </Button>
      </div>
    </form>
  );
}
