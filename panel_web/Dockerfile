# ControlTSR — panel web + API (Next.js) en Docker.
# Las variables NEXT_PUBLIC_* se incrustan al compilar: el .env.local entra al
# build como "secret" (no queda en ninguna capa de la imagen) y en ejecución
# se pasa con env_file desde docker-compose.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN --mount=type=secret,id=env_local,target=/app/.env.local \
    npm run build && rm -f .next/standalone/.env*

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
EXPOSE 3000
CMD ["node", "server.js"]
