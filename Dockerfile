# Umbra runtime image.
#
# The server is built into one file, so the runtime layer carries that, the
# interface and the one native library, not a node_modules tree. The build stays a single
# image: one application, one container.

# Pinned by digest as well as tag: a tag moves, and the image that passed the
# pipeline is the one that should be rebuilt. Bump both together.
ARG NODE_IMAGE=node:24-alpine@sha256:06d7adf3e0ef61a13f1d28682726366f97a15aa1888c934d3ecec86c33918b53

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Development: source is bind mounted, Vite watches it. Never deployed.
FROM ${NODE_IMAGE} AS dev
WORKDIR /app
ENV NODE_ENV=development
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--host"]

FROM ${NODE_IMAGE} AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The build fails, and no image is pushed, if Drizzle reached the browser bundle.
RUN npm run build && npm run check:bundle

FROM ${NODE_IMAGE} AS runner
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
CMD ["node", "--enable-source-maps", "dist/server/main.js"]
