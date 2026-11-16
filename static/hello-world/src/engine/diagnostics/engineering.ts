import type {
  AircraftConfiguration,
  CatalogueRecord,
  Diagnostic
} from '../../types/aerospace.ts';
import { buildAircraftModel } from '../engineering/aircraftModel.ts';
import type { EngineeringAnalysis } from '../engineering/analysis.ts';
import { scalarValue } from '../engineering/result.ts';
import { createDiagnostic } from './create.ts';

/**
 * Engineering diagnostics.
 *
 * Each rule compares two or more numbers from the Phase 04 analysis at its
 * stated condition. Thresholds are illustrative design screens, documented in
 * the Phase 06 specification, not airworthiness limits.
 */

function assumptionsOf(analysis: EngineeringAnalysis): string[] {
  const assumptions = analysis.assumptions.map(
    (entry) => `${entry.statement} ${entry.basis}`
  );
  return assumptions.length > 0
    ? assumptions
    : ['Values come from the simplified Phase 04 engineering model.'];
}

export function buildEngineeringDiagnostics(
  configuration: AircraftConfiguration,
  catalogue: readonly CatalogueRecord[],
  analysis: EngineeringAnalysis
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const assumptions = assumptionsOf(analysis);
  const weight = scalarValue(analysis.mass.weightN);
  const lift = scalarValue(analysis.aerodynamics.liftN);
  const drag = scalarValue(analysis.aerodynamics.dragN);
  const thrust = scalarValue(analysis.propulsion.thrustN);
  const liftCoefficient = scalarValue(analysis.aerodynamics.liftCoefficient);
  const dragCoefficient = scalarValue(analysis.aerodynamics.dragCoefficient);
  const cgX = scalarValue(analysis.mass.centreOfGravityM.x);
  const model = buildAircraftModel(configuration, catalogue);
  const wing = model.wing;
  const condition = analysis.condition;

  const blockingIssues = analysis.issues.filter((entry) => entry.severity === 'error');

  if (analysis.status === 'invalid' && blockingIssues.length > 0) {
    const messages = [...new Set(blockingIssues.map((entry) => entry.message))];
    diagnostics.push(
      createDiagnostic({
        code: 'DIAG-INPUT-01',
        severity: 'error',
        source: 'engineering',
        title: 'Engineering input unavailable',
        primaryFinding:
          'The engineering model cannot supply every value required to evaluate this configuration.',
        rootCause: messages[0],
        contributingFactors: messages.slice(0, 5),
        evidence: [
          { parameter: 'Blocking issues', value: blockingIssues.length, unit: '1' },
          {
            parameter: 'Configuration components',
            value: configuration.components.length,
            unit: '1'
          }
        ],
        explanation:
          'A missing or invalid input is never treated as zero. The calculation stops at the unavailable value so a plausible but unsupported number cannot enter the report.',
        assumptions,
        investigationSuggestions: [
          'Install a wing with a reference area and aerodynamic coefficients',
          'Install an engine with a published thrust rating',
          'Check that every component mass carries an explicit unit'
        ]
      })
    );
  }

  if (weight !== undefined && lift !== undefined && wing) {
    const liftToWeight = lift / weight;
    const clMax = wing.maxLiftCoefficient;
    const requiredLiftCoefficient =
      lift > 0 && liftCoefficient !== undefined && liftCoefficient > 0
        ? (weight * liftCoefficient) / lift
        : Number.POSITIVE_INFINITY;

    if (lift < weight) {
      const evidence = [
        { parameter: 'Lift', value: lift, unit: 'N' },
        { parameter: 'Weight', value: weight, unit: 'N' },
        { parameter: 'Lift-to-weight ratio', value: liftToWeight, unit: '1' },
        { parameter: 'Maximum lift coefficient', value: clMax, unit: '1' }
      ];
      if (Number.isFinite(requiredLiftCoefficient)) {
        evidence.push({
          parameter: 'Required lift coefficient',
          value: requiredLiftCoefficient,
          unit: '1'
        });
      }

      diagnostics.push(
        createDiagnostic({
          code: 'DIAG-LIFT-01',
          severity: 'error',
          primaryFinding: `The wing produces ${lift.toFixed(0)} N of lift against ${weight.toFixed(0)} N of weight at ${condition.airspeedMs} m/s and ${condition.angleOfAttackDeg}° angle of attack.`,
          rootCause:
            'The wing cannot produce enough lift for the total mass at the stated condition.',
          contributingFactors: [
            `Airspeed is ${condition.airspeedMs} m/s at ${condition.altitudeM} m altitude.`,
            `Angle of attack is ${condition.angleOfAttackDeg}°.`,
            `The wing maximum lift coefficient is ${clMax}.`
          ],
          evidence,
          explanation:
            'Lift rises with dynamic pressure, reference area, and lift coefficient. This comparison uses only the stated condition; it is not a stall, structural, or performance guarantee beyond this model.',
          assumptions,
          investigationSuggestions: [
            'Increase wing area or the maximum lift coefficient',
            'Reduce total mass',
            'Raise airspeed or angle of attack within the model range',
            'Check whether the nominal condition represents the intended flight case'
          ]
        })
      );
    } else if (
      Number.isFinite(requiredLiftCoefficient) &&
      requiredLiftCoefficient > clMax * 0.9
    ) {
      const margin = clMax - requiredLiftCoefficient;
      diagnostics.push(
        createDiagnostic({
          code: 'DIAG-LIFT-02',
          severity: 'warning',
          primaryFinding: `The required lift coefficient is ${requiredLiftCoefficient.toFixed(2)}, within ${margin.toFixed(2)} of the wing maximum of ${clMax.toFixed(2)}.`,
          rootCause:
            'The wing is operating close to its modelled maximum lift coefficient.',
          contributingFactors: [
            `Lift-to-weight ratio is ${liftToWeight.toFixed(2)}.`,
            `Airspeed is ${condition.airspeedMs} m/s and angle of attack is ${condition.angleOfAttackDeg}°.`,
            'The lift curve is clamped at the maximum coefficient; post-stall behaviour is not modelled.'
          ],
          evidence: [
            {
              parameter: 'Required lift coefficient',
              value: requiredLiftCoefficient,
              unit: '1'
            },
            { parameter: 'Maximum lift coefficient', value: clMax, unit: '1' },
            { parameter: 'Lift coefficient margin', value: margin, unit: '1' },
            { parameter: 'Lift-to-weight ratio', value: liftToWeight, unit: '1' }
          ],
          explanation:
            'A narrow coefficient margin leaves little room for a slower speed, a heavier build, or a higher load factor. The model will clamp lift at the maximum rather than simulate a stall.',
          assumptions,
          investigationSuggestions: [
            'Increase wing area or maximum lift coefficient',
            'Reduce mass or increase the design airspeed',
            'Treat this condition as a design margin check, not a certified limit'
          ]
        })
      );
    }
  }

  if (thrust !== undefined && drag !== undefined) {
    if (thrust < drag) {
      diagnostics.push(
        createDiagnostic({
          code: 'DIAG-THRUST-01',
          severity: 'error',
          primaryFinding: `Installed thrust is ${thrust.toFixed(0)} N against ${drag.toFixed(0)} N of drag.`,
          rootCause: 'Thrust cannot overcome drag at the stated condition.',
          contributingFactors: [
            `Throttle is ${Math.round(condition.throttle * 100)}%.`,
            `Airspeed is ${condition.airspeedMs} m/s.`,
            'Thrust is modelled as rated thrust scaled by throttle, independent of speed and altitude.'
          ],
          evidence: [
            { parameter: 'Thrust', value: thrust, unit: 'N' },
            { parameter: 'Drag', value: drag, unit: 'N' },
            { parameter: 'Net longitudinal force', value: thrust - drag, unit: 'N' }
          ],
          explanation:
            'With thrust below drag, the aircraft decelerates at this condition. The simplified propulsion model does not include thrust lapse with speed or altitude.',
          assumptions,
          investigationSuggestions: [
            'Increase installed thrust or raise throttle',
            'Reduce drag by changing the wing or the flight condition',
            'Reduce mass if a lower design speed is acceptable'
          ]
        })
      );
    }

    if (weight !== undefined && weight > 0 && thrust / weight < 0.2) {
      diagnostics.push(
        createDiagnostic({
          code: 'DIAG-THRUST-02',
          severity: 'warning',
          primaryFinding: `Thrust-to-weight is ${(thrust / weight).toFixed(2)}, below the 0.20 design screen.`,
          rootCause: 'Installed thrust is small relative to aircraft weight.',
          contributingFactors: [
            `Installed thrust is ${thrust.toFixed(0)} N.`,
            `Weight is ${weight.toFixed(0)} N.`,
            'The 0.20 threshold is an illustrative screen, not a certification requirement.'
          ],
          evidence: [
            { parameter: 'Thrust-to-weight ratio', value: thrust / weight, unit: '1' },
            { parameter: 'Thrust', value: thrust, unit: 'N' },
            { parameter: 'Weight', value: weight, unit: 'N' }
          ],
          explanation:
            'Low thrust-to-weight limits acceleration, climb, and the ability to recover from a drag rise. It is reported as a margin observation rather than a failure.',
          assumptions,
          investigationSuggestions: [
            'Increase installed thrust',
            'Reduce mass or drag',
            'Check the takeoff and climb results for a matching shortfall'
          ]
        })
      );
    }
  }

  if (lift !== undefined && drag !== undefined && drag > 0) {
    const liftToDrag = lift / drag;
    if (liftToDrag > 0 && liftToDrag < 8) {
      diagnostics.push(
        createDiagnostic({
          code: 'DIAG-DRAG-01',
          severity: 'warning',
          primaryFinding: `Lift-to-drag is ${liftToDrag.toFixed(1)} at the nominal condition.`,
          rootCause: 'The wing is producing lift at a high drag cost.',
          contributingFactors: [
            `Lift coefficient is ${liftCoefficient?.toFixed(2) ?? 'unavailable'}.`,
            `Drag coefficient is ${dragCoefficient?.toFixed(3) ?? 'unavailable'}.`,
            'Induced drag grows with the square of the lift coefficient and falls with aspect ratio and span efficiency.'
          ],
          evidence: [
            { parameter: 'Lift-to-drag ratio', value: liftToDrag, unit: '1' },
            { parameter: 'Lift', value: lift, unit: 'N' },
            { parameter: 'Drag', value: drag, unit: 'N' }
          ],
          explanation:
            'The 8:1 screen is illustrative. A low ratio means more thrust is needed for the same lift, which shortens range and climb margin in this model.',
          assumptions,
          investigationSuggestions: [
            'Increase aspect ratio or Oswald efficiency',
            'Reduce zero-lift drag',
            'Fly closer to the best lift coefficient for the wing'
          ]
        })
      );
    }
  }

  const componentMass = configuration.components.reduce(
    (sum, component) => sum + component.mass.value,
    0
  );

  if (configuration.components.length > 1 && componentMass > 0) {
    const largest = configuration.components.reduce((heaviest, component) =>
      component.mass.value > heaviest.mass.value ? component : heaviest
    );
    const fraction = largest.mass.value / componentMass;

    if (fraction > 0.6) {
      const evidence = [
        { parameter: 'Largest component mass', value: largest.mass.value, unit: 'kg' },
        { parameter: 'Total component mass', value: componentMass, unit: 'kg' },
        { parameter: 'Mass fraction', value: fraction, unit: '1' }
      ];
      if (cgX !== undefined) {
        evidence.push({ parameter: 'Centre of gravity x', value: cgX, unit: 'm' });
      }

      diagnostics.push(
        createDiagnostic({
          code: 'DIAG-MASS-01',
          severity: 'warning',
          primaryFinding: `${largest.name} carries ${(fraction * 100).toFixed(0)}% of the ${componentMass.toFixed(0)} kg component mass.`,
          rootCause: 'A single component dominates the mass distribution.',
          contributingFactors: [
            `${largest.name} is ${largest.mass.value} kg.`,
            'A concentrated mass makes the centre of gravity sensitive to that component’s position.',
            cgX !== undefined
              ? `The modelled centre of gravity is x = ${cgX} m.`
              : 'The centre of gravity is unavailable at this condition.'
          ],
          evidence,
          explanation:
            'Mass concentration is a configuration observation. It does not by itself make the aircraft unstable; it identifies where a position change would move the centre of gravity most.',
          assumptions,
          investigationSuggestions: [
            'Distribute mass across structural components',
            'Re-check the centre of gravity after moving the dominant component',
            'Compare the result with a layout drawing before relying on the balance estimate'
          ]
        })
      );
    }
  }

  return diagnostics;
}
