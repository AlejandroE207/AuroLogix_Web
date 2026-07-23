# syntax=docker/dockerfile:1

# ---------- Stage 1: build ----------
FROM node:22-alpine AS build
WORKDIR /app

# Install deps first so this layer is cached unless package*.json changes
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build -- --configuration production

# ---------- Stage 2: runtime ----------
FROM nginx:1.27-alpine AS runtime

# Nginx SPA config (routing fallback, gzip, cache headers, optional API proxy)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Static build output (Angular's new application builder outputs to dist/<project>/browser)
COPY --from=build /app/dist/aurologix-wms/browser /usr/share/nginx/html

# Entrypoint that renders assets/env.js from env.template.js using $API_URL at container start
COPY docker-entrypoint.sh /docker-entrypoint.d/30-aurologix-env.sh
RUN chmod +x /docker-entrypoint.d/30-aurologix-env.sh

ENV API_URL=http://127.0.0.1:8000

EXPOSE 80

# The official nginx image already runs everything in /docker-entrypoint.d/
# before starting nginx, so no CMD override is needed.
