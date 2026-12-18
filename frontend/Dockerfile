# ---- Stage 1: build the static bundle ----
FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- Stage 2: serve it ----
# A separate stage means Node, Vite and every devDependency stay behind.
# The final image is nginx plus a folder of static files.
FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
