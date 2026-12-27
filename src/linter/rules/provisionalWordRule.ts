import * as jsonc from 'jsonc-parser';
import { ILinterRule, LintResult, LinterRuleConfig, LintSeverity, Signal } from './rule';

/** "test" counts only in brackets: "Knock sensor 1 test" is a real reading. */
const NAME_WORDS = /\b(candidate|experimental|trial|unverified|unconfirmed|provisional)\b|\(test\)/i;
const DESCRIPTION_WORDS = /\b(candidate|experimental|unverified)\b/i;

/** Finds words that say a reading isn't confirmed yet, which "dbg" already says. */
export class ProvisionalWordRule implements ILinterRule {
  public getConfig(): LinterRuleConfig {
    return {
      id: 'provisional-word',
      name: 'Provisional Word',
      description: 'Finds words such as "candidate" or "experimental" in names and descriptions',
      severity: LintSeverity.Information,
      enabled: true,
    };
  }

  public validateSignal(signal: Signal, node: jsonc.Node): LintResult[] | null {
    const results: LintResult[] = [];
    const nameNode = jsonc.findNodeAtLocation(node, ['name']);
    const inName = nameNode && typeof signal.name === 'string' ? signal.name.match(NAME_WORDS) : null;
    if (nameNode && inName) {
      const word = inName[0].replace(/[()]/g, '');
      results.push({
        ruleId: this.getConfig().id,
        message: `"${signal.name}" contains the word "${word}". \`"dbg": true\` already marks a reading as unconfirmed, so the name can just say what is measured.`,
        node: nameNode,
      });
    }
    const descriptionNode = jsonc.findNodeAtLocation(node, ['description']);
    const inDescription = descriptionNode && typeof signal.description === 'string'
      ? signal.description.match(DESCRIPTION_WORDS) : null;
    if (descriptionNode && inDescription) {
      results.push({
        ruleId: this.getConfig().id,
        message: `The description of ${signal.id} contains the word "${inDescription[0]}". \`"dbg": true\` already marks a reading as unconfirmed, so the description can leave it out.`,
        node: descriptionNode,
      });
    }
    return results.length > 0 ? results : null;
  }
}
