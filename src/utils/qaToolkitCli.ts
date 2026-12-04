import fs from 'node:fs';
import path from 'node:path';
import {
  formatMarkdownSummary,
  generateBookingTestCases,
  summarizePlaywrightReport,
  type PlaywrightJsonReport,
  type VehicleSeed
} from './qaToolkit.ts';

const DEFAULT_VEHICLES: VehicleSeed[] = [
  { id: 'veh-sedan-01', name: 'Honda City ZX', dailyRateInr: 2200, available: true },
  { id: 'veh-suv-02', name: 'Mahindra XUV700', dailyRateInr: 3600, available: true },
  { id: 'veh-ev-03', name: 'Tata Nexon EV Max', dailyRateInr: 2800, available: true },
  { id: 'veh-maint-04', name: 'Toyota Innova Hycross', dailyRateInr: 4100, available: false }
];

function runCli(argv: string[]): number {
  const command = argv[2] || 'help';

  if (command === 'testdata') {
    const cases = generateBookingTestCases(DEFAULT_VEHICLES);
    console.log(JSON.stringify({ generatedAt: new Date().toISOString(), count: cases.length, cases }, null, 2));
    return 0;
  }

  if (command === 'summary') {
    const args = argv.slice(3);
    const strict = args.includes('--strict');
    const pathArg = args.find((a) => !a.startsWith('--'));
    const reportPath = path.resolve(pathArg || 'test-results/results.json');
    if (!fs.existsSync(reportPath)) {
      console.error(`Report file not found: ${reportPath}. Run "npm test" first.`);
      return 1;
    }

    let parsed: PlaywrightJsonReport;
    try {
      parsed = JSON.parse(fs.readFileSync(reportPath, 'utf8')) as PlaywrightJsonReport;
    } catch (err) {
      console.error(`Failed to parse JSON report at ${reportPath}:`, err instanceof Error ? err.message : err);
      return 1;
    }

    const summary = summarizePlaywrightReport(parsed);
    const markdown = formatMarkdownSummary(summary);
    console.log(markdown);
    return strict && summary.failed > 0 ? 1 : 0;
  }

  if (command === 'help' || command === '--help' || command === '-h') {
    console.log('Usage: node src/utils/qaToolkitCli.ts <testdata|summary> [results.json] [--strict]');
    return 0;
  }

  console.error(`Unknown command: "${command}". Usage: node src/utils/qaToolkitCli.ts <testdata|summary> [results.json] [--strict]`);
  return 1;
}

if (process.argv[1] && process.argv[1].endsWith('qaToolkitCli.ts')) {
  process.exitCode = runCli(process.argv);
}
