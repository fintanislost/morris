FROM node:22-slim AS base
RUN corepack enable pnpm

WORKDIR /app

# Install dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# Copy source and build
COPY . .
RUN pnpm build

# Seed default database
RUN pnpm db:seed

EXPOSE 3000
ENV NODE_ENV=production
ENV DATABASE_URL=./data/morris.db

CMD ["pnpm", "start"]
