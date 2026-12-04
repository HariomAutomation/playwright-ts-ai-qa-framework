export interface VehicleSeed {
  id: string;
  name: string;
  dailyRateInr: number;
  available: boolean;
}

export interface GeneratedBookingCase {
  caseId: string;
  category: 'valid' | 'boundary' | 'negative';
  scenario: string;
  payload: {
    vehicleId: string;
    customerName: string;
    days: number;
    includeInsurance: boolean;
    promoCode: string;
  };
  expectedStatus: 201 | 400 | 409;
  expectedTotalInr: number | null;
}

export interface PlaywrightJsonResultEntry {
  status?: string;
  duration?: number;
  error?: { message?: string };
}

export interface PlaywrightJsonTestEntry {
  projectName?: string;
  status?: string;
  results?: PlaywrightJsonResultEntry[];
}

export interface PlaywrightJsonSpecEntry {
  title?: string;
  ok?: boolean;
  tests?: PlaywrightJsonTestEntry[];
}

export interface PlaywrightJsonSuiteEntry {
  title?: string;
  specs?: PlaywrightJsonSpecEntry[];
  suites?: PlaywrightJsonSuiteEntry[];
}

export interface PlaywrightJsonReport {
  stats?: {
    duration?: number;
  };
  suites?: PlaywrightJsonSuiteEntry[];
}

export interface ProjectSummary {
  project: string;
  total: number;
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
}

export interface TestTimingEntry {
  title: string;
  project: string;
  durationMs: number;
  outcome: string;
}

export interface FailureDiagnostic {
  title: string;
  project: string;
  message: string;
}

export interface ReportSummary {
  total: number;
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  passRatePct: number;
  durationMs: number;
  projects: ProjectSummary[];
  slowestTests: TestTimingEntry[];
  failures: FailureDiagnostic[];
}

export function calculateExpectedFare(
  dailyRateInr: number,
  days: number,
  includeInsurance: boolean,
  promoCode = ''
): { baseFare: number; insuranceFee: number; discountInr: number; totalInr: number; promoApplied: boolean } {
  if (!Number.isFinite(dailyRateInr) || dailyRateInr <= 0) {
    throw new Error(`Invalid dailyRateInr: ${dailyRateInr}`);
  }
  if (!Number.isInteger(days) || days < 1 || days > 30) {
    throw new Error(`Rental days must be an integer between 1 and 30 (received ${days})`);
  }

  const baseFare = dailyRateInr * days;
  const insuranceFee = includeInsurance ? 350 * days : 0;
  const normalizedPromo = promoCode.trim().toUpperCase();
  const discountInr = normalizedPromo === 'SAVE10' ? Math.round(baseFare * 0.1) : 0;
  const totalInr = baseFare + insuranceFee - discountInr;

  return {
    baseFare,
    insuranceFee,
    discountInr,
    totalInr,
    promoApplied: discountInr > 0
  };
}

