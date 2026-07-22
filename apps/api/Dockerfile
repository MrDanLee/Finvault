# syntax=docker/dockerfile:1
# Dockerfile multi-stage para la API (Fastify).
# Construido desde la raíz del monorepo: docker build -f apps/api/Dockerfile .

# ---- Stage 1: dependencias completas (para compilar) ----
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/
RUN npm ci

# ---- Stage 2: build (compila TS → dist) ----
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build --workspace=@finvault/shared
RUN npx prisma generate --schema=apps/api/prisma/schema.prisma
RUN npm run build --workspace=@finvault/api

# ---- Stage 3: solo dependencias de producción ----
FROM node:20-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/
ENV HUSKY=0
RUN npm ci --omit=dev
# Genera el cliente Prisma contra las deps de producción.
COPY apps/api/prisma ./apps/api/prisma
RUN npx prisma generate --schema=apps/api/prisma/schema.prisma

# ---- Stage 4: runtime (imagen mínima) ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# tini como init: reenvía señales (SIGTERM) para un apagado limpio.
RUN apk add --no-cache tini wget \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 fastify
COPY --from=prod-deps --chown=fastify:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=fastify:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=fastify:nodejs /app/apps/api/package.json ./apps/api/
COPY --from=build --chown=fastify:nodejs /app/apps/api/prisma ./apps/api/prisma
USER fastify
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/health || exit 1
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "apps/api/dist/server.js"]
