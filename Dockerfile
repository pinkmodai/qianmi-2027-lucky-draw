FROM node:24-bookworm-slim

# TZ 让“今日数据”按北京时间切日；否则 slim 镜像默认 UTC，会在北京时间 08:00 才换日
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4173 \
    SSQ_DB_PATH=/data/analytics.sqlite \
    TZ=Asia/Shanghai

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends tzdata \
  && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /data \
  && chown -R node:node /data

COPY --chown=node:node package.json server.js ./
COPY --chown=node:node index.html admin.html admin.css admin.js dashboard.html dashboard.css dashboard.js poster.html poster.css poster.js ./
COPY --chown=node:node app.js sw.js styles.css visual-refresh.css manifest.webmanifest ./
COPY --chown=node:node shared ./shared
COPY --chown=node:node src ./src
COPY --chown=node:node assets ./assets

USER node
VOLUME ["/data"]
EXPOSE 4173

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4173)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
