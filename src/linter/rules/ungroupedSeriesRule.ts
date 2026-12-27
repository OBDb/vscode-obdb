import * as jsonc from 'jsonc-parser';
import { ILinterRule, LintResult, LinterRuleConfig, LintSeverity } from './rule';

const PART = /\b(cell|module|block)s?\b/i;
const SMALLEST_SERIES = 4;

/** Finds numbered battery cells or modules that no signal group collects. */
export class UngroupedSeriesRule implements ILinterRule {
  public getConfig(): LinterRuleConfig {
    return {
      id: 'ungrouped-series',
      name: 'Ungrouped Series',
      description: 'Finds numbered cells or modules without a signalGroups entry',
      severity: LintSeverity.Information,
      enabled: true,
    };
  }

  public validateDocument(rootNode: jsonc.Node): LintResult[] | null {
    const commands = jsonc.findNodeAtLocation(rootNode, ['commands'])?.children ?? [];
    const groups: { matchingRegex?: string }[] = jsonc.getNodeValue(rootNode).signalGroups ?? [];
    const patterns = groups.flatMap(group => {
      try {
        return group.matchingRegex ? [new RegExp(group.matchingRegex)] : [];
      } catch {
        return [];
      }
    });

    const series = new Map<string, Map<string, jsonc.Node>>();
    for (const command of commands) {
      for (const signal of jsonc.findNodeAtLocation(command, ['signals'])?.children ?? []) {
        const { id, name } = jsonc.getNodeValue(signal);
        if (typeof id !== 'string' || typeof name !== 'string' || !PART.test(name)) {
          continue;
        }
        if (!/\d/.test(id) || patterns.some(pattern => pattern.test(id))) {
          continue;
        }
        // Every number is masked, so cell 3 of module 5 and cell 1 of module 9
        // land in the same set.
        const key = id.replace(/\d+/g, '#');
        const members = series.get(key) ?? new Map<string, jsonc.Node>();
        members.set(id, signal);
        series.set(key, members);
      }
    }

    const results: LintResult[] = [];
    for (const members of series.values()) {
      if (members.size < SMALLEST_SERIES) {
        continue;
      }
      const ids = [...members.keys()];
      results.push({
        ruleId: this.getConfig().id,
        message: `These ${ids.length} signals look like a set (\`${ids[0]}\` to \`${ids[ids.length - 1]}\`). A \`signalGroups\` entry lets apps show them together. A maintainer can add it.`,
        node: members.get(ids[0])!,
      });
    }
    return results.length > 0 ? results : null;
  }
}
