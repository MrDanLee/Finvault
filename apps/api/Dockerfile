# syntax=docker/dockerfile:1
# Dockerfile multi-stage para la API (Fastify).
# Construido desde la raíz del monorepo: docker build -f apps/api/Dockerfile .

# ---- Stage 1: dependencias ----
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/
RUN npm ci

# ---- Stage 2: build ----
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate --schema=apps/api/prisma/schema.prisma || true
RUN npm run build --workspace=@finvault/api

# ---- Stage 3: runtime ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 fastify
COPY --from=build --chown=fastify:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=fastify:nodejs /app/apps/api/package.json ./apps/api/
COPY --from=build --chown=fastify:nodejs /app/node_modules ./node_modules
USER fastify
EXPOSE 3001
CMD ["node", "apps/api/dist/server.js"]
