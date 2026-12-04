import { test, expect } from '@playwright/test';
import {
  assertBookingContract,
  assertVehicleContract,
  BookingContract,
  VehicleContract
} from '../../src/utils/contractValidator';

test.describe('Car Rental System - REST API & Contract Validation Suite', () => {
  test('GET /api/vehicles returns valid contract and supports filtering', async ({ request }) => {
    const allRes = await request.get('/api/vehicles');
    expect(allRes.status()).toBe(200);

    const allBody = (await allRes.json()) as { count: number; vehicles: VehicleContract[] };
    expect(allBody.count).toBe(4);
    for (const vehicle of allBody.vehicles) {
      assertVehicleContract(vehicle);
    }

    const evRes = await request.get('/api/vehicles?category=EV&available=true');
    expect(evRes.status()).toBe(200);
    const evBody = (await evRes.json()) as { count: number; vehicles: VehicleContract[] };
    expect(evBody.count).toBe(1);
    expect(evBody.vehicles[0].id).toBe('veh-ev-03');
  });

  test('POST /api/bookings creates reservation and GET /api/bookings/:id persists state', async ({
    request
  }) => {
    const createRes = await request.post('/api/bookings', {
      data: {
        vehicleId: 'veh-sedan-01',
        customerName: 'Priya Nair',
        days: 5,
        includeInsurance: true,
        promoCode: 'SAVE10'
      }
    });

    expect(createRes.status()).toBe(201);
    const { booking } = (await createRes.json()) as { booking: BookingContract };
    assertBookingContract(booking);
    expect(booking.pricing.promoApplied).toBe(true);
    expect(booking.pricing.totalInr).toBe(11650);

    const getRes = await request.get(`/api/bookings/${booking.bookingId}`);
    expect(getRes.status()).toBe(200);
    const fetched = (await getRes.json()) as { booking: BookingContract };
    expect(fetched.booking.bookingId).toBe(booking.bookingId);
    expect(fetched.booking.customerName).toBe('Priya Nair');
  });

  test('returns 409 Conflict for unavailable vehicle and 400 for invalid payloads', async ({
    request
  }) => {
    const conflictRes = await request.post('/api/bookings', {
      data: {
        vehicleId: 'veh-maint-04',
        customerName: 'Vikram Singh',
        days: 2,
        includeInsurance: false
      }
    });
    expect(conflictRes.status()).toBe(409);

    const invalidDaysRes = await request.post('/api/bookings', {
      data: {
        vehicleId: 'veh-sedan-01',
        customerName: 'Vikram Singh',
        days: 45,
        includeInsurance: false
      }
    });
    expect(invalidDaysRes.status()).toBe(400);

    const missingBookingRes = await request.get('/api/bookings/BK-999999');
    expect(missingBookingRes.status()).toBe(404);
  });

  test('chains Bearer token auth from POST /api/auth/token to DELETE /api/bookings/:id and rejects unauthorized calls', async ({
    request
  }) => {
    const badAuthRes = await request.post('/api/auth/token', {
      data: { username: 'qa-automation', apiKey: 'wrong-key' }
    });
    expect(badAuthRes.status()).toBe(401);

    const createRes = await request.post('/api/bookings', {
      data: {
        vehicleId: 'veh-ev-03',
        customerName: 'Kabir Malhotra',
        days: 2,
        includeInsurance: false
      }
    });
    expect(createRes.status()).toBe(201);
    const { booking } = (await createRes.json()) as { booking: BookingContract };

    const unauthDeleteRes = await request.delete(`/api/bookings/${booking.bookingId}`);
    expect(unauthDeleteRes.status()).toBe(401);

    const authRes = await request.post('/api/auth/token', {
      data: {
        username: 'qa-automation',
        apiKey: process.env.DEMO_API_KEY || 'driveflow-qa-key-2026'
      }
    });
    expect(authRes.status()).toBe(200);
    const authBody = (await authRes.json()) as { token: string; tokenType: string; scope: string };
    expect(authBody.tokenType).toBe('Bearer');
    expect(authBody.token).toMatch(/^dfqa_/);

    const deleteRes = await request.delete(`/api/bookings/${booking.bookingId}`, {
      headers: { Authorization: `Bearer ${authBody.token}` }
    });
    expect(deleteRes.status()).toBe(200);
    const deleteBody = (await deleteRes.json()) as { deleted: boolean; bookingId: string };
    expect(deleteBody.deleted).toBe(true);
    expect(deleteBody.bookingId).toBe(booking.bookingId);

    const verifyGoneRes = await request.get(`/api/bookings/${booking.bookingId}`);
    expect(verifyGoneRes.status()).toBe(404);

    const deleteMissingRes = await request.delete('/api/bookings/BK-999999', {
      headers: { Authorization: `Bearer ${authBody.token}` }
    });
    expect(deleteMissingRes.status()).toBe(404);
  });
});
