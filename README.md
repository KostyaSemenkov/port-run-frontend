# Port Run · браузерный клиент

Nginx отдаёт HTML, CSS и JavaScript из `public/` и проксирует HTTP `/api/` и WebSocket `/ws` в игровой сервер. Город рисуется на Canvas. Физику, положение игроков и начисление очков рассчитывает сервер.

Dockerfile собирается из корня этого репозитория. Nginx слушает порт 8080 (`PORT`). Задайте `GAME_UPSTREAM` в формате `host[:port]` и `GAME_UPSTREAM_SCHEME` со значением `http` или `https`. По умолчанию используется `http://backend:8080` в общей сети Docker Compose. DNS берётся из настроек контейнера. Для HTTPS Nginx проверяет сертификат бэкенда.
