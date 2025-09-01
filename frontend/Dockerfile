FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
# CIじゃなく普通の install にする
RUN npm install
COPY . .
ENV PORT=3100
EXPOSE 3100
CMD ["npm", "start"]
