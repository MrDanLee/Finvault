import type { PrismaClient } from '@prisma/client';

/**
 * Categorización automática basada en reglas de palabras clave.
 *
 * Cuando el usuario no elige categoría, intentamos deducirla de la descripción:
 * "Uber" → Transporte, "Starbucks" → Comida, etc. Es una heurística simple pero
 * muy útil. Las reglas apuntan a los nombres de las categorías predefinidas.
 */
interface Rule {
  category: string;
  keywords: string[];
}

const RULES: Rule[] = [
  {
    category: 'Transporte',
    keywords: ['uber', 'cabify', 'taxi', 'metro', 'gasolina', 'parking', 'lyft'],
  },
  {
    category: 'Comida',
    keywords: ['restaurante', 'starbucks', 'mcdonald', 'cafe', 'super', 'mercado', 'pizza'],
  },
  {
    category: 'Salud',
    keywords: ['farmacia', 'hospital', 'clinica', 'doctor', 'medico', 'dentista'],
  },
  {
    category: 'Ocio',
    keywords: ['netflix', 'spotify', 'cine', 'steam', 'disney', 'hbo', 'videojuego'],
  },
  { category: 'Hogar', keywords: ['alquiler', 'renta', 'luz', 'agua', 'internet', 'ikea'] },
  { category: 'Salario', keywords: ['salario', 'nomina', 'sueldo', 'pago nomina'] },
];

/**
 * Devuelve el nombre de categoría sugerido para una descripción, o null.
 * Función pura: fácil de testear sin base de datos.
 */
export function matchCategoryName(description: string): string | null {
  const text = description.toLowerCase();
  for (const rule of RULES) {
    if (rule.keywords.some((kw) => text.includes(kw))) {
      return rule.category;
    }
  }
  return null;
}

/**
 * Sugiere el id de una categoría (propia o predefinida) para la descripción.
 * Devuelve null si ninguna regla coincide o no existe la categoría.
 */
export async function suggestCategoryId(
  prisma: PrismaClient,
  userId: string,
  description: string,
): Promise<string | null> {
  const name = matchCategoryName(description);
  if (!name) return null;

  const category = await prisma.category.findFirst({
    where: { name, OR: [{ userId }, { userId: null, isDefault: true }] },
    orderBy: { userId: 'desc' }, // prioriza la categoría propia del usuario
  });
  return category?.id ?? null;
}
