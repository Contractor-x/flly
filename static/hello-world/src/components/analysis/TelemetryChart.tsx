import { useMemo, useState } from 'react';
import type { TelemetrySample } from '../../types/aerospace';
import type { SimulationEvent } from '../../engine/simulationEngine';

type SeriesId = 'altitude' | 'airspeed' | 'verticalVelocity' | 'thrust';

interface SeriesDefinition {
  id: SeriesId;
  label: string;
  unit: string;
  read: (sample: TelemetrySample) => number;
}

const SERIES: readonly SeriesDefinition[] = [
  {
    id: 'altitude',
    label: 'Altitude',
    unit: 'm',
    read: (sample) => sample.altitude.value
  },
  {
    id: 'airspeed',
    label: 'Airspeed',
    unit: 'm/s',
    read: (sample) => sample.airspeed.value
  },
  {
    id: 'verticalVelocity',
    label: 'Vertical speed',
    unit: 'm/s',
    read: (sample) => sample.verticalVelocity.value
  },
  {
    id: 'thrust',
    label: 'Thrust',
    unit: 'N',
    read: (sample) => sample.thrust.value
  }
];

const WIDTH = 640;
const HEIGHT = 210;
const PADDING = { top: 16, right: 16, bottom: 26, left: 46 };
const PLOT_WIDTH = WIDTH - PADDING.left - PADDING.right;
const PLOT_HEIGHT = HEIGHT - PADDING.top - PADDING.bottom;

interface TelemetryChartProps {
  telemetry: TelemetrySample[];
  events: SimulationEvent[];
}

/**
 * Static SVG telemetry profile.
 *
 * The chart is a pure projection of the recorded samples: no animation frame
 * loop, no sampling in the browser, and no charting dependency. Event rules use
 * the simulator's own timestamps.
 */
export function TelemetryChart({ telemetry, events }: TelemetryChartProps) {
  const [seriesId, setSeriesId] = useState<SeriesId>('altitude');
  const series = SERIES.find((entry) => entry.id === seriesId) ?? SERIES[0];

  const geometry = useMemo(() => {
    if (telemetry.length === 0) {
      return undefined;
    }

    const startTime = telemetry[0].time.value;
    const endTime = telemetry[telemetry.length - 1].time.value;
    const span = endTime - startTime || 1;

    const values = telemetry.map(series.read);
    let min = Math.min(...values);
    let max = Math.max(...values);

    if (min === max) {
      const pad = Math.abs(min) || 1;
      min -= pad;
      max += pad;
    } else {
      const pad = (max - min) * 0.08;
      min -= pad;
      max += pad;
    }

    const x = (time: number) =>
      PADDING.left + ((time - startTime) / span) * PLOT_WIDTH;
    const y = (value: number) =>
      PADDING.top + (1 - (value - min) / (max - min)) * PLOT_HEIGHT;

    const points = telemetry
      .map((sample) => `${x(sample.time.value).toFixed(2)},${y(series.read(sample)).toFixed(2)}`)
      .join(' ');

    const ticks = Array.from({ length: 5 }, (_, index) => {
      const fraction = index / 4;
      return {
        value: max - (max - min) * fraction,
        y: PADDING.top + PLOT_HEIGHT * fraction
      };
    });

    const timeTicks = Array.from({ length: 5 }, (_, index) => {
      const fraction = index / 4;
      return {
        value: startTime + span * fraction,
        x: PADDING.left + PLOT_WIDTH * fraction
      };
    });

    const eventMarks = events
      .filter((event) => event.kind === 'state-change')
      .filter((event) => event.atSeconds >= startTime && event.atSeconds <= endTime)
      .map((event) => ({ event, x: x(event.atSeconds) }));

    return { points, ticks, timeTicks, eventMarks, startTime, endTime, min, max };
  }, [telemetry, events, series]);

  if (telemetry.length === 0 || !geometry) {
    return (
      <div className="empty">
        <p>This run recorded no telemetry samples.</p>
      </div>
    );
  }

  const description = `${series.label} profile over ${(geometry.endTime - geometry.startTime).toFixed(
    1
  )} seconds from ${telemetry.length} samples, ranging from ${trim(
    geometry.min
  )} to ${trim(geometry.max)} ${series.unit}.`;

  return (
    <div className="chart">
      <div className="chart__head">
        <div className="chart__series" role="group" aria-label="Telemetry series">
          {SERIES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="chart__series-button"
              aria-pressed={entry.id === series.id}
              onClick={() => setSeriesId(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <span className="chart__unit">{series.unit}</span>
      </div>

      <svg
        className="chart__svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={description}
      >
        <title>{description}</title>

        {geometry.ticks.map((tick) => (
          <g key={`value-${tick.y}`}>
            <line
              className="chart__grid"
              x1={PADDING.left}
              x2={WIDTH - PADDING.right}
              y1={tick.y}
              y2={tick.y}
            />
            <text className="chart__axis" x={PADDING.left - 8} y={tick.y + 3} textAnchor="end">
              {trim(tick.value)}
            </text>
          </g>
        ))}

        {geometry.timeTicks.map((tick) => (
          <text
            key={`time-${tick.x}`}
            className="chart__axis"
            x={tick.x}
            y={HEIGHT - 8}
            textAnchor="middle"
          >
            {tick.value.toFixed(0)}
          </text>
        ))}

        {geometry.eventMarks.map(({ event, x }) => (
          <line
            key={`${event.atSeconds}-${event.code}`}
            className="chart__event"
            x1={x}
            x2={x}
            y1={PADDING.top}
            y2={PADDING.top + PLOT_HEIGHT}
          >
            <title>{`${event.atSeconds.toFixed(1)} s · ${event.code}: ${event.message}`}</title>
          </line>
        ))}

        <polyline className="chart__line" points={geometry.points} />

        <text
          className="chart__axis chart__axis--unit"
          x={PADDING.left}
          y={HEIGHT - 8}
          textAnchor="start"
        >
          0 s
        </text>
        <text
          className="chart__axis chart__axis--unit"
          x={WIDTH - PADDING.right}
          y={HEIGHT - 8}
          textAnchor="end"
        >
          {geometry.endTime.toFixed(0)} s
        </text>
      </svg>

      <p className="chart__caption">
        {series.label} · {telemetry.length} samples. Vertical rules mark simulator state changes.
      </p>
    </div>
  );
}

function trim(value: number): string {
  const magnitude = Math.abs(value);
  if (magnitude >= 1000) {
    return Math.round(value).toLocaleString();
  }
  if (magnitude >= 10) {
    return value.toFixed(0);
  }
  return value.toFixed(1);
}
