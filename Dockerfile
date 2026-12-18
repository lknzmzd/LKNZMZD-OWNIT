FROM node:22-alpine AS build
WORKDIR /app
COPY package.json wrangler.jsonc index.html style.css mark.svg room.svg _headers ./
COPY src/ src/
COPY scripts/ scripts/
COPY test/ test/
RUN npm run build

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist/ /srv/ownit/
EXPOSE 8080
