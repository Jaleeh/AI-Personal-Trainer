# Build context is the repository root, because pnpm resolves the workspace lockfile from there.
FROM node:24-slim AS build
RUN corepack enable
WORKDIR /repo

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter web...

COPY apps/web apps/web
RUN pnpm --filter web build

FROM nginxinc/nginx-unprivileged:1.31.7-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY apps/web/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --chmod=755 apps/web/docker/40-write-config.sh /docker-entrypoint.d/40-write-config.sh
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
# Only the two generated files are writable by nginx, so the start-up script can't change the app itself.
USER root
RUN touch /usr/share/nginx/html/config.json /etc/nginx/snippets/csp.conf \
  && chown nginx /usr/share/nginx/html/config.json /etc/nginx/snippets/csp.conf
USER nginx
EXPOSE 8080
