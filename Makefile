SHELL := /bin/bash
AI := services/ai
WEB := apps/web
LOCAL_DB ?= postgresql://sri:sri@localhost:5544/sri
export DATABASE_URL ?= $(LOCAL_DB)

.PHONY: install db migrate demo dev check check-ai check-web e2e eval label eval-real store store-reset

install:
	cd $(AI) && uv sync
	cd $(WEB) && pnpm install

db:
	docker compose up -d --wait db

# Local WooCommerce test store on http://localhost:8088 (prints a read-only API key).
store:
	./store/setup.sh

# Delete only the test store's WordPress files and database. The agent's Postgres (sri-pg) is kept.
store-reset:
	docker compose --profile store rm -sf store store-db
	docker volume rm sri-store-db sri-store-html

migrate:
	cd $(AI) && uv run python -m app.migrate

demo: migrate
	cd $(AI) && uv run python -m app.demo

dev:
	@echo "AI service :8000, fake store :8099, web :3000 (Ctrl+C stops all)"
	@trap 'kill 0' EXIT; \
	(cd $(AI) && set -a && [ -f .env ] && . ./.env; set +a; uv run uvicorn app.main:app --port 8000 --reload) & \
	(cd $(AI) && uv run uvicorn scripts.fake_woo:app --port 8099) & \
	(cd $(WEB) && pnpm dev) & \
	wait

check: check-ai check-web

check-ai:
	cd $(AI) && uv run ruff check . && uv run mypy app && uv run pytest -q

check-web:
	cd $(WEB) && pnpm lint && pnpm typecheck && pnpm test

e2e:
	cd $(WEB) && pnpm test:e2e

eval:
	cd $(AI) && uv run python -m app.eval --split dev

# Hand-label real reviews: make label CSV=path/to/reviews.csv
label:
	cd $(AI) && uv run python scripts/label.py "$(abspath $(CSV))"

# Score on the held-out half of your real labels (writes eval/results.json)
eval-real:
	cd $(AI) && uv run python -m app.eval --data data/real_labels.jsonl --split test
