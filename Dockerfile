FROM nginx:stable-alpine

ENV GAME_UPSTREAM=app67i6nokh66e1t58janm7ryxu2.containerapps.ru \
    GAME_UPSTREAM_SCHEME=https \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    PORT=8080
RUN sed -i '/^user[[:space:]]/d; s@^pid[[:space:]].*@pid /tmp/nginx.pid;@' /etc/nginx/nginx.conf \
    && chown -R 1000:1000 /etc/nginx/conf.d /var/cache/nginx
COPY game.conf.template /etc/nginx/templates/default.conf.template
COPY public/ /usr/share/nginx/html/
USER 1000:1000
EXPOSE 8080
