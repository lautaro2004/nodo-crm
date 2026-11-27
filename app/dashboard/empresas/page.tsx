import Link from "next/link";

import { resolveWorkspaceContext } from "@/lib/workspace";
import { listCompanies } from "@/modules/companies/service";
import { listTags, listTagsForEntities } from "@/modules/tags/service";
import { TagChips } from "@/components/tags/tag-chips";
import { listWorkspaceMembers } from "@/modules/business/members";
import { PageHeader, Card, Button, EmptyState } from "@/components/ui/primitives";
import { SearchFilterBar } from "@/components/dashboard/search-filter-bar";
import { listStatusOptions, findStatusOption } from "@/modules/status-definitions/service";
import { StatusBadge } from "@/components/status/status-badge";
import { can, resolveAccess, scopeWhere } from "@/modules/access/service";
import { getRestorableListParams } from "@/lib/views/remember";
import { ListPreferenceSync } from "@/components/views/list-preference-sync";
import { NoAccess } from "@/components/team/admin-only";
import { RECORD_NOUNS } from "@/lib/record-nouns";
import { RecordSelection, SelectAllHeader, SelectCell, SelectableRow } from "@/components/records/selection";

export default async function CompaniesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; tagId?: string }>;
}) {
  const ctx = await resolveWorkspaceContext();
  if (ctx.status !== "ok") return null;

  const sp = await searchParams;
  const restore = await getRestorableListParams(ctx, "company", sp);
  const access = await resolveAccess(ctx.businessId, ctx.userId, ctx.role);
  if (!can(access, "company", "view")) return <NoAccess what="las empresas" />;
  const { q, status, tagId } = sp;
  const [companies, tags, statusOptions] = await Promise.all([
    listCompanies(ctx.businessId, { search: q, status, tagId, scope: scopeWhere(access, "company") }),
    listTags(ctx.businessId),
    listStatusOptions(ctx.businessId, "company"),
  ]);
  const members = await listWorkspaceMembers(ctx.businessId);
  const ownerName = new Map(members.map((m) => [m.userId, m.name || m.email]));
  const tagMap = await listTagsForEntities(ctx.businessId, "company", companies.map((c) => c.id));

  return (
    <div>
      <PageHeader
        title="Empresas / Clientes"
        description="Cuentas del negocio — prospectos y clientes."
        actions={
          can(access, "company", "create") ? (
            <Link href="/dashboard/empresas/nueva">
              <Button>Nueva empresa</Button>
            </Link>
          ) : undefined
        }
      />

      <SearchFilterBar
        searchPlaceholder="Buscar por nombre, dominio o teléfono…"
        statusOptions={statusOptions.map((s) => ({ value: s.key, label: s.label }))}
        tagOptions={tags.map((t) => ({ value: t.id, label: t.name }))}
      />
      <ListPreferenceSync entity="company" restore={restore} />

      {companies.length === 0 ? (
        <EmptyState
          title="Todavía no hay empresas cargadas"
          description="Creá la primera para empezar a organizar tus clientes."
          action={
            <Link href="/dashboard/empresas/nueva">
              <Button>Nueva empresa</Button>
            </Link>
          }
        />
      ) : (
        <RecordSelection entityType="company" ids={companies.map((c) => c.id)} noun={RECORD_NOUNS.company} canDelete={can(access, "company", "delete")} canEdit={can(access, "company", "edit")}>
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  <SelectAllHeader plain />
                  <th className="px-4 py-3">Nombre</th>
                  <th className="px-4 py-3">Teléfono</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Etiquetas</th>
                  <th className="hidden px-4 py-3 lg:table-cell">Responsable</th>
                  <th className="hidden px-4 py-3 xl:table-cell">Última actualización</th>
                  <th className="px-4 py-3">Creada</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((c) => (
                  <SelectableRow key={c.id} id={c.id} className="border-b border-slate-100/80 transition-colors last:border-0 hover:bg-slate-50/70">
                    <SelectCell id={c.id} label={c.name} />
                    <td className="px-4 py-3">
                      <Link href={`/dashboard/empresas/${c.id}`} className="font-medium text-slate-900 hover:underline">
                        {c.name}
                      </Link>
                      {c.domain && <p className="text-xs text-slate-400">{c.domain}</p>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{c.phone ?? "—"}</td>
                    <td className="px-4 py-3">
                      <StatusBadge label={findStatusOption(statusOptions, c.status).label} color={findStatusOption(statusOptions, c.status).color} />
                    </td>
                    <td className="px-4 py-3">
                      {(tagMap.get(c.id) ?? []).length > 0 ? <TagChips tags={tagMap.get(c.id) ?? []} max={3} className="max-w-64" /> : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 lg:table-cell">{c.ownerId ? (ownerName.get(c.ownerId) ?? "—") : "Sin asignar"}</td>
                    <td className="hidden px-4 py-3 text-slate-500 xl:table-cell">{c.updatedAt.toLocaleDateString("es-AR")}</td>
                    <td className="px-4 py-3 text-slate-500">{c.createdAt.toLocaleDateString("es-AR")}</td>
                  </SelectableRow>
                ))}
              </tbody>
            </table>
          </Card>
        </RecordSelection>
      )}
    </div>
  );
}
