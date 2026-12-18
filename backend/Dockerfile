FROM node:20-alpine

WORKDIR /app

# Manifests first so the dependency layer stays cached
COPY package*.json ./
RUN npm ci --omit=dev

# Schema must exist before the Prisma client can be generated
COPY prisma ./prisma
RUN npx prisma generate

COPY . .

EXPOSE 4000

# Apply migrations and seed before starting, so a fresh clone works
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && node src/server.js"]
