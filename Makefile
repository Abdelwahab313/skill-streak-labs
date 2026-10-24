GO ?= go
PNPM ?= pnpm
SQLC ?= sqlc
API := api
COMPOSE := docker compose -f $(API)/docker-compose.yml
PG_ADMIN := postgres://postgres:dev@localhost:5432
BACKUP_DIR ?= $(HOME)/.skillstreak/backups

.DEFAULT_GOAL := help

.PHONY: help all build vet test test-go test-js lint fmt sqlc run watch db-up db-down db-migrate draft-rebuild db-backup db-restore clean

help: ## Show this help
	@grep -E '^[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

all: build test ## Build and test

build: ## Build the API binary (api/api)
	$(GO) -C $(API) build -o api ./cmd/api

vet: ## Run go vet on the API
	$(GO) -C $(API) vet ./...

fmt: ## Format Go code
	$(GO) -C $(API) fmt ./...

test: test-go test-js ## Run all tests

test-go: ## Run the Go API tests (needs Docker)
	$(GO) -C $(API) test ./...

test-js: ## Run the JS/TS workspace tests
	$(PNPM) -r test

lint: ## Run golangci-lint on the API
	cd $(API) && golangci-lint run

sqlc: ## Regenerate api/db/sqlc from api/db/queries
	$(SQLC) generate -f $(API)/sqlc.yaml

run: ## Run the API server
	$(GO) -C $(API) run ./cmd/api serve

watch: ## Live-reload the API with air (go install github.com/air-verse/air@latest)
	cd $(API) && air

db-up: ## Start dev Postgres (container ss-pg, data in volume ss-pgdata)
	$(COMPOSE) up -d --wait

db-down: ## Stop dev Postgres; the ss-pgdata volume keeps the data
	$(COMPOSE) stop

db-migrate: db-up ## Apply the API migrations to ss-pg
	MIGRATE_DATABASE_URL='$(PG_ADMIN)/postgres?sslmode=disable' $(GO) -C $(API) run ./cmd/api migrate

draft-rebuild: db-migrate ## Rebuild the bank draft on ss-pg from content/changes
	@if [ -z "$$BANK_READ_URL" ] && [ -s content/changes/published.log ]; then \
		echo "content/changes/published.log is not empty: set BANK_READ_URL to the bank"; exit 1; fi
	docker exec -i ss-pg psql -q -U postgres -v ON_ERROR_STOP=1 < $(API)/db/dev-roles.sql
	docker exec ss-pg psql -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'bank_empty'" | grep -q 1 \
		|| docker exec ss-pg createdb -U postgres bank_empty
	MIGRATE_DATABASE_URL='$(PG_ADMIN)/bank_empty?sslmode=disable' $(GO) -C $(API) run ./cmd/api migrate
	DRAFT_URL=postgres://bank_writer:writer@localhost:5432/postgres \
		BANK_READ_URL="$${BANK_READ_URL:-$(PG_ADMIN)/bank_empty}" .venv/bin/python scripts/bank.py refresh
	DRAFT_URL=postgres://bank_writer:writer@localhost:5432/postgres .venv/bin/python scripts/bank.py bundle --draft | tail -1

db-backup: ## Dump every database on ss-pg to $(BACKUP_DIR)
	@mkdir -p $(BACKUP_DIR)
	docker exec ss-pg pg_dumpall -U postgres | gzip > $(BACKUP_DIR)/ss-pg-$$(date +%Y%m%d-%H%M%S).sql.gz
	@ls -t $(BACKUP_DIR) | head -1

db-restore: db-up ## Restore a db-backup dump: make db-restore FILE=<path>
	@test -n "$(FILE)" || { echo "usage: make db-restore FILE=$(BACKUP_DIR)/<dump>.sql.gz"; exit 1; }
	gunzip -c $(FILE) | docker exec -i ss-pg psql -q -U postgres -d postgres

clean: ## Remove build artifacts
	rm -f $(API)/api
