# The web app only. The engine (engine/) runs natively on the Mac mini and is not part of this image.
FROM node:24-alpine
WORKDIR /app
COPY web/ ./
RUN mkdir -p /data && chown node:node /data
VOLUME /data
ENV PORT=3000 DATA_DIR=/data NODE_ENV=production
EXPOSE 3000
USER node
CMD ["node", "server.mjs"]
