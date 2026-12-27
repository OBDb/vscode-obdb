import * as jsonc from 'jsonc-parser';
import { suggestMetric } from '../linter/metricSuggestions';
import { Finding } from './finding';
import { CommandEntry, SignalsetFile } from './signalsetFile';

const SESSION_MAKES = ['Nissan', 'INFINITI'];

function newCommands(base: SignalsetFile, head: SignalsetFile): CommandEntry[] {
  const known = new Set(base.commands.map(c => SignalsetFile.keyOf(c.value)));
  return head.commands.filter(c => !known.has(SignalsetFile.keyOf(c.value)));
}

function label(command: any): string {
  const [service, id] = Object.entries(command.cmd ?? {})[0] ?? ['', ''];
  return `\`${command.hdr} ${service} ${id}\``;
}

/** Up to five commands by name, then how many more there are. */
function list(commands: CommandEntry[]): string {
  const named = commands.slice(0, 5).map(c => label(c.value)).join(', ');
  return commands.length > 5 ? `${named} and ${commands.length - 5} more` : named;
}

/** New commands that nothing marks as unconfirmed. */
export function missingDebug(base: SignalsetFile, head: SignalsetFile): Finding[] {
  const found = newCommands(base, head).filter(({ value }) => !value.dbg && !value.dbgfilter);
  return found.length === 0 ? [] : [{
    check: 'missing-debug',
    message: `New without \`"dbg": true\`: ${list(found)}. Please add it unless a reply from this car confirms the value. If you have that reply, paste it in the description.`,
    file: head.path,
    line: head.lineOf(found[0].node),
  }];
}

/** Nissan engine and transmission reads that don't open a diagnostic session. */
export function missingSession(base: SignalsetFile, head: SignalsetFile, repo: string): Finding[] {
  if (!SESSION_MAKES.includes(repo.split('-')[0])) {
    return [];
  }
  const found = newCommands(base, head)
    .filter(({ value }) => ['7E0', '7E1'].includes(value.hdr) && value.cmd?.['22'] && !value.din);
  return found.length === 0 ? [] : [{
    check: 'missing-session',
    message: `Without a diagnostic session: ${list(found)}. Most Nissan and INFINITI engine and transmission reads need one. Please add \`"din": "C0", "dout": "81"\`.`,
    file: head.path,
    line: head.lineOf(found[0].node),
  }];
}

/** New or renamed signals whose name and unit plainly match a metric. */
export function missingMetric(base: SignalsetFile, head: SignalsetFile): Finding[] {
  const known = new Set(base.commands.flatMap(c => (c.value.signals ?? []).map((s: any) => `${s.id}\n${s.name}`)));
  return head.commands.flatMap(({ node }) =>
    (jsonc.findNodeAtLocation(node, ['signals'])?.children ?? []).flatMap(signalNode => {
      const signal = jsonc.getNodeValue(signalNode);
      const metric = signal.suggestedMetric || known.has(`${signal.id}\n${signal.name}`)
        ? undefined : suggestMetric(signal.name ?? '', signal.fmt?.unit);
      return metric ? [{
        check: 'missing-metric',
        message: `"${signal.name}" looks like the metric \`${metric}\`. If it is, add \`"suggestedMetric": "${metric}"\`.`,
        file: head.path,
        line: head.lineOf(signalNode),
      }] : [];
    }));
}

/** Every check that compares the commands with those on main. */
export function changedCommandChecks(base: SignalsetFile, head: SignalsetFile, repo: string): Finding[] {
  return [
    ...missingDebug(base, head),
    ...missingSession(base, head, repo),
    ...missingMetric(base, head),
  ];
}
