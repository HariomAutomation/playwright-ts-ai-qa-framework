import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import {
  calculateExpectedFare,
  formatMarkdownSummary,
  generateBookingTestCases,
  summarizePlaywrightReport,
  type PlaywrightJsonReport,
  type VehicleSeed
} from '../../src/utils/qaToolkit';
import { assertBookingContract, type BookingContract } from '../../src/utils/contractValidator';

test.describe('Custom QA Utility (qaToolkit) - Unit, Edge-Case & Integration Suite', () => {
  test('generates boundary and negative cases from catalog and validates them against live API', async ({
    request
  }) => {
    const vehiclesRes = await request.get('/api/vehicles');
    expect(vehiclesRes.status()).toBe(200);
    const { vehicles } = (await vehiclesRes.json()) as { vehicles: VehicleSeed[] };

    const generated = generateBookingTestCases(vehicles);
    expect(generated.length).toBeGreaterThanOrEqual(7);

    for (const tc of generated) {
      const res = await request.post('/api/bookings', { data: tc.payload });
      expect(res.status(), `${tc.caseId}: ${tc.scenario}`).toBe(tc.expectedStatus);

      if (tc.expectedStatus === 201) {
        const { booking } = (await res.json()) as { booking: BookingContract };
        assertBookingContract(booking);
        expect(booking.pricing.totalInr).toBe(tc.expectedTotalInr);
      }
    }
  });

  test('rejects invalid inputs and boundary violations in fare and generator helpers', () => {
    expect(() => calculateExpectedFare(0, 2, false)).toThrow(/dailyRateInr/i);
    expect(() => calculateExpectedFare(2000, 0, false)).toThrow(/between 1 and 30/i);
    expect(() => calculateExpectedFare(2000, 31, false)).toThrow(/between 1 and 30/i);
    expect(() => calculateExpectedFare(2000, 2.5, false)).toThrow(/between 1 and 30/i);

    expect(() => generateBookingTestCases([])).toThrow(/empty vehicle list/i);
    expect(() =>
      generateBookingTestCases([
        { id: 'veh-down', name: 'In Service', dailyRateInr: 3000, available: false }
      ])
    ).toThrow(/At least one available vehicle/i);
  });

  test('summarizes null, empty, nested, flaky, skipped, and failed Playwright JSON reports accurately', () => {
    const nullSummary = summarizePlaywrightReport(null);
    expect(nullSummary.total).toBe(0);
    expect(nullSummary.passRatePct).toBe(0);

    const emptySummary = summarizePlaywrightReport({});
    expect(emptySummary.total).toBe(0);
    expect(emptySummary.passRatePct).toBe(0);
    expect(emptySummary.failures).toEqual([]);

    const sampleReport: PlaywrightJsonReport = {
      stats: { duration: 4200 },
      suites: [
        {
          title: 'tests/ui/car-rental-e2e.spec.ts',
          suites: [
            {
              title: 'Checkout Suite',
              specs: [
                {
                  title: 'validates booking',
                  ok: true,
                  tests: [
                    {
                      projectName: 'ui-chromium',
                      status: 'expected',
                      results: [{ status: 'passed', duration: 900 }]
                    }
                  ]
                },
                {
                  title: 'recovers on retry',
                  ok: true,
                  tests: [
                    {
                      projectName: 'ui-chromium',
                      status: 'flaky',
                      results: [
                        { status: 'failed', duration: 600 },
                        { status: 'passed', duration: 700 }
                      ]
                    }
                  ]
                }
              ]
            }
          ],
          specs: [
            {
              title: 'skipped check',
              ok: true,
              tests: [{ projectName: 'api', status: 'skipped', results: [{ status: 'skipped', duration: 0 }] }]
            },
            {
              title: 'failing contract check',
              ok: false,
              tests: [
                {
                  projectName: 'api',
                  status: 'unexpected',
                  results: [
                    {
                      status: 'failed',
                      duration: 120,
                      error: { message: '\n\u001b[31mExpected 201, received 500\u001b[39m\nstack line' }
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    };

    const summary = summarizePlaywrightReport(sampleReport);
    expect(summary.total).toBe(4);
    expect(summary.passed).toBe(1);
    expect(summary.flaky).toBe(1);
    expect(summary.skipped).toBe(1);
    expect(summary.failed).toBe(1);
    expect(summary.passRatePct).toBe(50);
    expect(summary.durationMs).toBe(4200);
    expect(summary.slowestTests[0].title).toContain('recovers on retry');
    expect(summary.failures[0].message).toBe('Expected 201, received 500');

    const md = formatMarkdownSummary(summary);
    expect(md).toContain('## Playwright Execution Summary');
    expect(md).toContain('| ui-chromium | 2 | 1 | 0 | 1 | 0 |');
    expect(md).toContain('| api | 2 | 0 | 1 | 0 | 1 |');
    expect(md).toContain('### Slowest Tests');
    expect(md).toContain('Expected 201, received 500');
  });

  test('CLI generates valid JSON testdata and gracefully handles missing/malformed files and unknown commands', () => {
    const cliPath = path.resolve(process.cwd(), 'src/utils/qaToolkitCli.ts');
    const nodeFlags = ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', cliPath];
    const stdout = execFileSync(process.execPath, [...nodeFlags, 'testdata'], { encoding: 'utf8' });
    const parsed = JSON.parse(stdout) as { count: number; cases: Array<{ caseId: string }> };
    expect(parsed.count).toBe(7);
    expect(parsed.cases[0].caseId).toBe('TC-GEN-01');

    let missingExit = 0;
    try {
      execFileSync(process.execPath, [...nodeFlags, 'summary', '/nonexistent/results.json'], {
        encoding: 'utf8',
        stdio: 'pipe'
      });
    } catch (err) {
      missingExit = (err as { status?: number }).status ?? 1;
    }
    expect(missingExit).toBe(1);

    const tmpBadFile = path.join(os.tmpdir(), `bad-pw-report-${Date.now()}.json`);
    fs.writeFileSync(tmpBadFile, '{not valid json', 'utf8');
    let badJsonExit = 0;
    try {
      execFileSync(process.execPath, [...nodeFlags, 'summary', tmpBadFile], {
        encoding: 'utf8',
        stdio: 'pipe'
      });
    } catch (err) {
      badJsonExit = (err as { status?: number }).status ?? 1;
    } finally {
      fs.rmSync(tmpBadFile, { force: true });
    }
    expect(badJsonExit).toBe(1);

    let unknownCmdExit = 0;
    try {
      execFileSync(process.execPath, [...nodeFlags, 'unknown-command'], {
        encoding: 'utf8',
        stdio: 'pipe'
      });
    } catch (err) {
      unknownCmdExit = (err as { status?: number }).status ?? 1;
    }
    expect(unknownCmdExit).toBe(1);
  });
});
