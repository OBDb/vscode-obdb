import { checkPullRequest, PullRequest } from './checkPullRequest';
import { notices, summary } from './report';

const reading = { id: 'EX_ATF_T', path: 'Transmission', name: 'Transmission fluid temperature', suggestedMetric: 'transmissionFluidTemperature', fmt: { len: 8, max: 215, min: -40, add: -40, unit: 'celsius' } };
const command = (overrides: any = {}, signal: any = {}) => ({
  hdr: '7E1', rax: '7E9', cmd: { '22': '1234' }, dbg: true, freq: 5, signals: [{ ...reading, ...signal }], ...overrides,
});
const file = (...commands: any[]) => JSON.stringify({ commands }, null, 1);

let failures = 0;
function expect(name: string, actual: any, expected: any): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    failures += 1;
    console.error(`FAIL ${name}\n  expected ${JSON.stringify(expected)}\n  got      ${JSON.stringify(actual)}`);
  } else {
    console.log(`ok   ${name}`);
  }
}

function checks(head: string, base = file(), overrides: Partial<PullRequest> = {}): string[] {
  return checkPullRequest({
    repo: 'Example-Wagon', signalsets: [{ path: 'signalsets/v3/default.json', base, head }],
    replies: [], isFromFork: true, ...overrides,
  }).map(finding => finding.check);
}

expect('A plain debug reading is fine', checks(file(command())), []);
expect('What main already has is not reported', checks(file(command({ dbg: undefined })), file(command({ dbg: undefined }))), []);
expect('A new command without dbg', checks(file(command({ dbg: undefined }))), ['missing-debug']);
expect('A missing metric', checks(file(command({}, { suggestedMetric: undefined }))), ['missing-metric']);
expect('A provisional word', checks(file(command({}, { name: 'Clutch temperature, candidate', suggestedMetric: undefined }))), ['provisional-word']);
expect('Title case',
  checks(file(command({}, { name: 'Clutch Temperature', suggestedMetric: undefined }))), ['signal-sentence-case']);
expect('Names and acronyms keep their capitals',
  checks(file(command({}, { name: 'Clutch temperature, Cummins TCM, DC-DC NOx', suggestedMetric: undefined }))), []);
expect('A limit rounded up in its last decimal',
  checks(file(command({ signals: [{ id: 'EX_P', path: 'Engine', name: 'Rail pressure', fmt: { len: 8, max: 23.1819, div: 11, unit: 'bars' } }] }))), []);
expect('A misspelled word',
  checks(file(command({}, { name: 'Clutch temprature', suggestedMetric: undefined }))), ['signal-name-typo']);
expect('Words the trade uses',
  checks(file(command({}, { name: 'Aftertreatment PHEV setpoint DADD', suggestedMetric: undefined }))), []);
expect('A converted formula',
  checks(file(command({}, { fmt: { len: 8, max: 401, min: -58, mul: 9, div: 5, add: -58, unit: 'fahrenheit' } }))), ['converted-unit']);
expect('A Nissan without a session', checks(file(command()), file(), { repo: 'Nissan-Example' }), ['missing-session']);
expect('A Nissan with a session', checks(file(command({ din: 'C0', dout: '81' })), file(), { repo: 'Nissan-Example' }), []);
expect('Cells without a group', checks(file(command({ signals: [1, 2, 3, 4].map(n => ({
  id: `EX_CELL_V_${n}`, path: 'Battery', name: `Cell ${n} voltage`, fmt: { bix: (n - 1) * 8, len: 8, max: 5.1, div: 50, unit: 'volts' },
})) }))), ['ungrouped-series']);

const reply = { path: 'tests/test_cases/2016/commands/7E1.7E9.221234.yaml', added: false, addedLines: ['- response: 7E904621234', '3C'] };
expect('A reply from a fork', checks(file(), file(), { replies: [reply] }), ['hand-added-replies']);
expect('A reply from the update job', checks(file(), file(), { replies: [reply], isFromFork: false }), []);
expect('A corrected value', checks(file(), file(), { replies: [{ ...reply, addedLines: ['    EX_ATF_T: 20.0'] }] }), []);
expect('A file that is not JSON', checks('oops'), []);

const long = Array.from({ length: 25 }, (_, n) => ({ check: 'a', message: `100%, line ${n}`, file: 'a,b.json', line: n + 1 }));
expect('One notice for a check, escaped', notices(long),
  ['::notice file=a%2Cb.json,line=1,title=Suggestion::100%25, line 0 There are 24 more like this in the check\'s summary.']);
expect('The summary stops at twenty', summary(long).trimEnd().split('\n').pop(), '- And 5 more like these.');
const same = [3, 9, 40, 41, 42].map(line => ({ check: 'a', message: 'Typo', file: 'a.json', line }));
expect('A repeated message is one notice', notices(same),
  ['::notice file=a.json,line=3,title=Suggestion::Typo The same on 4 more lines.']);
expect('And one line of the summary', summary(same).trimEnd().split('\n').pop(), '- Lines 3, 9, 40 and 2 more: Typo');
expect('Nothing to say', summary([]), '');

if (failures > 0) {
  process.exitCode = 1;
}
