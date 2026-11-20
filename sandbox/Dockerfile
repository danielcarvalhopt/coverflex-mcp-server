FROM node:24-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54 AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY src ./src
RUN npm run build && npm prune --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:24-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54
ARG COVERFLEX_BUILD_REVISION=unversioned
LABEL org.opencontainers.image.revision=$COVERFLEX_BUILD_REVISION
ENV COVERFLEX_BUILD_REVISION=$COVERFLEX_BUILD_REVISION
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY docs ./docs
COPY sandbox/*.mjs ./sandbox/
COPY scripts/validate-live.mjs ./scripts/
RUN install -d -m 0700 -o node -g node /run/coverflex-relay /state
USER node
CMD ["node", "sandbox/worker.mjs"]
