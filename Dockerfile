FROM node:24-bookworm AS build
RUN apt-get update && apt-get install -y --no-install-recommends libxkbfile-dev libsecret-1-dev python3 build-essential && rm -rf /var/lib/apt/lists/*
WORKDIR /src
COPY . .
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
RUN yarn config set network-timeout 600000 -g \
    && yarn --frozen-lockfile \
    && yarn build:extensions \
    && yarn download:plugins \
    && yarn browser build:prod \
    && mkdir -p /out/app \
    && cp -r applications/browser/lib applications/browser/src-gen applications/browser/package.json /out/app/ \
    && cp -r plugins /out/plugins \
    && node -p "require('./applications/browser/package.json').version" > /out/VERSION

FROM node:24-bookworm-slim
LABEL org.opencontainers.image.source=https://github.com/oggamaa/kodehavn \
      org.opencontainers.image.description="Kodehavn server version: code editor with AI chat in the browser" \
      org.opencontainers.image.licenses=Apache-2.0
RUN apt-get update && apt-get install -y --no-install-recommends git openssh-client bash ca-certificates curl libsecret-1-0 \
    && rm -rf /var/lib/apt/lists/* \
    && userdel -r node \
    && useradd --create-home --uid 1000 --shell /bin/bash kodehavn \
    && mkdir -p /workspace /home/kodehavn/.kodehavn \
    && chown -R kodehavn:kodehavn /workspace /home/kodehavn
COPY --from=build --chown=kodehavn:kodehavn /out /opt/kodehavn
ENV HOME=/home/kodehavn \
    SHELL=/bin/bash \
    USE_LOCAL_GIT=true \
    THEIA_DEFAULT_PLUGINS=local-dir:/opt/kodehavn/plugins \
    NODE_ENV=production
USER kodehavn
WORKDIR /workspace
VOLUME ["/home/kodehavn", "/workspace"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD curl -fsS -o /dev/null http://127.0.0.1:3000/login || exit 1
ENTRYPOINT ["node", "/opt/kodehavn/app/lib/backend/main.js"]
CMD ["/workspace", "--hostname=0.0.0.0", "--port=3000"]
