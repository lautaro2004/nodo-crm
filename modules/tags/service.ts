import { prisma } from "@/lib/prisma";
import type { TagSummary } from "@/lib/tag-colors";

export type TaggableType = "lead" | "contact" | "company" | "opportunity" | "task";

export async function createTag(businessId: string, data: { name: string; color?: string | null }) {
  return prisma.tag.create({ data: { businessId, name: data.name, color: data.color ?? null } });
}

export async function listTags(businessId: string) {
  return prisma.tag.findMany({ where: { businessId }, orderBy: { name: "asc" } });
}

export async function deleteTag(businessId: string, id: string) {
  const result = await prisma.tag.deleteMany({ where: { id, businessId } });
  return result.count > 0;
}

// assignTag valida que el Tag pertenezca al mismo businessId ANTES de
// crear la asociación — evita que alguien etiquete una entidad propia con
// un tagId robado/adivinado de otro Workspace.
export async function assignTag(businessId: string, tagId: string, entityType: TaggableType, entityId: string) {
  const tag = await prisma.tag.findFirst({ where: { id: tagId, businessId } });
  if (!tag) return null;

  return prisma.entityTag.upsert({
    where: { tagId_entityType_entityId: { tagId, entityType, entityId } },
    create: { businessId, tagId, entityType, entityId },
    update: {},
  });
}

export async function unassignTag(businessId: string, tagId: string, entityType: TaggableType, entityId: string) {
  const result = await prisma.entityTag.deleteMany({ where: { businessId, tagId, entityType, entityId } });
  return result.count > 0;
}

export async function listTagsForEntity(businessId: string, entityType: TaggableType, entityId: string) {
  const links = await prisma.entityTag.findMany({
    where: { businessId, entityType, entityId },
    include: { tag: true },
  });
  return links.map((l) => l.tag);
}

export async function listEntityIdsForTag(businessId: string, tagId: string, entityType: TaggableType) {
  const links = await prisma.entityTag.findMany({ where: { businessId, tagId, entityType }, select: { entityId: true } });
  return links.map((l) => l.entityId);
}

// Etiquetas de muchos registros de un mismo tipo en una sola consulta (para
// las listas y el Kanban). Acotado al negocio; id -> etiquetas por nombre.
export async function listTagsForEntities(businessId: string, entityType: TaggableType, entityIds: string[]) {
  const byEntity = new Map<string, TagSummary[]>();
  const CHUNK = 5000;
  for (let i = 0; i < entityIds.length; i += CHUNK) {
    const links = await prisma.entityTag.findMany({
      where: { businessId, entityType, entityId: { in: entityIds.slice(i, i + CHUNK) } },
      select: { entityId: true, tag: { select: { id: true, name: true, color: true } } },
    });
    for (const l of links) {
      const list = byEntity.get(l.entityId);
      if (list) list.push(l.tag);
      else byEntity.set(l.entityId, [l.tag]);
    }
  }
  for (const list of byEntity.values()) list.sort((a, b) => a.name.localeCompare(b.name, "es"));
  return byEntity;
}

// Agrega o quita varias etiquetas a varios registros a la vez. Valida que TODAS
// las etiquetas sean de este negocio antes de tocar nada (devuelve null si no).
// Agregar es idempotente: lo que ya estaba etiquetado no se duplica.
export async function bulkSetTags(
  businessId: string,
  tagIds: string[],
  entityType: TaggableType,
  entityIds: string[],
  mode: "add" | "remove"
) {
  const uniqueTags = Array.from(new Set(tagIds));
  const uniqueIds = Array.from(new Set(entityIds));
  const found = await prisma.tag.findMany({ where: { id: { in: uniqueTags }, businessId }, select: { id: true } });
  if (found.length !== uniqueTags.length) return null;

  if (mode === "add") {
    await prisma.entityTag.createMany({
      data: found.flatMap((t) => uniqueIds.map((entityId) => ({ businessId, tagId: t.id, entityType, entityId }))),
      skipDuplicates: true,
    });
  } else {
    await prisma.entityTag.deleteMany({ where: { businessId, entityType, entityId: { in: uniqueIds }, tagId: { in: uniqueTags } } });
  }
  return { tags: found.length, records: uniqueIds.length };
}
