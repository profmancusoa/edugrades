# Si compila sul PC, con la sua architettura: è veloce e non serve un emulatore ARM.
FROM --platform=$BUILDPLATFORM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
# Gli script servirebbero solo a ricompilare SQLite, che contiene già i binari pronti
# per ogni architettura: per questo node_modules va bene anche sul Raspberry.
RUN npm ci --ignore-scripts --no-fund --no-audit
COPY . .
RUN DATABASE_URL=:memory: npm run build \
	&& npm prune --omit=dev --ignore-scripts --no-fund --no-audit \
	&& mkdir /dati

# Immagine finale, per il Raspberry. Solo COPY: qui non si può eseguire nulla.
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8088 DATABASE_URL=/dati/edugrades.db
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY drizzle ./drizzle
COPY scripts/togli-password.js ./scripts/
COPY --from=build --chown=node:node /dati /dati
USER node
EXPOSE 8088
HEALTHCHECK --interval=1m --timeout=5s --start-period=15s \
	CMD ["node", "-e", "fetch('http://127.0.0.1:8088/accesso').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "build"]
