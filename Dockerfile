FROM node:24-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && pnpm prune --prod

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production DATABASE_PATH=/app/data/gro.db BODY_SIZE_LIMIT=210M PORT=4760
COPY --from=build /app/build build
COPY --from=build /app/node_modules node_modules
COPY package.json .
# Run as the image's ordinary user (uid 1000), not root, so the database files in the data folder belong to
# a normal user on the host and can be backed up or moved without sudo.
RUN mkdir -p /app/data && chown node:node /app/data
USER node
VOLUME /app/data
EXPOSE 4760
# So `docker compose ps` says healthy or unhealthy (release review, nice to have).
HEALTHCHECK --interval=1m --timeout=5s --start-period=20s CMD ["node", "-e", "fetch('http://localhost:4760/api/dashboards').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "build"]
