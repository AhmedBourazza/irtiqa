# API Irtiqa — image Cloud Run (contexte de build = racine du monorepo).
FROM node:22-slim AS build
WORKDIR /repo
RUN corepack enable
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc tsconfig.base.json turbo.json ./
COPY packages ./packages
COPY apps/api ./apps/api
RUN pnpm install --frozen-lockfile --filter @irtiqa/api... \
 && pnpm --filter @irtiqa/api... build \
 && pnpm --filter @irtiqa/api deploy --prod --legacy /out

FROM node:22-slim
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY --from=build /out ./
COPY --from=build /repo/packages/ai/prompts ./node_modules/@irtiqa/ai/prompts
USER node
EXPOSE 8080
CMD ["node", "dist/main.js"]
