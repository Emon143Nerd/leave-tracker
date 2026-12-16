# Stage: runtime image for the Leave Tracker API
FROM node:20-alpine

# All subsequent commands run from here, inside the image
WORKDIR /app

# Copy only the manifests first so this layer is cached
# and dependencies are not reinstalled on every code change
COPY package*.json ./

# ci installs exactly what package-lock.json pins; omit-dev skips nodemon
RUN npm ci --omit=dev

# Now copy the source (filtered by .dockerignore)
COPY . .

# Documentation only - publishing happens in docker-compose
EXPOSE 4000

CMD ["node", "src/server.js"]
