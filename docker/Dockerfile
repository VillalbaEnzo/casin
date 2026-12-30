# Une image par service : --target web | api | game
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-bookworm-slim AS node
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./

# Comptes, progression, connexion Google. Seul service à toucher la base.
FROM node AS api
COPY --from=deps /app/node_modules ./node_modules
COPY server/*.js ./server/
COPY public/js/engine/progress.js ./public/js/engine/
RUN mkdir /data && chown node:node /data
ENV PORT=3001 CASIN_DB=/data/casin.db
USER node
CMD ["node", "server/api.js"]

# Tables multijoueur. Réutilise les règles et les questions du navigateur.
FROM node AS game
COPY --from=deps /app/node_modules/ws ./node_modules/ws
COPY server/game ./server/game
COPY public/js ./public/js
ENV PORT=3002
USER node
CMD ["node", "server/game/index.js"]

# Pages statiques et aiguillage vers les deux autres services.
FROM nginx:1.28-alpine AS web
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY public /usr/share/nginx/html
