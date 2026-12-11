# syntax=docker/dockerfile:1
#
# Astrophage (frontend) image. Same three-stage idea as the backend.
#
# Build this on a machine with plenty of RAM (your PC or CI). The build script
# allows Node up to 8 GB, which a small server cannot provide. The person
# self-hosting never builds; they only pull the finished image.

# ── Stage 1: deps ────────────────────────────────────────────────────────────
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --network-timeout 600000

# ── Stage 2: build ───────────────────────────────────────────────────────────
FROM deps AS build
COPY . .
# NEXT_PUBLIC_* values are written into the JavaScript at build time and cannot
# be changed later. "/" means "call the API on the same address the page was
# loaded from". The Caddy proxy then sends /api/* to the backend. That is what
# lets one image work on any domain or IP without rebuilding.
ARG NEXT_PUBLIC_API_URL=/
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
# Tells next.config.ts to produce the small "standalone" server bundle.
ENV DOCKER_BUILD=1
ENV NEXT_TELEMETRY_DISABLED=1
RUN yarn build

# ── Stage 3: runtime ─────────────────────────────────────────────────────────
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Standalone output: a minimal server.js plus only the node_modules it uses.
# Static assets and public/ (PDF fonts live there) are copied separately.
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/login" > /dev/null || exit 1

CMD ["node", "server.js"]
