# Design Lifecycle Engine: container image (Node server build).
# The Lovable config builds for Cloudflare by default; NITRO_PRESET switches it to a Node server.
FROM oven/bun:1.4-slim AS build
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile
COPY . .
ENV VITE_SERVICE_MODE=remote
RUN NITRO_PRESET=node-server bun run build

FROM node:22-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8000
WORKDIR /app
COPY --from=build --chown=65534:65534 /app/.output ./.output
USER 65534:65534
EXPOSE 8000
CMD ["node", ".output/server/index.mjs"]
