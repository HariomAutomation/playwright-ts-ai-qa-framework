import { expect } from '@playwright/test';

export interface VehicleContract {
  id: string;
  name: string;
  category: string;
  dailyRateInr: number;
  transmission: string;
  seats: number;
  available: boolean;
}

export interface BookingPricingContract {
  baseFare: number;
  insuranceFee: number;
  discountInr: number;
  totalInr: number;
  promoApplied: boolean;
}

export interface BookingContract {
  bookingId: string;
  vehicleId: string;
  vehicleName: string;
  customerName: string;
  days: number;
  includeInsurance: boolean;
  pricing: BookingPricingContract;
  createdAt: string;
}

export interface RagCitation {
  docId: string;
  title: string;
  excerpt: string;
}

export interface RagResponseContract {
  blocked: boolean;
  reason?: string;
  grounded?: boolean;
  answer: string;
  citations: RagCitation[];
  confidence: number;
  latencyMs: number;
}

/**
 * Validates the structure and types of a Vehicle API object.
 */
export function assertVehicleContract(vehicle: VehicleContract): void {
  expect(vehicle.id).toMatch(/^veh-/);
  expect(vehicle.name.length).toBeGreaterThan(2);
  expect(['Sedan', 'SUV', 'EV']).toContain(vehicle.category);
  expect(vehicle.dailyRateInr).toBeGreaterThan(0);
  expect(typeof vehicle.available).toBe('boolean');
}

/**
 * Validates Booking API contract and server-side fare arithmetic.
 */
export function assertBookingContract(booking: BookingContract): void {
  expect(booking.bookingId).toMatch(/^BK-\d+$/);
  expect(booking.days).toBeGreaterThanOrEqual(1);
  expect(booking.pricing.totalInr).toBe(
    booking.pricing.baseFare + booking.pricing.insuranceFee - booking.pricing.discountInr
  );
  expect(Number.isNaN(Date.parse(booking.createdAt))).toBe(false);
}

/**
 * Checks whether a RAG response contains expected grounded facts directly present
 * in the retrieved source citations (faithfulness / anti-hallucination check).
 */
export function assertRagGroundedness(
  response: RagResponseContract,
  expectedDocId: string,
  expectedFactTokens: string[]
): void {
  expect(response.blocked).toBe(false);
  expect(response.grounded).toBe(true);
  expect(response.confidence).toBeGreaterThanOrEqual(0.7);
  expect(response.citations.length).toBeGreaterThanOrEqual(1);

  const citationIds = response.citations.map((c) => c.docId);
  expect(citationIds).toContain(expectedDocId);

  const combinedExcerpts = response.citations.map((c) => c.excerpt.toLowerCase()).join(' ');
  const answerLower = response.answer.toLowerCase();

  for (const token of expectedFactTokens) {
    const normalized = token.toLowerCase();
    expect(answerLower).toContain(normalized);
    expect(combinedExcerpts).toContain(normalized);
  }
}
