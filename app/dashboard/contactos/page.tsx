import Link from "next/link";

import { resolveWorkspaceContext } from "@/lib/workspace";
import { listContacts } from "@/modules/contacts/service";
import { listWorkspaceMembers } from "@/modules/business/members";
import { listTagsForEntities } from "@/modules/tags/service";
import { TagChips } from "@/components/tags/tag-chips";
import { PageHeader, Card, Button, EmptyState } from "@/components/ui/primitives";
import { SearchFilterBar } from "@/components/dashboard/search-filter-bar";
import { can, resolveAccess, scopeWhere } from "@/modules/access/service";
import { getRestorableListParams } from "@/lib/views/remember";
import { ListPreferenceSync } from "@/components/views/list-preference-sync";
import { NoAccess } from "@/components/team/admin-only";
import { RECORD_NOUNS } from "@/lib/record-nouns";
import { RecordSelection, SelectAllHeader, SelectCell, SelectableRow } from "@/components/records/selection";

export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await resolveWorkspaceContext();
  if (ctx.status !== "ok") return null;

  const sp = await searchParams;
  const restore = await getRestorableListParams(ctx, "contact", sp);
  const access = await resolveAccess(ctx.businessId, ctx.userId, ctx.role);
  if (!can(access, "contact", "view")) return <NoAccess what="los contactos" />;
  const { q } = sp;
  const [contacts, members] = await Promise.all([listContacts(ctx.businessId, { search: q, scope: scopeWhere(access, "contact") }), listWorkspaceMembers(ctx.businessId)]);
  const ownerName = new Map(members.map((m) => [m.userId, m.name || m.email]));
  const tagMap = await listTagsForEntities(ctx.businessId, "contact", contacts.map((c) => c.id));

  return (
    <div>
      <PageHeader
        title="Contactos"
        actions={
          can(access, "contact", "create") ? (
            <Link href="/dashboard/contactos/nueva">
              <Button>Nuevo contacto</Button>
            </Link>
          ) : undefined
        }
      />

      <SearchFilterBar searchPlaceholder="Buscar por nombre, email o teléfono…" />
      <ListPreferenceSync entity="contact" restore={restore} />

      {contacts.length === 0 ? (
        <EmptyState
          title="Todavía no hay contactos cargados"
          action={
            <Link href="/dashboard/contactos/nueva">
              <Button>Nuevo contacto</Button>
            </Link>
          }
        />
      ) : (
        <RecordSelection entityType="contact" ids={contacts.map((c) => c.id)} noun={RECORD_NOUNS.contact} canDelete={can(access, "contact", "delete")} canEdit={can(access, "contact", "edit")}>
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  <SelectAllHeader plain />
                  <th className="px-4 py-3">Nombre</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Teléfono</th>
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">Etiquetas</th>
                  <th className="hidden px-4 py-3 lg:table-cell">Responsable</th>
                  <th className="hidden px-4 py-3 xl:table-cell">Creado</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((c) => (
                  <SelectableRow key={c.id} id={c.id} className="border-b border-slate-100/80 transition-colors last:border-0 hover:bg-slate-50/70">
                    <SelectCell id={c.id} label={c.name} />
                    <td className="px-4 py-3">
                      <Link href={`/dashboard/contactos/${c.id}`} className="font-medium text-slate-900 hover:underline">
                        {c.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{c.email ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{c.phone ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{c.company?.name ?? "—"}</td>
                    <td className="px-4 py-3">
                      {(tagMap.get(c.id) ?? []).length > 0 ? <TagChips tags={tagMap.get(c.id) ?? []} max={3} className="max-w-64" /> : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 lg:table-cell">{c.ownerId ? (ownerName.get(c.ownerId) ?? "—") : "Sin asignar"}</td>
                    <td className="hidden px-4 py-3 text-slate-500 xl:table-cell">{c.createdAt.toLocaleDateString("es-AR")}</td>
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
