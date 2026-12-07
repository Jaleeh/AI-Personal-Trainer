# Build context is the repository root, because pnpm resolves the workspace lockfile from there.
FROM node:24-slim AS build
RUN corepack enable
WORKDIR /repo

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/app-api/package.json apps/app-api/
RUN pnpm install --frozen-lockfile --filter app-api...

COPY apps/app-api apps/app-api
RUN pnpm --filter app-api build \
  && pnpm --filter app-api deploy --legacy --prod /out

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out .
USER node
EXPOSE 8000
CMD ["node", "dist/main.js"]
