# Multi-stage Dockerfile for Healthcare API & Web
FROM node:20-alpine AS base
WORKDIR /app

# Copy root and package configuration
COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY apps/api/package*.json ./apps/api/
COPY apps/web/package*.json ./apps/web/
COPY prisma ./prisma/

RUN npm install

# Copy source code
COPY packages ./packages
COPY apps ./apps

# Generate Prisma Client and build
RUN npx prisma generate --schema=prisma/schema.prisma
RUN npm run build

# Backend Production Image
FROM node:20-alpine AS api
WORKDIR /app
COPY --from=base /app /app
EXPOSE 4000
CMD ["npm", "run", "start", "--workspace=apps/api"]
