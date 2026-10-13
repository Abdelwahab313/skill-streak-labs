GO ?= go
PNPM ?= pnpm
SQLC ?= sqlc
API := api

.DEFAULT_GOAL := help

.PHONY: help all build vet test test-go test-js lint fmt sqlc run watch docker-run docker-down clean

help: ## Show this help
	@grep -E '^[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-10s\033[0m %s\n", $$1, $$2}'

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
	$(GO) -C $(API) run . serve

watch: ## Live-reload the API with air (go install github.com/air-verse/air@latest)
	cd $(API) && air

docker-run: ## Start the dev Postgres container
	docker compose -f $(API)/docker-compose.yml up -d

docker-down: ## Stop the dev Postgres container
	docker compose -f $(API)/docker-compose.yml down

clean: ## Remove build artifacts
	rm -f $(API)/api
