"use client";

import { useEffect, useState } from "react";

import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { errorMessage, readApiError } from "@/lib/error-messages";
import { tagBadgeClass } from "@/lib/tag-colors";
import type { RecordNoun } from "@/components/records/use-delete-records";

export interface TagOption {
  value: string;
  label: string;
  color: string | null;
}

// "Agregar etiquetas" / "Quitar etiquetas" de las acciones masivas: se eligen
// una o varias etiquetas del catálogo (o se crea una nueva al vuelo, si la
// persona administra) y se aplican a toda la selección.
export function BulkTagsModal({
  mode,
  entityType,
  ids,
  noun,
  tags,
  canCreate,
  onClose,
  onCreated,
  onDone,
}: {
  mode: "add" | "remove" | null;
  entityType: string;
  ids: string[];
  noun: RecordNoun;
  tags: TagOption[];
  canCreate: boolean;
  onClose: () => void;
  onCreated: (tag: TagOption) => void;
  /** Tras aplicar: la selección se limpia y la lista se refresca. */
  onDone: () => void;
}) {
  const toast = useToast();
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode) {
      setPicked(new Set());
      setNewName("");
      setError(null);
    }
  }, [mode]);

  const n = ids.length;
  const target = `${n} ${n === 1 ? noun.one : noun.many}`;
  const adding = mode === "add";

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function create() {
    const name = newName.trim();
    if (!name || creating) return;
    setError(null);
    const existing = tags.find((t) => t.label.trim().toLowerCase() === name.toLowerCase());
    if (existing) {
      setPicked((prev) => new Set(prev).add(existing.value));
      setNewName("");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/tags", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      if (!res.ok) {
        setError(res.status === 403 ? "Solo quienes administran pueden crear etiquetas." : await readApiError(res));
        return;
      }
      const tag = (await res.json()) as { id: string; name: string; color: string | null };
      onCreated({ value: tag.id, label: tag.name, color: tag.color });
      setPicked((prev) => new Set(prev).add(tag.id));
      setNewName("");
    } catch {
      setError("Sin conexión. La etiqueta no se creó.");
    } finally {
      setCreating(false);
    }
  }

  async function apply() {
    if (!mode || picked.size === 0 || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/tags/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityType, ids, tagIds: [...picked], mode }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(errorMessage(data.error));
        return;
      }
      const result = (await res.json()) as { updated: string[]; notFound: string[] };
      if (result.updated.length === 0) {
        toast.error("No se pudo etiquetar", "Esos registros ya no existen o no tenés acceso a ellos.");
      } else {
        const count = `${result.updated.length} ${result.updated.length === 1 ? noun.one : noun.many}`;
        toast.success(adding ? `Etiquetas agregadas a ${count}` : `Etiquetas quitadas de ${count}`);
      }
      onDone();
      onClose();
    } catch {
      setError("Sin conexión. No sabemos si se aplicó el cambio: recargá la página para ver el estado actual.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={mode !== null}
      onClose={() => !saving && onClose()}
      busy={saving || creating}
      title={adding ? "Agregar etiquetas" : "Quitar etiquetas"}
      description={`Se aplica a ${target} seleccionad${noun.feminine ? "as" : "os"}.`}
    >
      <div className="space-y-3">
        {tags.length > 0 ? (
          <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto" role="group" aria-label="Etiquetas">
            {tags.map((t) => {
              const on = picked.has(t.value);
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => toggle(t.value)}
                  aria-pressed={on}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${tagBadgeClass({ name: t.label, color: t.color })} ${
                    on ? "shadow-[0_0_0_2px_var(--color-brand-500)]" : "opacity-80 hover:opacity-100"
                  }`}
                >
                  {on && <span aria-hidden>✓</span>}
                  {t.label}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
            {adding && canCreate ? "Todavía no hay etiquetas. Creá la primera acá abajo." : "Todavía no hay etiquetas. Una persona que administre puede crearlas en Configuración → Etiquetas."}
          </p>
        )}

        {adding && canCreate && (
          <div className="flex gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void create();
                }
              }}
              maxLength={40}
              placeholder="Nueva etiqueta (ej.: Inmobiliaria)"
              aria-label="Nombre de la nueva etiqueta"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-surface px-3 py-2.5 text-base sm:text-sm"
            />
            <Button variant="secondary" onClick={() => void create()} disabled={!newName.trim()} loading={creating}>
              Crear
            </Button>
          </div>
        )}

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={() => void apply()} disabled={picked.size === 0} loading={saving}>
            {adding ? "Agregar" : "Quitar"} a {n}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
