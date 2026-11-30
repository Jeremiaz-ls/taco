// Nova solicitação antecipada ou retirada imediata. A validação final é do backend;
// aqui só se evita o envio de dados claramente inválidos e mostram-se os erros por campo.
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { Field, errorFor } from "@/components/Field";
import { MaterialSelect } from "@/components/MaterialSelect";
import { PageHeader } from "@/components/PageHeader";
import { Notice } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ApiError, errorMessage, type FieldError } from "@/services/api";
import { createRequest, createWithdrawal, listLocations } from "@/services/stockService";
import { cn } from "@/lib/utils";

type Mode = "ANTECIPADA" | "IMEDIATA";
const FALLBACK_LOCATIONS = [{ value: "PATRIMONIAL", label: "Patrimonial" }, { value: "PCM", label: "PCM" }, { value: "OUTROS", label: "Outros" }];

export function RequestFormPage() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const canAdvance = can("request:create");
  const canImmediate = can("withdrawal:create");
  const [mode, setMode] = useState<Mode>(canAdvance ? "ANTECIPADA" : "IMEDIATA");
  const [locations, setLocations] = useState(FALLBACK_LOCATIONS);
  const [form, setForm] = useState({ materialId: "", quantity: "", collaborator: "", requester: "", location: "", locationOther: "", expectedDate: "", notes: "" });
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    listLocations().then((r) => setLocations(r.data)).catch(() => undefined);
  }, []);

  const set = (field: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [field]: value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(undefined);
    const local: FieldError[] = [];
    const quantity = Number(form.quantity);
    if (!form.materialId) local.push({ field: "materialId", message: "Selecione o material." });
    if (!Number.isInteger(quantity) || quantity <= 0) local.push({ field: "quantity", message: "Informe uma quantidade inteira maior que zero." });
    if (!form.collaborator.trim()) local.push({ field: "collaborator", message: "Informe o colaborador." });
    if (!form.requester.trim()) local.push({ field: "requester", message: "Informe o requisitante." });
    if (!form.location) local.push({ field: "location", message: "Selecione o local de utilização." });
    if (form.location === "OUTROS" && !form.locationOther.trim()) local.push({ field: "locationOther", message: "Informe o local ou setor." });
    setErrors(local);
    if (local.length > 0) return;

    setSubmitting(true);
    try {
      const input = {
        materialId: Number(form.materialId), quantity,
        collaborator: form.collaborator, requester: form.requester,
        location: form.location as "PATRIMONIAL" | "PCM" | "OUTROS",
        locationOther: form.location === "OUTROS" ? form.locationOther : undefined,
        expectedDate: mode === "ANTECIPADA" && form.expectedDate ? form.expectedDate : undefined,
        notes: form.notes || undefined,
      };
      await (mode === "ANTECIPADA" ? createRequest(input) : createWithdrawal(input));
      navigate("/solicitacoes", { state: { created: mode } });
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors.length > 0) setErrors(error.fieldErrors);
      setFormError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  const err = (f: string) => errorFor(errors, f);
  const tab = (m: Mode, label: string) => (
    <button type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
      className={cn("rounded-lg px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", mode === m ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}>
      {label}
    </button>
  );

  return (
    <>
      <PageHeader title="Nova solicitação / retirada" description="Reserve materiais para uma atividade futura ou registre uma retirada feita agora." />
      <div role="tablist" aria-label="Modalidade" className="mb-4 flex flex-wrap gap-2">
        {canAdvance && tab("ANTECIPADA", "Solicitação antecipada")}
        {canImmediate && tab("IMEDIATA", "Retirada imediata")}
      </div>
      <div className="mb-4">
        <Notice>
          {mode === "ANTECIPADA"
            ? "A quantidade fica comprometida (indisponível para outras solicitações), mas o saldo físico só é baixado quando a entrega for confirmada."
            : "A retirada é registrada como concluída e o saldo é baixado imediatamente."}
        </Notice>
      </div>
      <Card>
        <CardContent>
          <form onSubmit={onSubmit} noValidate className="grid gap-4 pt-6 sm:grid-cols-2">
            {formError && <div className="sm:col-span-2"><Notice tone="danger">{formError}</Notice></div>}
            <Field id="materialId" label="Material" error={err("materialId")}>
              <MaterialSelect id="materialId" value={form.materialId} onChange={set("materialId")} invalid={!!err("materialId")} />
            </Field>
            <Field id="quantity" label="Quantidade" error={err("quantity")}>
              <Input id="quantity" type="number" min={1} step={1} inputMode="numeric" value={form.quantity} onChange={(e) => set("quantity")(e.target.value)} aria-invalid={!!err("quantity") || undefined} />
            </Field>
            <Field id="collaborator" label="Colaborador que utilizará o material" error={err("collaborator")}>
              <Input id="collaborator" maxLength={120} value={form.collaborator} onChange={(e) => set("collaborator")(e.target.value)} aria-invalid={!!err("collaborator") || undefined} />
            </Field>
            <Field id="requester" label="Requisitante (quem solicitou)" error={err("requester")}>
              <Input id="requester" maxLength={120} value={form.requester} onChange={(e) => set("requester")(e.target.value)} aria-invalid={!!err("requester") || undefined} />
            </Field>
            <Field id="location" label="Local de utilização" error={err("location")}>
              <Select id="location" value={form.location} onChange={(e) => set("location")(e.target.value)} aria-invalid={!!err("location") || undefined}>
                <option value="">Selecione o local</option>
                {locations.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </Select>
            </Field>
            {form.location === "OUTROS" && (
              <Field id="locationOther" label="Local ou setor" error={err("locationOther")}>
                <Input id="locationOther" maxLength={120} value={form.locationOther} onChange={(e) => set("locationOther")(e.target.value)} aria-invalid={!!err("locationOther") || undefined} />
              </Field>
            )}
            {mode === "ANTECIPADA" && (
              <Field id="expectedDate" label="Data prevista para retirada" error={err("expectedDate")} hint="Opcional.">
                <Input id="expectedDate" type="date" value={form.expectedDate} onChange={(e) => set("expectedDate")(e.target.value)} aria-invalid={!!err("expectedDate") || undefined} />
              </Field>
            )}
            <div className="sm:col-span-2">
              <Field id="notes" label="Observações / finalidade" error={err("notes")}>
                <Textarea id="notes" maxLength={500} value={form.notes} onChange={(e) => set("notes")(e.target.value)} />
              </Field>
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={submitting}>{submitting ? "Salvando..." : mode === "ANTECIPADA" ? "Registrar solicitação" : "Registrar retirada"}</Button>
              <Button type="button" variant="outline" onClick={() => navigate("/solicitacoes")}>Cancelar</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
