import fp from 'fastify-plugin';
import oauth2 from '@fastify/oauth2';
import type { FastifyInstance, FastifyReply } from 'fastify';

/**
 * El paquete usa `export =`, por lo que el import por defecto se tipa como el
 * namespace y no expone las constantes de proveedor. Las leemos con un cast
 * tipado a `ProviderConfiguration`.
 */
const oauthConfigs = oauth2 as unknown as Record<
  'GOOGLE_CONFIGURATION' | 'GITHUB_CONFIGURATION',
  oauth2.ProviderConfiguration
>;
import { upsertOAuthUser, type OAuthProfile } from '../services/oauth.service.js';
import { issueRefreshToken } from '../services/token.service.js';
import { setRefreshCookie } from './auth.js';

/** Perfil de Google (campos del endpoint userinfo v3). */
interface GoogleUserInfo {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}

async function fetchGoogleProfile(accessToken: string): Promise<OAuthProfile> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('No se pudo obtener el perfil de Google');
  }
  const data = (await res.json()) as GoogleUserInfo;
  return {
    provider: 'GOOGLE',
    providerAccountId: data.sub,
    email: data.email,
    name: data.name ?? null,
    avatarUrl: data.picture ?? null,
  };
}

/** Perfil de GitHub (endpoints /user y /user/emails). */
interface GitHubUser {
  id: number;
  name?: string | null;
  login: string;
  avatar_url?: string;
}
interface GitHubEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}

async function fetchGithubProfile(accessToken: string): Promise<OAuthProfile> {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'User-Agent': 'FinVault',
    Accept: 'application/vnd.github+json',
  };

  const userRes = await fetch('https://api.github.com/user', { headers });
  if (!userRes.ok) {
    throw new Error('No se pudo obtener el perfil de GitHub');
  }
  const user = (await userRes.json()) as GitHubUser;

  // El email puede ser privado: lo pedimos al endpoint de emails.
  const emailsRes = await fetch('https://api.github.com/user/emails', { headers });
  const emails = emailsRes.ok ? ((await emailsRes.json()) as GitHubEmail[]) : [];
  const primary = emails.find((e) => e.primary && e.verified) ?? emails[0];
  const email = primary?.email;
  if (!email) {
    throw new Error('GitHub no proporcionó un email verificado');
  }

  return {
    provider: 'GITHUB',
    providerAccountId: String(user.id),
    email,
    name: user.name ?? user.login,
    avatarUrl: user.avatar_url ?? null,
  };
}

/**
 * Tras el callback del proveedor: emite un refresh token (cookie httpOnly) y
 * redirige a la web. La web obtiene el access token llamando a /auth/refresh.
 */
async function completeOAuthLogin(
  fastify: FastifyInstance,
  profile: OAuthProfile,
  reqInfo: { userAgent?: string | undefined; ip?: string | undefined },
  reply: FastifyReply,
): Promise<void> {
  const user = await upsertOAuthUser(fastify.prisma, profile);
  const refresh = await issueRefreshToken(fastify.prisma, fastify.env, user.id, reqInfo);
  setRefreshCookie(reply, refresh.token, refresh.expiresAt);
  await reply.redirect(`${fastify.env.WEB_URL}/auth/callback`);
}

/**
 * Registra los proveedores OAuth disponibles según las credenciales presentes.
 * Cada proveedor se activa solo si tiene su client id y secret configurados.
 */
export const oauthPlugin = fp(async (fastify) => {
  const { env } = fastify;

  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    await fastify.register(oauth2, {
      name: 'googleOAuth2',
      scope: ['profile', 'email'],
      credentials: {
        client: { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET },
        auth: oauthConfigs.GOOGLE_CONFIGURATION,
      },
      startRedirectPath: '/auth/oauth/google',
      callbackUri: `${env.API_URL}/auth/oauth/google/callback`,
    });

    fastify.get('/auth/oauth/google/callback', async (request, reply) => {
      const { token } =
        await fastify.googleOAuth2!.getAccessTokenFromAuthorizationCodeFlow(request);
      const profile = await fetchGoogleProfile(token.access_token);
      await completeOAuthLogin(
        fastify,
        profile,
        { userAgent: request.headers['user-agent'], ip: request.ip },
        reply,
      );
    });

    fastify.log.info('OAuth Google habilitado');
  }

  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    await fastify.register(oauth2, {
      name: 'githubOAuth2',
      scope: ['read:user', 'user:email'],
      credentials: {
        client: { id: env.GITHUB_CLIENT_ID, secret: env.GITHUB_CLIENT_SECRET },
        auth: oauthConfigs.GITHUB_CONFIGURATION,
      },
      startRedirectPath: '/auth/oauth/github',
      callbackUri: `${env.API_URL}/auth/oauth/github/callback`,
    });

    fastify.get('/auth/oauth/github/callback', async (request, reply) => {
      const { token } =
        await fastify.githubOAuth2!.getAccessTokenFromAuthorizationCodeFlow(request);
      const profile = await fetchGithubProfile(token.access_token);
      await completeOAuthLogin(
        fastify,
        profile,
        { userAgent: request.headers['user-agent'], ip: request.ip },
        reply,
      );
    });

    fastify.log.info('OAuth GitHub habilitado');
  }
});
