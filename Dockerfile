FROM node:24-bookworm-slim
ENV PATH="/opt/voice/bin:${PATH}" HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium
WORKDIR /studio
COPY . .
# Keep the Chromium installation in the last filesystem layer for VFS builders.
RUN --mount=type=secret,id=proxy_ca \
    set -eu; \
    if [ -r /run/secrets/proxy_ca ]; then export PIP_CERT=/run/secrets/proxy_ca NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi; \
    apt-get update; \
    apt-get install -y --no-install-recommends python3-venv git ca-certificates; \
    python3 -m venv /opt/voice; \
    pip install --no-cache-dir -r requirements-studio.txt; \
    npm ci --omit=dev --no-audit; \
    npm cache clean --force; \
    mkdir -p data; chown -R node:node /studio; \
    apt-get install -y --no-install-recommends chromium ffmpeg fonts-liberation; \
    rm -rf /var/lib/apt/lists/*
USER node
EXPOSE 3000
CMD ["npm","start"]
