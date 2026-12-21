FROM node:24.16.0-bookworm-slim AS build
WORKDIR /work
COPY package*.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY scripts/ scripts/
COPY .scratch/engine-cache/ .scratch/engine-cache/
COPY docs/design/ docs/design/
COPY puzzles.json .
COPY web/ web/
RUN npm run build && rm dist/.chesscape-build && chmod -R a+rX dist

FROM nginx:1.28.0-alpine
RUN rm -rf /usr/share/nginx/html/*
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /work/dist/ /usr/share/nginx/html/
