FROM node:18-slim

WORKDIR /app

# Instalar dependências essenciais para Baileys
RUN apt-get update && apt-get install -y \
  git \
  curl \
  python3 \
  build-essential \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 8080

CMD ["npm", "start"]
