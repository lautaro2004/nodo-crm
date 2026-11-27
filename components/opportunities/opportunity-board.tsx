"use client";

import Link from "next/link";

import { KanbanBoard, patchMove, type BoardColumn } from "@/components/board/kanban-board";
import { stageColorKey } from "@/lib/status-colors";
import { RecordCheckbox } from "@/components/records/selection";

interface Stage {
  id: string;
  key: string;
  label: string;
  isWon: boolean;
  isLost: boolean;
  color?: string | null;
}
interface OpportunityCard {
  id: string;
  title: string;
  amount: number | null;
  status: string;
  stageId: string;
  company: { name: string } | null;
  contact: { name: string } | null;
  ownerName: string | null;
  updatedAt: Date;
}

const money = (n: number) => `$${n.toLocaleString("es-AR", { maximumFractionDigits: 0 })}`;

function daysSince(date: Date) {
  return Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000);
}

// Kanban de Oportunidades: columnas = etapas del pipeline. Mover una
// tarjeta hace PATCH { stageId } — el backend valida que la etapa sea del
// mismo pipeline y deriva el status (Ganado/Perdido/abierta) y closedAt;
// el navegador ya no decide el status (ver modules/opportunities/service.ts).
export function OpportunityBoard({
  stages,
  opportunities,
  stalledDays,
}: {
  stages: Stage[];
  opportunities: OpportunityCard[];
  stalledDays: number;
}) {
  const columns: BoardColumn[] = stages.map((stage) => {
    const total = opportunities.filter((o) => o.stageId === stage.id).reduce((sum, o) => sum + (o.amount ?? 0), 0);
    return {
      id: stage.id,
      label: stage.label,
      color: stageColorKey(stage),
      meta: total > 0 ? <span className="tabular-nums">{money(total)}</span> : undefined,
      emptyLabel: "Sin oportunidades",
    };
  });

  return (
    <KanbanBoard
      columns={columns}
      itemNoun="oportunidades"
      items={opportunities.map((o) => ({ ...o, columnId: o.stageId }))}
      onMove={(o, stageId) => patchMove(`/api/opportunities/${o.id}`, { stageId })}
      renderCard={(o) => {
        const idle = o.status === "open" ? daysSince(o.updatedAt) : 0;
        return (
          <div>
            <span className="flex min-w-0 items-start gap-2">
              <RecordCheckbox id={o.id} label={o.title} />
              <Link href={`/dashboard/oportunidades/${o.id}`} className="block min-w-0 text-sm font-medium leading-snug text-slate-900 hover:text-brand-700">
                {o.title}
              </Link>
            </span>
            {(o.company || o.contact) && (
              <p className="mt-0.5 truncate text-xs text-slate-500">{[o.company?.name, o.contact?.name].filter(Boolean).join(" · ")}</p>
            )}
            <div className="mt-2.5 flex items-center justify-between gap-2">
              {o.amount !== null ? (
                <p className="display text-[15px] font-bold tabular-nums text-slate-900">{money(o.amount)}</p>
              ) : (
                <span className="text-xs text-slate-400">Sin valor</span>
              )}
              {o.ownerName ? (
                <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-slate-500" title={`Responsable: ${o.ownerName}`}>
                  <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[9.5px] font-semibold text-slate-50">
                    {o.ownerName.trim()[0]?.toUpperCase()}
                  </span>
                  <span className="truncate">{o.ownerName.split(" ")[0]}</span>
                </span>
              ) : (
                <span className="truncate text-[11px] text-slate-400" title="Responsable">
                  Sin responsable
                </span>
              )}
            </div>
            {idle >= stalledDays && (
              <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
                Sin movimiento hace {idle} días
              </p>
            )}
          </div>
        );
      }}
    />
  );
}
