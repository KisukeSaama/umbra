# Umbra runtime image.
#
# The server is built into one file, so the runtime layer carries that, the
# interface and the one native library, not a node_modules tree. The build stays a single
# image: one application, one container.

# Pinned by digest as well as tag: a tag moves, and the image that passed the
# pipeline is the one that should be rebuilt. Bump both together.
ARG BUN_IMAGE=oven/bun:1.5.0-alpine@sha256:7e147893b5d516a55e86dddb9e2613c9ff255533f43d88ae870f5fc86e897645

FROM ${BUN_IMAGE} AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Development: source is bind mounted, Vite watches it. Never deployed.
FROM ${BUN_IMAGE} AS dev
WORKDIR /app
ENV NODE_ENV=development
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3000
CMD ["bun", "run", "dev", "--host"]

FROM ${BUN_IMAGE} AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The build fails, and no image is pushed, if Drizzle reached the browser bundle.
RUN bun run build && bun run check:bundle

FROM ${BUN_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production     PORT=3000

# Runs unprivileged; the uid is fixed so a bind mount can be chowned to it.
RUN addgroup -g 10001 -S umbra && adduser -S -u 10001 -G umbra umbra

# sharp is native, so it is the one dependency the build leaves out.
COPY --from=deps --chown=umbra:umbra /app/node_modules/sharp ./node_modules/sharp
COPY --from=deps --chown=umbra:umbra /app/node_modules/@img ./node_modules/@img
COPY --from=deps --chown=umbra:umbra /app/node_modules/detect-libc ./node_modules/detect-libc
COPY --from=deps --chown=umbra:umbra /app/node_modules/semver ./node_modules/semver
COPY --from=builder --chown=umbra:umbra /app/package.json ./package.json
COPY --from=builder --chown=umbra:umbra /app/dist ./dist
# Applied at boot by src/lib/db/boot.ts.
COPY --from=builder --chown=umbra:umbra /app/drizzle ./drizzle
COPY --from=builder --chown=umbra:umbra /app/scripts ./scripts

USER umbra
EXPOSE 3000
CMD ["bun", "dist/server/main.js"]
