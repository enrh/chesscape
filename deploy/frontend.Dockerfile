FROM node:24.16.0-bookworm-slim AS build
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY docs/design/ /app/docs/design/
COPY puzzles.json /app/
COPY web/ ./
RUN npm run build
FROM nginx:stable-alpine
RUN unlink /usr/share/nginx/html/50x.html
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/web/dist/ /usr/share/nginx/html/
RUN chmod -R a+rX /usr/share/nginx/html
