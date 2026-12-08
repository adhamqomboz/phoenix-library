FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace=@phoenix/shared --workspace=@phoenix/web --include-workspace-root

COPY packages/shared packages/shared
COPY apps/web apps/web

ARG API_INTERNAL_URL=http://api:4000
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV API_INTERNAL_URL=$API_INTERNAL_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL

RUN npm run build -w @phoenix/web

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev --workspace=@phoenix/shared --workspace=@phoenix/web --include-workspace-root

COPY --from=builder /app/apps/web/.next apps/web/.next
COPY --from=builder /app/apps/web/public apps/web/public
COPY --from=builder /app/apps/web/next.config.ts apps/web/next.config.ts
COPY --from=builder /app/apps/web/package.json apps/web/package.json
COPY --from=builder /app/packages/shared packages/shared

WORKDIR /app/apps/web
EXPOSE 3000
CMD ["npm", "run", "start"]
