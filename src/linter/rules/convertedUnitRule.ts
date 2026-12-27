import * as jsonc from 'jsonc-parser';
import { ILinterRule, LintResult, LinterRuleConfig, LintSeverity, Signal } from './rule';

interface MetricUnit {
  /** The unit as signals.json spells it. */
  unit: string;
  /** How many metric units one imperial unit is. */
  factor: number;
  /** Added to the imperial value before it is scaled. */
  shift: number;
}

const METRIC: { [unit: string]: MetricUnit[] } = {
  fahrenheit: [{ unit: 'celsius', factor: 5 / 9, shift: -32 }],
  psi: [{ unit: 'kilopascal', factor: 6.894757, shift: 0 }, { unit: 'bars', factor: 0.06894757, shift: 0 }],
  gallons: [{ unit: 'liters', factor: 3.785412, shift: 0 }],
  miles: [{ unit: 'kilometers', factor: 1.609344, shift: 0 }],
  milesPerHour: [{ unit: 'kilometersPerHour', factor: 1.609344, shift: 0 }],
  poundFoot: [{ unit: 'newtonMeters', factor: 1.355818, shift: 0 }],
};

/** The steps car makers use: 1, a simple fraction of 1, or a small whole number. */
const SIMPLE_STEPS: { mul: number; div: number }[] = [
  ...[1, 2, 4, 5, 8, 10, 16, 20, 25, 32, 40, 50, 64, 80, 100, 128, 160, 200, 256, 500, 512, 1000, 1024, 2000, 4096]
    .map(div => ({ mul: 1, div })),
  ...[2, 4, 5, 8, 10, 16, 20, 25, 32, 50, 64, 100].map(mul => ({ mul, div: 1 })),
];
const TOLERANCE = 0.002;

function simpleStep(step: number): { mul: number; div: number } | undefined {
  return SIMPLE_STEPS.find(s => Math.abs(step / (s.mul / s.div) - 1) < TOLERANCE);
}

/**
 * Finds formulas that turn a metric number from the car into °F, psi, gallons,
 * miles or pound-feet. It only speaks up when the same formula is simple in
 * metric units and isn't simple as written.
 */
export class ConvertedUnitRule implements ILinterRule {
  public getConfig(): LinterRuleConfig {
    return {
      id: 'converted-unit',
      name: 'Converted Unit',
      description: 'Finds metric values that are written as a converted °F, psi, gallon, mile or pound-foot formula',
      severity: LintSeverity.Information,
      enabled: true,
    };
  }

  public validateSignal(signal: Signal, node: jsonc.Node): LintResult | null {
    const fmt = signal.fmt;
    const fmtNode = jsonc.findNodeAtLocation(node, ['fmt']);
    const candidates = fmt?.unit ? METRIC[fmt.unit] : undefined;
    if (!fmt || !fmtNode || !candidates) {
      return null;
    }
    const mul = fmt.mul ?? 1;
    const div = fmt.div ?? 1;
    const add = fmt.add ?? 0;
    const written = mul / div;
    if (simpleStep(written)) {
      return null;
    }
    for (const metric of candidates) {
      const step = simpleStep(written * metric.factor);
      const offset = (add + metric.shift) * metric.factor;
      const roundOffset = Math.round(offset * 2) / 2;
      if (!step || Math.abs(offset - roundOffset) > 0.15) {
        continue;
      }
      const parts = [
        step.mul !== 1 ? `"mul": ${step.mul}` : '',
        step.div !== 1 ? `"div": ${step.div}` : '',
        roundOffset !== 0 ? `"add": ${roundOffset}` : '',
        `"unit": "${metric.unit}"`,
      ].filter(part => part !== '');
      return {
        ruleId: this.getConfig().id,
        message: `The formula of ${signal.id} turns a metric number into ${fmt.unit}. Please use the car's own scale: \`${parts.join(', ')}\`. The \`max\` and \`min\` change with it.`,
        node: fmtNode,
      };
    }
    return null;
  }
}
