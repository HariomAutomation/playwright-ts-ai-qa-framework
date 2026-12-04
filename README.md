# Playwright TypeScript + API + RAG/LLM QA Framework

[![Playwright E2E, API & AI Eval CI](https://github.com/HariomAutomation/playwright-ts-ai-qa-framework/actions/workflows/playwright.yml/badge.svg)](https://github.com/HariomAutomation/playwright-ts-ai-qa-framework/actions/workflows/playwright.yml)
[![Live Playwright Report](https://img.shields.io/badge/Live_Test_Report-GitHub_Pages-059669?logo=playwright)](https://hariomautomation.github.io/playwright-ts-ai-qa-framework/)
[![Portfolio](https://img.shields.io/badge/Portfolio-hariomautomation.github.io-4f46e5)](https://hariomautomation.github.io)

Production-style QA automation showcase by **Hariom Prajapati** built with **Playwright (TypeScript)**, **Page Object Model (POM)**, **Custom Fixtures**, **REST API Contract Validation (`APIRequestContext`)**, **RAG/LLM Groundedness & Guardrail Evaluation**, a **Custom TypeScript QA Utility (`qaToolkit.ts`)**, and **GitHub Actions CI/CD** publishing live interactive HTML test reports to GitHub Pages.

- **Live Playwright HTML Report:** [https://hariomautomation.github.io/playwright-ts-ai-qa-framework/](https://hariomautomation.github.io/playwright-ts-ai-qa-framework/)
- **QA Portfolio:** [https://hariomautomation.github.io/](https://hariomautomation.github.io/)

## Architecture

```text
playwright-ts-ai-qa-framework/
├── .github/workflows/playwright.yml   # Push + nightly cron CI gate -> gh-pages live report
├── demo-app/server.mjs                # Self-contained Car Rental + RAG Policy API & UI sandbox
├── docs/PLAYWRIGHT_MCP_WORKFLOW.md    # Agentic AI + Playwright MCP integration guide
├── src/
│   ├── data/                          # Data-driven JSON & golden RAG eval datasets
│   ├── fixtures/testFixtures.ts       # Custom Playwright POM fixtures
│   ├── pages/                         # BasePage + CarRentalPage (POM)
│   └── utils/
│       ├── contractValidator.ts       # API schema & RAG faithfulness assertions
│       ├── qaToolkit.ts               # Boundary test-data generator & JSON report summarizer
│       └── qaToolkitCli.ts            # CLI runner for synthetic data & Markdown CI summaries
├── tests/
│   ├── ui/car-rental-e2e.spec.ts      # UI E2E, data-driven checkout & mobile viewport checks
│   ├── api/
│   │   ├── car-rental-api.spec.ts     # REST API contract, Bearer token chaining & negative checks
│   │   └── qa-toolkit.spec.ts         # Unit, boundary & live API validation for qaToolkit
│   └── ai-eval/rag-evaluation.spec.ts # RAG citation groundedness, out-of-scope & injection guardrails
├── .env.example                       # Environment configuration (BASE_URL, PORT, DEMO_API_KEY)
├── playwright.config.ts
└── tsconfig.json
```

## Quick Start

```bash
npm install
npm run typecheck
npm test
```

View the interactive HTML execution report:
```bash
npm run report
```

Run individual test projects or the custom QA CLI toolkit:
```bash
npm run test:ui
npm run test:api
npm run test:ai
npm run test:shard1   # Parallel shard 1/2
npm run test:shard2   # Parallel shard 2/2
npm run qa:testdata   # Generate deterministic valid/boundary/negative booking payloads
npm run qa:summary    # Parse test-results/results.json into a Markdown CI summary
```

## Key QA Capabilities Demonstrated

- **UI Automation (POM + Fixtures):** Clean separation of locators/actions from test specs, parallel sharding & retry logic, failure trace/screenshot/video retention, and mobile-responsive viewport verification.
- **API & Contract Testing:** Validates status codes (`200`, `201`, `400`, `401`, `404`, `409`), Bearer token authentication chaining (`POST /api/auth/token` → `DELETE /api/bookings/:id`), server-side pricing math, and ISO timestamps via Playwright's `APIRequestContext`.
- **LLM & RAG Evaluation:** Automated checks for citation retrieval, factual groundedness against retrieved excerpts, out-of-scope hallucination refusal, SLA latency, and prompt-injection guardrail blocking.
- **Custom QA Utility (`qaToolkit.ts`):** Zero-dependency TypeScript generator for boundary/negative test payloads and Markdown summary parser for Playwright JSON reports.
- **Live CI/CD Reports:** GitHub Actions runs on every push, PR, and nightly `02:00 UTC` schedule, automatically deploying `playwright-report/` to `gh-pages`.
