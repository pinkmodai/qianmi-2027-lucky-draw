FROM node:24-bookworm-slim

WORKDIR /app

COPY package.json server.js ./
COPY index.html dashboard.html poster.html ./
COPY app.js dashboard.js poster.js sw.js ./
COPY styles.css visual-refresh.css dashboard.css poster.css ./
COPY manifest.webmanifest ./
COPY assets ./assets

ENV HOST=0.0.0.0
ENV PORT=4173
ENV SSQ_DB_PATH=/data/analytics.sqlite

VOLUME ["/data"]
EXPOSE 4173

CMD ["node", "server.js"]
