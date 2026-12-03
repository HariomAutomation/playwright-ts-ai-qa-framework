import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export interface BookingFormInput {
  vehicleId: string;
  customerName: string;
  days: number;
  includeInsurance: boolean;
  promoCode?: string;
}

/**
 * Page Object Model for the DriveFlow Car Rental & AI Policy QA Sandbox.
 */
export class CarRentalPage extends BasePage {
  readonly categoryFilter: Locator;
  readonly availableOnlyCheckbox: Locator;
  readonly vehicleCards: Locator;
  readonly customerNameInput: Locator;
  readonly rentalDaysInput: Locator;
  readonly promoCodeInput: Locator;
  readonly insuranceCheckbox: Locator;
  readonly selectedVehicleLabel: Locator;
  readonly estimatedTotalLabel: Locator;
  readonly confirmBookingBtn: Locator;
  readonly bookingConfirmation: Locator;
  readonly bookingError: Locator;
  readonly ragInput: Locator;
  readonly ragSubmitBtn: Locator;
  readonly ragAnswer: Locator;
  readonly ragCitations: Locator;

  constructor(page: Page) {
    super(page);
    this.categoryFilter = page.getByTestId('category-filter');
    this.availableOnlyCheckbox = page.getByTestId('available-only');
    this.vehicleCards = page.locator('[data-testid^="vehicle-card-"]');
    this.customerNameInput = page.getByTestId('customer-name');
    this.rentalDaysInput = page.getByTestId('rental-days');
    this.promoCodeInput = page.getByTestId('promo-code');
    this.insuranceCheckbox = page.getByTestId('include-insurance');
    this.selectedVehicleLabel = page.getByTestId('selected-vehicle-name');
    this.estimatedTotalLabel = page.getByTestId('estimated-total');
    this.confirmBookingBtn = page.getByTestId('book-btn');
    this.bookingConfirmation = page.getByTestId('booking-confirmation');
    this.bookingError = page.getByTestId('booking-error');
    this.ragInput = page.getByTestId('rag-input');
    this.ragSubmitBtn = page.getByTestId('rag-submit');
    this.ragAnswer = page.getByTestId('rag-answer');
    this.ragCitations = page.getByTestId('rag-citation');
  }

  /**
   * Opens the sandbox application and waits until vehicle cards finish loading.
   */
  async open(): Promise<void> {
    await this.navigateTo('/');
    await expect(this.vehicleCards.first()).toBeVisible();
  }

  /**
   * Filters vehicles by category and availability toggle.
   */
  async filterVehicles(category: 'ALL' | 'Sedan' | 'SUV' | 'EV', availableOnly = false): Promise<void> {
    await this.categoryFilter.selectOption(category);
    await this.availableOnlyCheckbox.setChecked(availableOnly);
  }

  /**
   * Returns locator for a specific vehicle card.
   */
  vehicleCard(vehicleId: string): Locator {
    return this.page.getByTestId(`vehicle-card-${vehicleId}`);
  }

  /**
   * Returns locator for the Select button of a specific vehicle.
   */
  selectButton(vehicleId: string): Locator {
    return this.page.getByTestId(`select-${vehicleId}`);
  }

  /**
   * Selects a specific vehicle card by its ID.
   */
  async selectVehicle(vehicleId: string): Promise<void> {
    await this.selectButton(vehicleId).click();
  }

  /**
   * Fills booking parameters without submitting, allowing live fare preview checks.
   */
  async fillBookingDetails(input: BookingFormInput): Promise<void> {
    await this.selectVehicle(input.vehicleId);
    await this.customerNameInput.fill(input.customerName);
    await this.rentalDaysInput.fill(String(input.days));
    await this.insuranceCheckbox.setChecked(input.includeInsurance);
    await this.promoCodeInput.fill(input.promoCode ?? '');
  }

  /**
   * Fills booking fields and submits the reservation form.
   */
  async submitBooking(input: BookingFormInput): Promise<void> {
    await this.fillBookingDetails(input);
    await this.confirmBookingBtn.click();
  }

  /**
   * Submits a natural-language question to the RAG Policy Assistant UI.
   */
  async askPolicyAssistant(question: string): Promise<void> {
    await this.ragInput.fill(question);
    await this.ragSubmitBtn.click();
    await expect(this.ragAnswer).toBeVisible();
  }
}
