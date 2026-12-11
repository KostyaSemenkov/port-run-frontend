FROM nginx:stable-alpine

ENV GAME_UPSTREAM=backend:8000
COPY game.conf.template /etc/nginx/templates/default.conf.template
COPY public/ /usr/share/nginx/html/
EXPOSE 80
