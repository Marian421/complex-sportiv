# Stage 1 installs, stage 2 runs: npm's cache never reaches the final image.
FROM node:26-alpine AS dependencies
WORKDIR /app
# Dependencies first: this layer is reused until package-lock.json changes
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
# The app can only write here. Its own code belongs to root and is read-only.
RUN mkdir -p uploads/fields && chown -R node:node uploads
USER node
EXPOSE 5000 9100
CMD ["node", "server.js"]
