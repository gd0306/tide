FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY src ./src

RUN mkdir -p /data && chown -R node:node /app /data

USER node

ENV HOST=127.0.0.1
ENV PORT=8787
ENV FEEDBACK_DB_PATH=/data/feedback.sqlite
ENV TRUST_PROXY=true
ENV COOKIE_SECURE=true

VOLUME ["/data"]
EXPOSE 8787

CMD ["node", "src/main.mjs"]
