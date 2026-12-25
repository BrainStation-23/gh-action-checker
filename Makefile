# The results site. The checker itself runs on GitHub Actions and needs none of this.
SHELL := /bin/bash
.DEFAULT_GOAL := help
COMPOSE := cd docker && docker compose
# COMPOSE_PROJECT_NAME of docker/.env would beat the name in the file, and the two stacks would replace each other.
DEV := cd docker && . ./.env && docker compose -p "$${COMPOSE_PROJECT_NAME:-gh-action-checker}-dev" -f docker-compose.dev.yml
PORT ?= 8771

PYTHON := uv run -q --no-project --with-requirements codes/backend/requirements.txt
CODE := MYPYPATH=codes/backend:scripts PYTHONPATH=codes/backend:scripts PYTHONDONTWRITEBYTECODE=1

.PHONY: help env up down logs dev dev-down web api alert index enums enums-check api-examples types lint test secrets

help: ## Show the commands
	@grep -hE '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{ printf "%-12s %s\n", $$1, $$2 }'

env: ## Copy docker/.env.example to docker/.env, once
	@test -f docker/.env || cp docker/.env.example docker/.env

up: env ## Production: build and start the container on http://127.0.0.1:8770
	$(COMPOSE) up -d --build

down: ## Stop the container
	$(COMPOSE) down

logs: ## Follow the container's log
	$(COMPOSE) logs -f --tail 100

dev: env ## Development: every change to the code shows at once on http://127.0.0.1:8772
	$(DEV) up --build --watch

dev-down: env ## Stop what `make dev` started
	$(DEV) down

web: ## Build the pages for `make api`
	cd codes/frontend && npm ci --ignore-scripts && npm run build

api: env ## Run the site without Docker, with Sync: http://127.0.0.1:8771 (PORT=... to change)
	set -a; [ ! -f docker/.env ] || . docker/.env; set +a; $(PYTHON) python codes/backend/main.py $(PORT)

alert: env ## Send one test message by every way that is set (ALERT_URL, or SMTP_URL and ALERT_MAIL)
	set -a; [ ! -f docker/.env ] || . docker/.env; set +a; $(CODE) $(PYTHON) python -m app.console.alert

index: env ## Rebuild the search index
	set -a; [ ! -f docker/.env ] || . docker/.env; set +a; $(CODE) $(PYTHON) python -m app.console.index

enums: ## Write the closed lists of app/enums.py for the frontend
	$(CODE) $(PYTHON) python -m app.console.enums

enums-check: ## Fail when the frontend's lists are old
	$(CODE) $(PYTHON) python -m app.console.enums --check

api-examples: ## Ask the API again for the examples on its page, over invented data
	$(CODE) $(PYTHON) python codes/backend/tests/api_examples.py

types: enums-check ## Strict types on both sides
	$(CODE) $(PYTHON) --with mypy==2.5.0 --with types-PyYAML mypy --strict --no-incremental --follow-imports=silent codes/backend/app codes/backend/main.py
	cd codes/frontend && npx tsc --noEmit
	$(CODE) $(PYTHON) python codes/backend/tests/answer_types.py
	cd codes/frontend && npx tsc --noEmit --project ../../tools/answers

test: ## Test both sides; it needs git and no network
	$(CODE) $(PYTHON) python -m unittest discover -s codes/backend/tests
	cd codes/frontend && npm run -s test

RUFF := uvx -q ruff@0.17.8 check --config tools/lint/ruff.toml --no-cache

lint: ## Lint both sides with the rules of SonarLint and Ruff, and list code nothing uses
	$(RUFF) codes/backend/app codes/backend/main.py codes/backend/tests
	cd tools/lint && { [ -d node_modules ] || npm ci --no-audit --no-fund; } && npm run -s lint && npm run -s unused

secrets: ## Look for secrets in the whole git history and in the files as they are now
	gitleaks git --redact --no-banner .
	gitleaks dir --redact --no-banner .
