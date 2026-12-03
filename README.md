# Playwright TypeScript + API + RAG/LLM QA Framework

[![Playwright E2E, API & AI Eval CI](https://github.com/HariomAutomation/playwright-ts-ai-qa-framework/actions/workflows/playwright.yml/badge.svg)](https://github.com/HariomAutomation/playwright-ts-ai-qa-framework/actions/workflows/playwright.yml)
[![Portfolio](https://img.shields.io/badge/Portfolio-hariomautomation.github.io-2563eb)](https://hariomautomation.github.io)

Production-style QA automation showcase by **Hariom Prajapati** built with **Playwright (TypeScript)**, **Page Object Model (POM)**, **Custom Fixtures**, **REST API Contract Validation (`APIRequestContext`)**, **RAG/LLM Groundedness & Guardrail Evaluation**, and **GitHub Actions CI/CD**.

## Architecture

```text
playwright-ts-ai-qa-framework/
├── .github/workflows/playwright.yml   # Automated CI quality gate
├── demo-app/server.mjs                # Self-contained Car Rental + RAG Policy API & UI sandbox
├── docs/PLAYWRIGHT_MCP_WORKFLOW.md    # Agentic AI + Playwright MCP integration guide
├── src/
│   ├── data/                          # Data-driven JSON & golden RAG eval datasets
│   ├── fixtures/testFixtures.ts       # Custom Playwright POM fixtures
│   ├── pages/                         # BasePage + CarRentalPage (POM)
│   └── utils/contractValidator.ts     # API schema & RAG faithfulness assertions
├── tests/
│   ├── ui/car-rental-e2e.spec.ts      # UI E2E, data-driven checkout & mobile viewport checks
│   ├── api/car-rental-api.spec.ts     # REST API contract, persistence & negative boundary checks
│   └── ai-eval/rag-evaluation.spec.ts # RAG citation groundedness, out-of-scope & injection guardrails
├── playwright.config.ts
└── tsconfig.json
```

## Quick Start

```bash
npm install
npm run typecheck
npm test
```

View the HTML execution report:
```bash
npm run report
```

Run individual test projects:
```bash
npm run test:ui
npm run test:api
npm run test:ai
```

## Key QA Capabilities Demonstrated

- **UI Automation (POM + Fixtures):** Clean separation of locators/actions from test specs, parallel-safe test isolation, and mobile-responsive viewport verification.
- **API & Contract Testing:** Validates status codes (`200`, `201`, `400`, `404`, `409`), server-side pricing math, and ISO timestamps via Playwright's `APIRequestContext`.
- **LLM & RAG Evaluation:** Automated checks for citation retrieval, factual groundedness against retrieved excerpts, out-of-scope hallucination refusal, SLA latency, and prompt-injection guardrail blocking.
- **CI/CD & Agentic AI Ready:** GitHub Actions pipeline with HTML report artifacts and documented `@playwright/mcp` agentic workflow.
