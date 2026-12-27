import * as unitGroups from './unitGroups';

export interface MetricSuggestion {
  metric: string;
  name: RegExp;
  units: string[];
}

/** Words for a value that isn't the live reading, such as a limit or a target. */
const NOT_THE_READING = new RegExp(
  '\\b(target|setpoint|set point|requested|request|commanded|command|desired|limit|limits|threshold|'
  + 'minimum|maximum|min|max|lowest|highest|average|avg|estimated|estimate|expected|reference|'
  + 'last|previous|initial|start|stored|freeze|trip|since|per|change|rate|difference|error|deviation|'
  + 'cell|cells|module|modules|block|blocks|sensor voltage|raw|index|uncorrected|remote|trailer)\\b', 'i');

const TEMPERATURE = unitGroups.TEMPERATURE_UNITS;
const LEVEL = ['percent', 'liters', 'gallons'];

/**
 * Names that say a metric plainly. Each is matched against the whole name, up to
 * a comma, so "Coolant temperature, radiator outlet" keeps its own meaning.
 */
export const METRIC_SUGGESTIONS: MetricSuggestion[] = [
  { metric: 'engineOilTemperature', name: /^(engine )?oil temperature$/i, units: TEMPERATURE },
  { metric: 'engineCoolantTemperature', name: /^(engine )?coolant temperature$/i, units: TEMPERATURE },
  { metric: 'transmissionFluidTemperature', name: /^(automatic )?(transmission|transaxle|gearbox)( fluid| oil)? temperature$/i, units: TEMPERATURE },
  { metric: 'intakeAirTemperature', name: /^intake air temperature$/i, units: TEMPERATURE },
  { metric: 'fuelTankLevel', name: /^(fuel( tank)? level|fuel level, volume|fuel remaining|fuel in tank|fuel tank volume)$/i, units: LEVEL },
  { metric: 'engineSpeed', name: /^engine (speed|rpm)$/i, units: ['rpm'] },
  { metric: 'speed', name: /^(vehicle )?speed$/i, units: unitGroups.SPEED_UNITS },
  { metric: 'odometer', name: /^(vehicle )?odometer$/i, units: unitGroups.DISTANCE_UNITS },
  { metric: 'frontLeftTirePressure', name: /^front left tire pressure$/i, units: unitGroups.PRESSURE_UNITS },
  { metric: 'frontRightTirePressure', name: /^front right tire pressure$/i, units: unitGroups.PRESSURE_UNITS },
  { metric: 'rearLeftTirePressure', name: /^rear left tire pressure$/i, units: unitGroups.PRESSURE_UNITS },
  { metric: 'rearRightTirePressure', name: /^rear right tire pressure$/i, units: unitGroups.PRESSURE_UNITS },
  { metric: 'frontLeftTireTemperature', name: /^front left tire temperature$/i, units: TEMPERATURE },
  { metric: 'frontRightTireTemperature', name: /^front right tire temperature$/i, units: TEMPERATURE },
  { metric: 'rearLeftTireTemperature', name: /^rear left tire temperature$/i, units: TEMPERATURE },
  { metric: 'rearRightTireTemperature', name: /^rear right tire temperature$/i, units: TEMPERATURE },
  { metric: 'stateOfCharge', name: /^((hv|high voltage|hybrid|traction) battery )?(state of charge|charge level|charge)$/i, units: ['percent'] },
  { metric: 'stateOfHealth', name: /^((hv|high voltage|hybrid|traction) battery )?(state of health|health)$/i, units: ['percent'] },
  { metric: 'tractionBatteryVoltage', name: /^(hv|high voltage|hybrid|traction) battery( pack)? voltage$/i, units: unitGroups.VOLTAGE_UNITS },
  { metric: 'tractionBatteryCurrent', name: /^(hv|high voltage|hybrid|traction) battery( pack)? current$/i, units: unitGroups.CURRENT_UNITS },
  { metric: 'starterBatteryVoltage', name: /^(12 ?v|auxiliary|starter|low voltage)( battery)? voltage$/i, units: unitGroups.VOLTAGE_UNITS },
  { metric: 'barometricPressure', name: /^(barometric|atmospheric|ambient) pressure$/i, units: unitGroups.PRESSURE_UNITS },
];

/** The metric a name and unit plainly describe, if there is one. */
export function suggestMetric(name: string, unit: string | undefined): string | undefined {
  if (!unit || NOT_THE_READING.test(name)) {
    return undefined;
  }
  return METRIC_SUGGESTIONS.find(s => s.units.includes(unit) && s.name.test(name.trim()))?.metric;
}
