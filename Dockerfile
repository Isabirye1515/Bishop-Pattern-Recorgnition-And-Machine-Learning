# syntax=docker/dockerfile:1.7
FROM node:22-alpine AS frontend-build
WORKDIR /frontend
COPY prml-into/package*.json ./
RUN --mount=type=cache,target=/root/.npm,sharing=locked \
    npm ci \
      --prefer-offline \
      --fetch-retries=5 \
      --fetch-retry-factor=2 \
      --fetch-retry-mintimeout=10000 \
      --fetch-retry-maxtimeout=120000 \
      --fetch-timeout=300000
COPY prml-into/ .
RUN npm run build

FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --default-timeout=120 --retries=10 -r requirements.txt
COPY . .
COPY --from=frontend-build /frontend/dist /app/prml-into/dist
EXPOSE 5000
CMD ["sh", "-c", "exec gunicorn --timeout ${GUNICORN_TIMEOUT:-300} --bind 0.0.0.0:${PORT:-5000} app:app"]
