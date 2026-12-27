import { Finding } from './finding';

const INTRODUCTION = 'None of these block your pull request, and a maintainer can fix them for you.';
/** GitHub shows ten notices for a step and drops the rest. */
const MOST_NOTICES = 10;
const MOST_LISTED = 20;
const MOST_LINES = 3;

/** One message, and every line it is about. */
interface Suggestion {
  message: string;
  file: string;
  lines: number[];
}

/** The suggestions of each check, with a repeated message counted once. */
function byCheck(findings: Finding[]): Suggestion[][] {
  const checks = new Map<string, Map<string, Suggestion>>();
  for (const { check, message, file, line } of findings) {
    const suggestions = checks.get(check) ?? new Map<string, Suggestion>();
    const key = `${file}\n${message}`;
    const suggestion = suggestions.get(key) ?? { message, file, lines: [] };
    if (line !== undefined) {
      suggestion.lines.push(line);
    }
    suggestions.set(key, suggestion);
    checks.set(check, suggestions);
  }
  return [...checks.values()].map(suggestions => [...suggestions.values()]);
}

function said(lines: number[]): string {
  const named = lines.slice(0, MOST_LINES).join(', ');
  const rest = lines.length - MOST_LINES;
  return `${lines.length === 1 ? 'Line' : 'Lines'} ${named}${rest > 0 ? ` and ${rest} more` : ''}`;
}

function escapeData(text: string): string {
  return text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

function escapeProperty(text: string): string {
  return escapeData(text).replace(/:/g, '%3A').replace(/,/g, '%2C');
}

/**
 * GitHub's notices, which show beside the line in the pull request. There is
 * one for each check, since a long list would push the others out.
 */
export function notices(findings: Finding[]): string[] {
  return byCheck(findings).slice(0, MOST_NOTICES).map(group => {
    const [first] = group;
    const others = first.lines.length - 1;
    const same = others > 0 ? ` The same on ${others} more ${others === 1 ? 'line' : 'lines'}.` : '';
    const more = group.length > 1 ? ` ${group.length === 2 ? 'There is 1' : `There are ${group.length - 1}`} more like this in the check's summary.` : '';
    const line = first.lines.length === 0 ? '' : `,line=${first.lines[0]}`;
    return `::notice file=${escapeProperty(first.file)}${line},title=Suggestion::${escapeData(first.message + same + more)}`;
  });
}

/** The same findings in full, as Markdown for the check's summary page. */
export function summary(findings: Finding[]): string {
  if (findings.length === 0) {
    return '';
  }
  const sections = byCheck(findings).map(group => {
    const listed = group.slice(0, MOST_LISTED).map(({ message, lines }) =>
      lines.length === 0 ? `- ${message}` : `- ${said(lines)}: ${message}`);
    const rest = group.length - listed.length;
    return [...listed, ...(rest > 0 ? [`- And ${rest} more like these.`] : [])].join('\n');
  });
  return ['### Suggestions for the lines you added', INTRODUCTION, ...sections].join('\n\n') + '\n';
}
