import { Page, expect } from '@playwright/test';

/**
 * Shared base Page Object providing navigation and common readiness checks.
 */
export class BasePage {
  protected readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Navigates to a route relative to baseURL and waits for DOM readiness.
   */
  async navigateTo(path = '/'): Promise<void> {
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
  }

  /**
   * Verifies the expected page title substring.
   */
  async expectTitleContains(expected: string): Promise<void> {
    await expect(this.page).toHaveTitle(new RegExp(expected, 'i'));
  }
}
