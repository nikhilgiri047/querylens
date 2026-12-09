FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY static ./static
ENV NODE_ENV=production
EXPOSE 8130
CMD ["node", "src/cli.js", "serve", "--host", "0.0.0.0", "--port", "8130"]
