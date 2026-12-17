FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY index.html style.css /srv/ownit/
COPY src/app.js src/core.js /srv/ownit/src/
EXPOSE 8080
