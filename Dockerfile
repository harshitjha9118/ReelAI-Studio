FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium ffmpeg python3-venv fonts-liberation git ca-certificates && rm -rf /var/lib/apt/lists/*
ENV PATH="/opt/voice/bin:${PATH}" HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium
COPY requirements-studio.txt /tmp/
RUN python3 -m venv /opt/voice && pip install --no-cache-dir -r /tmp/requirements-studio.txt
WORKDIR /studio
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN mkdir -p data && chown -R node:node /studio
USER node
EXPOSE 3000
CMD ["npm","start"]
