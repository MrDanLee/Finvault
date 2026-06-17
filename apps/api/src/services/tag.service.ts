import type { PrismaClient, Tag } from '@prisma/client';
import { NotFoundError } from './account.service.js';
import type { CreateTagInput } from '../schemas/tag.js';

export interface TagDTO {
  id: string;
  name: string;
  color: string | null;
}

export function toTagDTO(tag: Tag): TagDTO {
  return { id: tag.id, name: tag.name, color: tag.color };
}

export class DuplicateTagError extends Error {
  constructor() {
    super('Ya existe una etiqueta con ese nombre');
    this.name = 'DuplicateTagError';
  }
}

export function listTags(prisma: PrismaClient, userId: string): Promise<Tag[]> {
  return prisma.tag.findMany({ where: { userId }, orderBy: { name: 'asc' } });
}

export async function createTag(
  prisma: PrismaClient,
  userId: string,
  input: CreateTagInput,
): Promise<Tag> {
  const existing = await prisma.tag.findUnique({
    where: { userId_name: { userId, name: input.name } },
  });
  if (existing) {
    throw new DuplicateTagError();
  }
  return prisma.tag.create({
    data: { userId, name: input.name, color: input.color ?? null },
  });
}

export async function deleteTag(prisma: PrismaClient, userId: string, id: string): Promise<void> {
  const tag = await prisma.tag.findFirst({ where: { id, userId } });
  if (!tag) {
    throw new NotFoundError('Etiqueta no encontrada');
  }
  await prisma.tag.delete({ where: { id } });
}

/**
 * Reemplaza el conjunto de etiquetas de una transacción.
 * Verifica que tanto la transacción como las etiquetas pertenecen al usuario.
 */
export async function setTransactionTags(
  prisma: PrismaClient,
  userId: string,
  transactionId: string,
  tagIds: string[],
): Promise<TagDTO[]> {
  const tx = await prisma.transaction.findFirst({ where: { id: transactionId, userId } });
  if (!tx) {
    throw new NotFoundError('Transacción no encontrada');
  }

  const owned = await prisma.tag.findMany({ where: { id: { in: tagIds }, userId } });
  if (owned.length !== tagIds.length) {
    throw new NotFoundError('Alguna etiqueta no existe o no es tuya');
  }

  await prisma.$transaction([
    prisma.transactionTag.deleteMany({ where: { transactionId } }),
    prisma.transactionTag.createMany({
      data: tagIds.map((tagId) => ({ transactionId, tagId })),
    }),
  ]);

  return owned.map(toTagDTO);
}