export function generateBookingTestCases(vehicles: VehicleSeed[]): GeneratedBookingCase[] {
  if (!Array.isArray(vehicles) || vehicles.length === 0) {
    throw new Error('Cannot generate test cases from an empty vehicle list');
  }

  const availableVehicle = vehicles.find((v) => v.available);
  if (!availableVehicle) {
    throw new Error('At least one available vehicle is required to generate positive/boundary test cases');
  }
  const unavailableVehicle = vehicles.find((v) => !v.available);

  const minBoundaryFare = calculateExpectedFare(availableVehicle.dailyRateInr, 1, false, '');
  const maxBoundaryFare = calculateExpectedFare(availableVehicle.dailyRateInr, 30, true, 'SAVE10');
  const promoCaseInsensitiveFare = calculateExpectedFare(availableVehicle.dailyRateInr, 3, true, ' save10 ');

  const cases: GeneratedBookingCase[] = [
    {
      caseId: 'TC-GEN-01',
      category: 'valid',
      scenario: `${availableVehicle.name} 3-day booking with lowercase padded promo`,
      payload: {
        vehicleId: availableVehicle.id,
        customerName: 'Ananya Verma',
        days: 3,
        includeInsurance: true,
        promoCode: ' save10 '
      },
      expectedStatus: 201,
      expectedTotalInr: promoCaseInsensitiveFare.totalInr
    },
    {
      caseId: 'TC-GEN-02',
      category: 'boundary',
      scenario: `Minimum 1-day boundary booking without insurance (${availableVehicle.name})`,
      payload: {
        vehicleId: availableVehicle.id,
        customerName: 'Karan Mehta',
        days: 1,
        includeInsurance: false,
        promoCode: ''
      },
      expectedStatus: 201,
      expectedTotalInr: minBoundaryFare.totalInr
    },
    {
      caseId: 'TC-GEN-03',
      category: 'boundary',
      scenario: `Maximum 30-day boundary booking with insurance & SAVE10 (${availableVehicle.name})`,
      payload: {
        vehicleId: availableVehicle.id,
        customerName: 'Meera Iyer',
        days: 30,
        includeInsurance: true,
        promoCode: 'SAVE10'
      },
      expectedStatus: 201,
      expectedTotalInr: maxBoundaryFare.totalInr
    },
    {
      caseId: 'TC-GEN-04',
      category: 'negative',
      scenario: 'Below-minimum days boundary (days = 0) rejected with 400',
      payload: {
        vehicleId: availableVehicle.id,
        customerName: 'Rahul Joshi',
        days: 0,
        includeInsurance: false,
        promoCode: ''
      },
      expectedStatus: 400,
      expectedTotalInr: null
    },
    {
      caseId: 'TC-GEN-05',
      category: 'negative',
      scenario: 'Above-maximum days boundary (days = 31) rejected with 400',
      payload: {
        vehicleId: availableVehicle.id,
        customerName: 'Rahul Joshi',
        days: 31,
        includeInsurance: false,
        promoCode: ''
      },
      expectedStatus: 400,
      expectedTotalInr: null
    },
    {
      caseId: 'TC-GEN-06',
      category: 'negative',
      scenario: 'Blank customer name rejected with 400',
      payload: {
        vehicleId: availableVehicle.id,
        customerName: '   ',
        days: 2,
        includeInsurance: true,
        promoCode: ''
      },
      expectedStatus: 400,
      expectedTotalInr: null
    }
  ];

  if (unavailableVehicle) {
    cases.push({
      caseId: 'TC-GEN-07',
      category: 'negative',
      scenario: `Maintenance vehicle (${unavailableVehicle.name}) rejected with 409 Conflict`,
      payload: {
        vehicleId: unavailableVehicle.id,
        customerName: 'Sonal Kapoor',
        days: 2,
        includeInsurance: false,
        promoCode: ''
      },
      expectedStatus: 409,
      expectedTotalInr: null
    });
  }

  return cases;
}

