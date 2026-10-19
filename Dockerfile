# syntax=docker/dockerfile:1
FROM oven/bun:1.3.14 AS dependencies
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM dependencies AS build
COPY frontend ./frontend
COPY backend ./backend
COPY api ./api
COPY scripts ./scripts
COPY tsconfig.json vitest.config.ts ./
# Only public browser configuration is accepted as build arguments.
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_APP_ID
ARG VITE_FIREBASE_MESSAGING_SENDER_ID
ARG VITE_FIREBASE_VAPID_KEY
ENV VITE_API_BASE_URL=/api/v1
RUN bun run build

FROM oven/bun:1.3.14 AS production-dependencies
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

FROM oven/bun:1.3.14-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 APP_ENV=production
COPY --from=production-dependencies --chown=bun:bun /app/node_modules ./node_modules
COPY --from=build --chown=bun:bun /app/dist ./dist
COPY --chown=bun:bun backend/src ./backend/src
COPY --chown=bun:bun package.json ./
USER bun
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD bun -e 'const r = await fetch("http://127.0.0.1:8787/api/v1/health"); process.exit(r.ok ? 0 : 1)'
CMD ["bun", "--no-env-file", "backend/src/server.ts"]
