FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg libreoffice-writer libreoffice-calc libreoffice-impress pandoc poppler-utils \
      python3 python3-pip libglib2.0-0 libgl1 \
      fonts-dejavu fonts-liberation fonts-crosextra-carlito fonts-crosextra-caladea fonts-noto-core \
  && rm -rf /var/lib/apt/lists/*
RUN useradd --system --uid 10001 --no-create-home converter
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir --break-system-packages -r requirements.txt
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
ENV NODE_ENV=production CONVERT_UID=10001 PORT=8080
EXPOSE 8080
CMD ["node", "server.js"]