function stripAnsi(text: string): string {
  return text.replace(/\u001b\[[0-9;]*m/g, '');
}

function extractDiagnosticLine(rawMessage: string): string {
  const cleaned = stripAnsi(rawMessage);
  const firstNonEmpty = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  return (firstNonEmpty || cleaned.trim()).slice(0, 180);
}

export function summarizePlaywrightReport(rawReport: PlaywrightJsonReport | null | undefined): ReportSummary {
  const safeReport: PlaywrightJsonReport =
    rawReport && typeof rawReport === 'object' ? rawReport : {};
  const projectMap = new Map<string, ProjectSummary>();
  const timings: TestTimingEntry[] = [];
  const failures: FailureDiagnostic[] = [];

  let total = 0;
  let passed = 0;
  let failed = 0;
  let flaky = 0;
  let skipped = 0;
  let summedDurationMs = 0;

  function ensureProject(project: string): ProjectSummary {
    const existing = projectMap.get(project);
    if (existing) return existing;
    const created: ProjectSummary = { project, total: 0, passed: 0, failed: 0, flaky: 0, skipped: 0 };
    projectMap.set(project, created);
    return created;
  }

  function walkSuite(suite: PlaywrightJsonSuiteEntry, parents: string[]): void {
    const suiteTitle = suite.title ? suite.title.trim() : '';
    const nextParents = suiteTitle && !suiteTitle.endsWith('.spec.ts') ? [...parents, suiteTitle] : parents;

    for (const spec of suite.specs ?? []) {
      const fullTitle = [...nextParents, spec.title || 'Unnamed spec'].join(' > ');
      for (const testEntry of spec.tests ?? []) {
        const project = testEntry.projectName || 'default';
        const projStats = ensureProject(project);
        const results = testEntry.results ?? [];
        const lastResult = results[results.length - 1];
        const durationMs = results.reduce((sum, r) => sum + Math.max(0, Number(r.duration) || 0), 0);
        const outcome = testEntry.status || (spec.ok ? 'expected' : 'unexpected');

        total += 1;
        projStats.total += 1;
        summedDurationMs += durationMs;

        if (outcome === 'expected') {
          passed += 1;
          projStats.passed += 1;
        } else if (outcome === 'flaky') {
          flaky += 1;
          projStats.flaky += 1;
        } else if (outcome === 'skipped') {
          skipped += 1;
          projStats.skipped += 1;
        } else {
          failed += 1;
          projStats.failed += 1;
          const rawMsg = lastResult?.error?.message || `Test failed with status "${outcome}"`;
          failures.push({
            title: fullTitle,
            project,
            message: extractDiagnosticLine(rawMsg)
          });
        }

        timings.push({
          title: fullTitle,
          project,
          durationMs,
          outcome
        });
      }
    }

    for (const child of suite.suites ?? []) {
      walkSuite(child, nextParents);
    }
  }

  for (const rootSuite of safeReport.suites ?? []) {
    walkSuite(rootSuite, []);
  }

  const durationMs =
    typeof safeReport.stats?.duration === 'number' && safeReport.stats.duration > 0
      ? Math.round(safeReport.stats.duration)
      : Math.round(summedDurationMs);

  const passRatePct = total === 0 ? 0 : Number((((passed + flaky) / total) * 100).toFixed(1));
  const slowestTests = [...timings].sort((a, b) => b.durationMs - a.durationMs).slice(0, 5);

  return {
    total,
    passed,
    failed,
    flaky,
    skipped,
    passRatePct,
    durationMs,
    projects: Array.from(projectMap.values()),
    slowestTests,
    failures
  };
}

export function formatMarkdownSummary(summary: ReportSummary): string {
  const lines: string[] = [
    '## Playwright Execution Summary',
    '',
    `- **Total Tests:** ${summary.total}`,
    `- **Passed:** ${summary.passed} | **Failed:** ${summary.failed} | **Flaky:** ${summary.flaky} | **Skipped:** ${summary.skipped}`,
    `- **Pass Rate:** ${summary.passRatePct}% | **Duration:** ${(summary.durationMs / 1000).toFixed(2)}s`,
    ''
  ];

  if (summary.projects.length > 0) {
    lines.push(
      '### Breakdown by Project',
      '',
      '| Project | Total | Passed | Failed | Flaky | Skipped |',
      '| --- | ---: | ---: | ---: | ---: | ---: |'
    );
    for (const p of summary.projects) {
      lines.push(`| ${p.project} | ${p.total} | ${p.passed} | ${p.failed} | ${p.flaky} | ${p.skipped} |`);
    }
    lines.push('');
  }

  if (summary.slowestTests.length > 0) {
    lines.push('### Slowest Tests', '');
    for (const t of summary.slowestTests.slice(0, 3)) {
      lines.push(`- **[${t.project}]** ${t.title} (\`${Math.round(t.durationMs)}ms\`)`);
    }
    lines.push('');
  }

  if (summary.failures.length > 0) {
    lines.push('### Failures', '');
    for (const fail of summary.failures) {
      lines.push(`- **[${fail.project}]** ${fail.title}: \`${fail.message}\``);
    }
    lines.push('');
  }

  return lines.join('\n');
}
