# syntax=docker/dockerfile:1

###############################################
# DEPENDENCIES
###############################################
FROM node:20-alpine AS deps

WORKDIR /app

RUN npm install -g npm@11.6.2

COPY package.json package-lock.json ./
COPY apps/web/package.json ./apps/web/
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

RUN npm ci

###############################################
# BUILD
###############################################
FROM node:20-alpine AS build

WORKDIR /app

RUN npm install -g npm@11.6.2

COPY --from=deps /app ./

COPY . .

# Compilar librería compartida
RUN npm run build --workspace=@finvault/shared

# Compilar Next.js
RUN npm run build --workspace=@finvault/web

###############################################
# RUNTIME
###############################################
FROM node:20-alpine AS runner

WORKDIR /app

LABEL org.opencontainers.image.title="FinVault Web"
LABEL org.opencontainers.image.description="FinVault financial web application built with Next.js"

RUN apk add --no-cache tini wget \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public

USER nextjs

EXPOSE 3000

ENTRYPOINT ["/sbin/tini","--"]

CMD ["node","apps/web/server.js"]
