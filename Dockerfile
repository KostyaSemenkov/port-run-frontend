FROM nginx:stable-alpine

ENV GAME_UPSTREAM=backend:8080 \
    GAME_UPSTREAM_SCHEME=http \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    PORT=8080
COPY game.conf.template /etc/nginx/templates/default.conf.template
COPY public/ /usr/share/nginx/html/
EXPOSE 8080
