FROM node:22-alpine AS build
WORKDIR /app

# Enable pnpm via corepack
RUN corepack enable

# Copy workspace manifests first for layer caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY shell-app/package.json shell-app/
COPY catalog-mfe/package.json catalog-mfe/
COPY cart-mfe/package.json cart-mfe/
COPY orders-mfe/package.json orders-mfe/

RUN pnpm install --frozen-lockfile

# Copy source files
COPY . .

# Build-time args read by Vite and shell-app/src/lib/firebase.ts
ARG VITE_BASE_PATH=/
ARG VITE_CATALOG_REMOTE=http://localhost:5171/assets/remoteEntry.js
ARG VITE_CART_REMOTE=http://localhost:5172/assets/remoteEntry.js
ARG VITE_ORDERS_REMOTE=http://localhost:5173/assets/remoteEntry.js
ARG VITE_API_BASE_URL=http://localhost:8080
ARG VITE_FIREBASE_API_KEY=""
ARG VITE_FIREBASE_AUTH_DOMAIN=""
ARG VITE_FIREBASE_PROJECT_ID=""
ARG VITE_FIREBASE_STORAGE_BUCKET=""
ARG VITE_FIREBASE_MESSAGING_SENDER_ID=""
ARG VITE_FIREBASE_APP_ID=""

ENV VITE_BASE_PATH=$VITE_BASE_PATH \
    VITE_CATALOG_REMOTE=$VITE_CATALOG_REMOTE \
    VITE_CART_REMOTE=$VITE_CART_REMOTE \
    VITE_ORDERS_REMOTE=$VITE_ORDERS_REMOTE \
    VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_FIREBASE_API_KEY=$VITE_FIREBASE_API_KEY \
    VITE_FIREBASE_AUTH_DOMAIN=$VITE_FIREBASE_AUTH_DOMAIN \
    VITE_FIREBASE_PROJECT_ID=$VITE_FIREBASE_PROJECT_ID \
    VITE_FIREBASE_STORAGE_BUCKET=$VITE_FIREBASE_STORAGE_BUCKET \
    VITE_FIREBASE_MESSAGING_SENDER_ID=$VITE_FIREBASE_MESSAGING_SENDER_ID \
    VITE_FIREBASE_APP_ID=$VITE_FIREBASE_APP_ID

# Build remotes first, then shell-app
RUN pnpm build:all

# Assemble combined static output matching your MFE base paths
RUN mkdir -p /app/dist-pages/mfe/catalog /app/dist-pages/mfe/cart /app/dist-pages/mfe/orders && \
    cp -r shell-app/dist/* /app/dist-pages/ && \
    cp -r catalog-mfe/dist/* /app/dist-pages/mfe/catalog/ && \
    cp -r cart-mfe/dist/* /app/dist-pages/mfe/cart/ && \
    cp -r orders-mfe/dist/* /app/dist-pages/mfe/orders/ && \
    cp shell-app/dist/index.html /app/dist-pages/404.html && \
    touch /app/dist-pages/.nojekyll

# Export-only stage for GitHub Pages artifact extraction
FROM scratch AS pages-export
COPY --from=build /app/dist-pages/ /

# Runtime stage for running the frontend with Docker + Nginx
FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist-pages/ /usr/share/nginx/html/
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
