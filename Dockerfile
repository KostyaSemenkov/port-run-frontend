FROM nginx:stable-alpine

ENV GAME_UPSTREAM=app67i6nokh66e1t58janm7ryxu2.containerapps.ru \
    GAME_UPSTREAM_SCHEME=https \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    PORT=8080
COPY game.conf.template /etc/nginx/templates/default.conf.template
COPY public/ /usr/share/nginx/html/
EXPOSE 8080
