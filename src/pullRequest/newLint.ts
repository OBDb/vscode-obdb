import * as jsonc from 'jsonc-parser';
import { CliSignalLinter } from '../linter/linterCli';
import { LintResult } from '../linter/rules/rule';
import { Finding } from './finding';
import { SignalsetFile } from './signalsetFile';

function lint(file: SignalsetFile): LintResult[] {
  const commands = file.root && jsonc.findNodeAtLocation(file.root, ['commands']);
  if (!file.root || !commands) {
    return [];
  }
  const linter = new CliSignalLinter();
  const results = [...linter.lintDocument(file.root), ...linter.lintCommands(commands)];
  for (const { value, node } of file.commands) {
    const signals = (jsonc.findNodeAtLocation(node, ['signals'])?.children ?? [])
      .map(signalNode => ({ signal: jsonc.getNodeValue(signalNode), node: signalNode }));
    results.push(...linter.lintCommand(value, node, signals));
    results.push(...signals.flatMap(({ signal, node: signalNode }) => linter.lintSignal(signal, signalNode)));
  }
  return results;
}

/**
 * What the linter says about `head` that it didn't say about `base`. A message
 * that appears more often than before counts as many times as it was added.
 */
export function newLint(base: SignalsetFile, head: SignalsetFile): Finding[] {
  const known = new Map<string, number>();
  const keyOf = (result: LintResult) => `${result.ruleId}\n${result.message}`;
  for (const result of lint(base)) {
    known.set(keyOf(result), (known.get(keyOf(result)) ?? 0) + 1);
  }
  return lint(head).flatMap(result => {
    const left = known.get(keyOf(result)) ?? 0;
    if (left > 0) {
      known.set(keyOf(result), left - 1);
      return [];
    }
    const node = Array.isArray(result.node) ? result.node[0] : result.node;
    return [{ check: result.ruleId, message: result.message, file: head.path, line: head.lineOf(node) }];
  });
}
