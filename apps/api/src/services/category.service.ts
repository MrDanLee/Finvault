import type { Category, Prisma, PrismaClient } from '@prisma/client';
import type { Category as CategoryDTO } from '@finvault/shared';
import { NotFoundError } from './account.service.js';
import type { CreateCategoryInput, UpdateCategoryInput } from '../schemas/category.js';

export function toCategoryDTO(c: Category): CategoryDTO {
  return {
    id: c.id,
    userId: c.userId,
    name: c.name,
    icon: c.icon,
    color: c.color,
    type: c.type,
    parentId: c.parentId,
    isDefault: c.isDefault,
  };
}

/** Categorías visibles para el usuario: las predefinidas (sistema) y las suyas. */
export function listCategories(prisma: PrismaClient, userId: string): Promise<Category[]> {
  return prisma.category.findMany({
    where: { OR: [{ userId }, { userId: null, isDefault: true }] },
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
  });
}

export function createCategory(
  prisma: PrismaClient,
  userId: string,
  input: CreateCategoryInput,
): Promise<Category> {
  return prisma.category.create({
    data: {
      userId,
      name: input.name,
      type: input.type,
      icon: input.icon ?? null,
      color: input.color ?? null,
      parentId: input.parentId ?? null,
      isDefault: false,
    },
  });
}

/** Solo se pueden modificar las categorías propias, nunca las predefinidas. */
async function getOwnCategory(prisma: PrismaClient, userId: string, id: string): Promise<Category> {
  const cat = await prisma.category.findFirst({ where: { id, userId } });
  if (!cat) {
    throw new NotFoundError('Categoría no encontrada o no editable');
  }
  return cat;
}

export async function updateCategory(
  prisma: PrismaClient,
  userId: string,
  id: string,
  input: UpdateCategoryInput,
): Promise<Category> {
  await getOwnCategory(prisma, userId, id);
  const data: Prisma.CategoryUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.icon !== undefined) data.icon = input.icon;
  if (input.color !== undefined) data.color = input.color;
  if (input.parentId !== undefined) {
    data.parent = input.parentId ? { connect: { id: input.parentId } } : { disconnect: true };
  }
  return prisma.category.update({ where: { id }, data });
}

export async function deleteCategory(
  prisma: PrismaClient,
  userId: string,
  id: string,
): Promise<void> {
  await getOwnCategory(prisma, userId, id);
  await prisma.category.delete({ where: { id } });
}
