# Builds the SPA and serves it from the API, so the preview URL (which opens
# this service at /) lands on the sign-in screen instead of a JSON 404.
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
COPY backend/requirements.txt .
RUN pip install -r requirements.txt
COPY backend/ .
COPY --from=web /web/dist ./static
ENV DATABASE_URL=sqlite:////data/solargrid.db
ENV SPA_DIR=/app/static
EXPOSE 8000
CMD ["sh", "-c", "python -m src.seed && uvicorn src.main:app --host 0.0.0.0 --port 8000"]
