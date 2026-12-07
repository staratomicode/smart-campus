FROM node:20-alpine

RUN apk add --no-cache openssl libc6-compat

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/

RUN npm install
RUN npx prisma generate

COPY . .

RUN npm run build

EXPOSE 3000

CMD ["sh", "-c", "if [ \"${SKIP_DB_PUSH:-false}\" != \"true\" ]; then npx prisma db push; fi && npm run start:prod"]
