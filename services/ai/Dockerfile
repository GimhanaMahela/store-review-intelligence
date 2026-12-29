# Fallback host (Render free plan) if the Vercel 500 MB Python bundle limit is exceeded.
FROM python:3.12-slim
WORKDIR /srv
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
COPY services/ai/pyproject.toml services/ai/uv.lock ./services/ai/
RUN cd services/ai && uv sync --frozen --no-dev
COPY db ./db
COPY services/ai ./services/ai
WORKDIR /srv/services/ai
ENV PATH="/srv/services/ai/.venv/bin:$PATH"
CMD ["sh", "-c", "python -m app.migrate && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
