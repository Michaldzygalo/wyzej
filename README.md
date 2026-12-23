# Wyżej!

Gra przeglądarkowa: skacz po piętrach lodowej wieży, omijaj przeszkody i wejdź wyżej niż znajomi. Wspólny ranking nicków, bez kont.

- `game.js`: fizyka, generowanie pięter, przeszkody
- `rank.js`: wspólny ranking przez publiczne serwery MQTT, z kopią u każdego gracza
- `draw.js`, `app.js`, `index.html`: grafika, sterowanie, ekrany
- `node test/sim.js`: bot sprawdza, że wieżę da się przejść

Po zmianie plików `.js` podbij `?v=` w `index.html`.
