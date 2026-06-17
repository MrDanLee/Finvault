import type { PrismaClient } from '@prisma/client';
import { createBatchLoader, type BatchLoader } from './dataloader.js';

/**
 * Loader de nombres de categoría por id. Crea uno NUEVO por petición (su caché
 * no debe sobrevivir entre peticiones para no servir datos obsoletos).
 */
export function createCategoryNameLoader(prisma: PrismaClient): BatchLoader<string, string> {
  return createBatchLoader<string, string>(async (ids) => {
    const categories = await prisma.category.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    return new Map(categories.map((c) => [c.id, c.name]));
  });
}
