# syntax=docker/dockerfile:1.7

###########################################################
# Dependencies
###########################################################

FROM node:20-alpine AS deps

WORKDIR /app

ENV HUSKY=0

COPY package*.json ./

COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

# Prisma schema
COPY apps/api/prisma ./apps/api/prisma

RUN npm ci

RUN npx prisma generate \
  --schema=apps/api/prisma/schema.prisma

###########################################################
# Build
###########################################################

FROM deps AS build

WORKDIR /app

COPY . .

RUN npm run build --workspace=@finvault/shared

RUN npm run build --workspace=@finvault/api

###########################################################
# Runtime
###########################################################

FROM node:20-alpine

WORKDIR /app

ARG GIT_SHA=development

LABEL org.opencontainers.image.title="FinVault API"
LABEL org.opencontainers.image.description="FinVault financial API built with Fastify"

RUN apk add --no-cache tini wget

RUN addgroup -S nodejs \
  && adduser -S fastify -G nodejs

ENV NODE_ENV=production
ENV GIT_SHA=$GIT_SHA

###########################################################
# node_modules
###########################################################

COPY --from=deps \
  /app/node_modules \
  ./node_modules

###########################################################
# root package
###########################################################

COPY --from=build \
  /app/package.json \
  ./package.json

###########################################################
# shared package
###########################################################

COPY --from=build \
  /app/packages/shared/package.json \
  ./packages/shared/package.json

COPY --from=build \
  /app/packages/shared/dist \
  ./packages/shared/dist

###########################################################
# api
###########################################################

COPY --from=build \
  /app/apps/api/package.json \
  ./apps/api/package.json

COPY --from=build \
  /app/apps/api/dist \
  ./apps/api/dist

COPY --from=build \
  /app/apps/api/prisma \
  ./apps/api/prisma  

###########################################################

USER fastify

EXPOSE 3001

HEALTHCHECK \
  --interval=30s \
  --timeout=3s \
  --start-period=10s \
  --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/health || exit 1

ENTRYPOINT ["/sbin/tini","--"]

CMD ["node","apps/api/dist/server.js"]
