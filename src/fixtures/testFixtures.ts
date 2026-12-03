import { test as base } from '@playwright/test';
import { CarRentalPage } from '../pages/CarRentalPage';

export interface QaFixtures {
  carRentalPage: CarRentalPage;
}

/**
 * Custom Playwright fixtures injecting ready-to-use Page Objects into tests.
 */
export const test = base.extend<QaFixtures>({
  carRentalPage: async ({ page }, use) => {
    const carRentalPage = new CarRentalPage(page);
    await carRentalPage.open();
    await use(carRentalPage);
  }
});

export { expect } from '@playwright/test';
