import type { OAuthProvider, PrismaClient, User } from '@prisma/client';

export interface OAuthProfile {
  provider: OAuthProvider;
  providerAccountId: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
}

/**
 * Resuelve (o crea) el usuario asociado a un perfil OAuth.
 *
 * Estrategia:
 *  1. Si ya existe la cuenta OAuth → devolver su usuario.
 *  2. Si existe un usuario con ese email → vincular la cuenta OAuth (login social
 *     sobre una cuenta ya registrada).
 *  3. Si no → crear un usuario nuevo (emailVerified = true, lo verificó el
 *     proveedor) y su cuenta OAuth.
 */
export async function upsertOAuthUser(prisma: PrismaClient, profile: OAuthProfile): Promise<User> {
  const existingAccount = await prisma.oAuthAccount.findUnique({
    where: {
      provider_providerAccountId: {
        provider: profile.provider,
        providerAccountId: profile.providerAccountId,
      },
    },
    include: { user: true },
  });

  if (existingAccount) {
    return existingAccount.user;
  }

  const existingUser = await prisma.user.findUnique({ where: { email: profile.email } });

  if (existingUser) {
    await prisma.oAuthAccount.create({
      data: {
        userId: existingUser.id,
        provider: profile.provider,
        providerAccountId: profile.providerAccountId,
      },
    });
    return existingUser;
  }

  return prisma.user.create({
    data: {
      email: profile.email,
      name: profile.name ?? null,
      avatarUrl: profile.avatarUrl ?? null,
      emailVerified: true,
      oauthAccounts: {
        create: {
          provider: profile.provider,
          providerAccountId: profile.providerAccountId,
        },
      },
    },
  });
}
