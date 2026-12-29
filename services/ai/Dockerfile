# AI service image (Render free plan or any container host).
# Production deps (~434 MB) plus the embedding model (~65 MB) are too close to
# Vercel's 500 MB Python limit, so this is the recommended host. See docs/DEPLOY.md.
FROM python:3.12-slim
WORKDIR /srv
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
COPY services/ai/pyproject.toml services/ai/uv.lock ./services/ai/
RUN cd services/ai && uv sync --frozen --no-dev
ENV PATH="/srv/services/ai/.venv/bin:$PATH" \
    FASTEMBED_CACHE_PATH=/srv/models
# Download the embedding model at build time so cold starts do not fetch it.
RUN python -c "from fastembed import TextEmbedding; TextEmbedding('BAAI/bge-small-en-v1.5')"
COPY db ./db
COPY services/ai ./services/ai
WORKDIR /srv/services/ai
ENV SRI_NO_ENV_FILE=1
CMD ["sh", "-c", "python -m app.migrate && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
