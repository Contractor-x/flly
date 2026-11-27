import { useMemo, useState } from 'react';
import { PRESET_IDS } from '../../data/aircraftPresets.ts';
import { findAircraft } from '../../data/aircraftRegistry.ts';
import { Badge } from '../ui/Badge';

/**
 * A/B comparison of two complete aircraft presets.
 *
 * Shows the same kinds of deltas Nurbly displays — span, length, wing area,
 * mass and thrust — computed from the public registry figures. No 3D editing
 * occurs here; it is a decision aid for choosing a base airframe.
 */

export function CompareAircraft() {
  const [left, setLeft] = useState<string>(PRESET_IDS[0] ?? 'f22');
  const [right, setRight] = useState<string>(PRESET_IDS[1] ?? 'f16');

  const a = findAircraft(left);
  const b = findAircraft(right);
  if (!a || !b) {
    return <p className="jira-note">Comparison aircraft are unavailable.</p>;
  }

  const metrics = [
    { label: 'Span', av: a.span, bv: b.span, unit: 'm' },
    { label: 'Length', av: a.length, bv: b.length, unit: 'm' },
    { label: 'Wing area', av: a.wingArea, bv: b.wingArea, unit: 'm²' },
    { label: 'Empty mass', av: a.emptyMass, bv: b.emptyMass, unit: 'kg' },
    { label: 'MTOW', av: a.mtow, bv: b.mtow, unit: 'kg' }
  ];

  return (
    <section className="compare-aircraft">
      <div className="compare-aircraft__head">
        <div>
          <p className="view-sheet__kicker">Design comparison</p>
          <h2>Compare reference aircraft</h2>
          <p className="jira-note">Public reference figures, approximate. Not manufacturer data.</p>
        </div>
        <Badge tone="info">A / B</Badge>
      </div>
      <div className="compare-aircraft__pickers">
        <label>
          <span>Aircraft A</span>
          <select value={left} onChange={(event) => setLeft(event.target.value)}>
            {PRESET_IDS.map((id) => <option key={id} value={id}>{id.toUpperCase()}</option>)}
          </select>
        </label>
        <label>
          <span>Aircraft B</span>
          <select value={right} onChange={(event) => setRight(event.target.value)}>
            {PRESET_IDS.map((id) => <option key={id} value={id}>{id.toUpperCase()}</option>)}
          </select>
        </label>
      </div>
      <table className="compare-aircraft__table">
        <thead><tr><th>Metric</th><th>{left.toUpperCase()}</th><th>{right.toUpperCase()}</th><th>Δ</th></tr></thead>
        <tbody>
          {metrics.map((metric) => {
            const delta = metric.av - metric.bv;
            return (
              <tr key={metric.label}>
                <th scope="row">{metric.label}</th>
                <td>{metric.av.toLocaleString()} {metric.unit}</td>
                <td>{metric.bv.toLocaleString()} {metric.unit}</td>
                <td className={delta > 0 ? 'positive' : delta < 0 ? 'negative' : ''}>
                  {delta > 0 ? '+' : ''}{Math.round(delta).toLocaleString()} {metric.unit}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

