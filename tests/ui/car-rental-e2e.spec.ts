import { test, expect } from '../../src/fixtures/testFixtures';
import bookingData from '../../src/data/bookingData.json';

test.describe('Car Rental System - E2E UI & Data-Driven POM Suite', () => {
  test('filters fleet by category and availability status', async ({ carRentalPage }) => {
    await expect(carRentalPage.vehicleCards).toHaveCount(4);

    await carRentalPage.filterVehicles('SUV', false);
    await expect(carRentalPage.vehicleCards).toHaveCount(2);

    await carRentalPage.filterVehicles('SUV', true);
    await expect(carRentalPage.vehicleCards).toHaveCount(1);
    await expect(carRentalPage.vehicleCard('veh-suv-02')).toBeVisible();
  });

  test('disables selection for maintenance vehicle', async ({ carRentalPage }) => {
    await expect(carRentalPage.selectButton('veh-maint-04')).toBeDisabled();
  });

  for (const scenario of bookingData.validBookings) {
    test(`completes booking flow: ${scenario.scenario}`, async ({ carRentalPage }) => {
      await carRentalPage.fillBookingDetails(scenario);

      await expect(carRentalPage.selectedVehicleLabel).toHaveText(scenario.vehicleName);
      await expect(carRentalPage.estimatedTotalLabel).toHaveText(scenario.expectedTotalFormatted);

      await carRentalPage.confirmBookingBtn.click();

      await expect(carRentalPage.bookingConfirmation).toBeVisible();
      await expect(carRentalPage.bookingConfirmation).toContainText(/BK-\d+/);
      await expect(carRentalPage.bookingConfirmation).toContainText(scenario.expectedTotalFormatted);
    });
  }

  test('shows validation error when customer name is missing', async ({ carRentalPage }) => {
    await carRentalPage.submitBooking({
      vehicleId: 'veh-sedan-01',
      customerName: ' ',
      days: 2,
      includeInsurance: true
    });

    await expect(carRentalPage.bookingError).toBeVisible();
    await expect(carRentalPage.bookingError).toContainText('Customer name');
  });

  test('maintains usable layout on mobile-responsive viewport', async ({ page, carRentalPage }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(carRentalPage.categoryFilter).toBeVisible();
    await expect(carRentalPage.confirmBookingBtn).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
