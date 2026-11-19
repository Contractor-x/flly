import { useEffect, useMemo, useState } from 'react';
import type { SimulationEvent } from '../../engine/simulationEngine.ts';
import type { TelemetrySample } from '../../types/aerospace.ts';

/**
 * Animated flight profile.
 *
 * Plots altitude and airspeed from the deterministic telemetry and moves a
 * playhead through the run. This is a presentation of recorded samples only —
 * it never changes the simulation or its findings.
 */

interface FlightProfileProps {
  telemetry: readonly TelemetrySample[];
  events: readonly SimulationEvent[];
}

const WIDTH = 720;
const HEIGHT = 220;
const PAD = 28;

function value(sample: TelemetrySample, key: 'altitude' | 'airspeed'): number {
  return Number(sample[key].value) || 0;
}

export function FlightProfile({ telemetry, events }: FlightProfileProps) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  const sampled = useMemo(() => {
    if (telemetry.length <= 160) return [...telemetry];
    const step = Math.ceil(telemetry.length / 160);
    return telemetry.filter((_, i) => i % step === 0);
  }, [telemetry]);

  useEffect(() => {
    if (!playing || sampled.length === 0) return;
    const timer = window.setInterval(() => {
      setIndex((current) => {
        if (current >= sampled.length - 1) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 90);
    return () => window.clearInterval(timer);
  }, [playing, sampled.length]);

  if (sampled.length < 2) {
    return <p className="jira-note">No telemetry samples were recorded for this run.</p>;
  }

  const maxAlt = Math.max(1, ...sampled.map((sample) => value(sample, 'altitude')));
  const maxSpeed = Math.max(1, ...sampled.map((sample) => value(sample, 'airspeed')));
  const duration = Number(sampled[sampled.length - 1]?.time.value) || 1;

  const x = (sample: TelemetrySample): number =>
    PAD + ((Number(sample.time.value) || 0) / duration) * (WIDTH - PAD * 2);
  const yAlt = (sample: TelemetrySample): number =>
    HEIGHT - PAD - (value(sample, 'altitude') / maxAlt) * (HEIGHT - PAD * 2);
  const ySpeed = (sample: TelemetrySample): number =>
    HEIGHT - PAD - (value(sample, 'airspeed') / maxSpeed) * (HEIGHT - PAD * 2);

  const path = (pick: (sample: TelemetrySample) => number): string =>
    sampled.map((sample, i) => `${i === 0 ? 'M' : 'L'}${x(sample).toFixed(1)},${pick(sample).toFixed(1)}`).join(' ');

  const current = sampled[Math.min(index, sampled.length - 1)]!;

  return (
    <div className="flight-profile">
      <div className="flight-profile__head">
        <div>
          <h3>Flight profile</h3>
          <p>Altitude and airspeed across the recorded run.</p>
        </div>
        <div className="flight-profile__buttons">
          <button
            type="button"
            className="button button--quiet"
            onClick={() => {
              if (index >= sampled.length - 1) setIndex(0);
              setPlaying((value) => !value);
            }}
          >
            {playing ? 'Pause' : 'Play flight'}
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => {
              setPlaying(false);
              setIndex(0);
            }}
          >
            Reset
          </button>
        </div>
      </div>

      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="flight-profile__chart" role="img" aria-label="Flight altitude and airspeed over time">
        <line x1={PAD} y1={HEIGHT - PAD} x2={WIDTH - PAD} y2={HEIGHT - PAD} className="axis" />
        <line x1={PAD} y1={PAD} x2={PAD} y2={HEIGHT - PAD} className="axis" />
        <path d={path(yAlt)} className="area" />
        <path d={path(ySpeed)} className="speed" />
        {events.slice(0, 12).map((event, i) => {
          const fx = PAD + (event.atSeconds / duration) * (WIDTH - PAD * 2);
          return (
            <g key={`${event.code}-${i}`}>
              <line x1={fx} y1={PAD} x2={fx} y2={HEIGHT - PAD} className="event-line" />
              <circle cx={fx} cy={PAD + 4} r={3} className={event.kind === 'failure' ? 'event-dot failure' : 'event-dot'} />
            </g>
          );
        })}
        <line
          x1={x(current)}
          y1={PAD}
          x2={x(current)}
          y2={HEIGHT - PAD}
          className="playhead"
        />
        <circle cx={x(current)} cy={yAlt(current)} r={4} className="playhead-dot" />
      </svg>

      <div className="flight-profile__readout">
        <span>t = {Number(current.time.value).toFixed(1)} s</span>
        <span>altitude {value(current, 'altitude').toFixed(1)} m</span>
        <span>airspeed {value(current, 'airspeed').toFixed(1)} m/s</span>
        <span>{current.state.replace(/-/g, ' ')}</span>
      </div>

      <div className="flight-profile__legend">
        <span><i className="swatch area-swatch" /> altitude</span>
        <span><i className="swatch speed-swatch" /> airspeed</span>
        <span><i className="swatch event-swatch" /> recorded event</span>
      </div>
    </div>
  );
}
