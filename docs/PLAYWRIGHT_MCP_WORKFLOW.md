# Agentic AI & Playwright MCP QA Workflow

This repository demonstrates how **Playwright**, **Model Context Protocol (MCP)**, and **RAG-grounded specs** combine in modern AI-augmented QA workflows.

## 1. Playwright MCP Configuration

Add the official Playwright MCP server to your AI coding client (Antigravity, Claude Desktop, VS Code, or Cursor):

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": ["@playwright/mcp@latest"]
    }
  }
}
```

## 2. How Agentic QA Works with This Repository

1. **Start the target sandbox locally:**
   ```bash
   npm run demo:server
   ```
2. **Exploratory & Locator Discovery via MCP:**
   Instead of guessing brittle CSS selectors, an AI agent connected via Playwright MCP inspects the live accessibility tree of `http://127.0.0.1:4173`, interacts with controls (`category-filter`, `rental-days`, `promo-code`), and verifies actual DOM responses.
3. **RAG-Grounded Test Generation:**
   Policy rules (`POL-REFUND-01`, `POL-PROMO-02`, `POL-LC-03`) and PRDs are supplied as retrieval context so generated scenarios reflect real acceptance criteria rather than hallucinated assertions.
4. **Deterministic Verification:**
   All AI-assisted tests are committed as strict TypeScript Page Object Model specs (`tests/ui/`, `tests/api/`, `tests/ai-eval/`) and enforced on every push via GitHub Actions CI.
