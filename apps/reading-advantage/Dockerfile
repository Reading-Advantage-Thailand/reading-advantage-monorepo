# syntax=docker/dockerfile:1

# The Reading Advantage review image. The build context is the monorepo root so the
# standalone trace can follow shared workspace packages, as the Storytime image does.
FROM node:22-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV pnpm_config_fetch_retries=5
ENV pnpm_config_fetch_timeout=300000
ENV pnpm_config_network_concurrency=16
ENV pnpm_config_store_dir=/pnpm/store
ENV pnpm_config_cache_dir=/pnpm/cache
ENV PUPPETEER_SKIP_DOWNLOAD=true
RUN corepack enable && corepack prepare pnpm@11.8.0 --activate
WORKDIR /app

FROM base AS pruner
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .pnpmfile.cjs ./
COPY apps ./apps
COPY packages ./packages
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store --mount=type=cache,id=pnpm-cache,target=/pnpm/cache pnpm dlx turbo@2.9.18 prune reading-advantage --docker

FROM base AS deps
COPY --from=pruner /app/out/json/ ./
COPY --from=pruner /app/.pnpmfile.cjs ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store --mount=type=cache,id=pnpm-cache,target=/pnpm/cache pnpm install --frozen-lockfile

FROM deps AS builder
ENV NODE_ENV=production
ARG NEXT_PUBLIC_BASE_URL
ENV NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL
COPY --from=pruner /app/out/full/ ./
RUN pnpm turbo run build --filter=reading-advantage

FROM node:22-alpine AS runner
ENV HOSTNAME=0.0.0.0
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=8080
WORKDIR /app
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
# The audio step of article generation runs ffmpeg and ffprobe (packages/utils/src/ffmpeg-process.ts).
RUN apk add --no-cache ffmpeg
COPY --from=builder --chown=nextjs:nodejs /app/apps/reading-advantage/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/reading-advantage/.next/static ./apps/reading-advantage/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/reading-advantage/public ./apps/reading-advantage/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/reading-advantage/docker-entrypoint.sh ./docker-entrypoint.sh
USER nextjs
EXPOSE 8080
ENTRYPOINT ["/bin/sh", "./docker-entrypoint.sh"]
CMD ["node", "apps/reading-advantage/server.js"]
