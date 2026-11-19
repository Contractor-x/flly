import { useEffect, useState } from 'react';

export function NotesView() {
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      setNotes(window.localStorage.getItem('flly-field-notes') ?? '');
    } catch {
      // Storage may be unavailable; notes still work for this session.
    }
  }, []);

  const save = () => {
    try {
      window.localStorage.setItem('flly-field-notes', notes);
      setSaved(true);
    } catch {
      setSaved(false);
    }
  };

  return (
    <section className="view-sheet" aria-labelledby="notes-view-title">
      <p className="view-sheet__kicker">Field notes</p>
      <h1 className="view-sheet__title" id="notes-view-title">
        The forces are the lesson.
      </h1>
      <p className="view-sheet__lede">
        Aircraft design is a conversation between lift, drag, thrust, weight, and balance. These
        are the relationships FLLY uses to make an assembly measurable.
      </p>

      <div className="notes-grid">
        <article className="note">
          <h2>Lift</h2>
          <p className="note__formula">
            L = ½ρV²SC<sub>L</sub>
          </p>
          <p>
            Lift rises with air density, the square of airspeed, wing area, and the lift
            coefficient. Change the wing or the speed, and the balance changes with it.
          </p>
        </article>

        <article className="note">
          <h2>Drag</h2>
          <p className="note__formula">
            D = ½ρV²SC<sub>D</sub>
          </p>
          <p>
            Drag is the cost of moving through air. Parasitic drag and lift-induced drag both
            matter; a configuration that makes lift inefficiently pays for it here.
          </p>
        </article>


        <article className="note">
          <h2>Thrust and drag</h2>
          <p className="note__formula">T vs D</p>
          <p>
            Acceleration comes from thrust above drag. A powerful engine cannot fix a wing
            that produces too little lift at the available speed, and a clean airframe cannot
            climb without thrust margin.
          </p>
        </article>

        <article className="note">
          <h2>Stability</h2>
          <p className="note__formula">x<sub>CG</sub> vs x<sub>neutral</sub></p>
          <p>
            The centre of gravity must stay within the permitted range relative to the
            neutral point. Mixing parts from different aircraft changes both mass and balance.
          </p>
        </article>

        <article className="note">
          <h2>Centre of gravity</h2>
          <p className="note__formula">
            x<sub>CG</sub> = Σm<sub>i</sub>x<sub>i</sub> / Σm<sub>i</sub>
          </p>
          <p>
            Balance is a mass-weighted average in three dimensions. Moving a component changes
            where the aircraft carries its weight, and how it behaves.
          </p>
        </article>
      </div>

      <section className="notes-editor">
        <h2>Your field notes</h2>
        <p>Record what you learned from this configuration. Notes are saved in this browser.</p>
        <textarea
          value={notes}
          onChange={(event) => {
            setNotes(event.target.value);
            setSaved(false);
          }}
          rows={8}
          placeholder="What changed when you swapped the wing? What did the flight test reveal?"
        />
        <div className="notes-editor__actions">
          <button type="button" className="button button--primary" onClick={save}>
            Save notes
          </button>
          {saved ? <span className="ai-panel__note">Saved.</span> : null}
        </div>
      </section>

      <div className="notes-caveat">
        <h2>What this model does not do</h2>
        <p>
          FLLY is an educational and configuration tool, not a CAD replacement, CFD platform, or
          validated six-degree-of-freedom simulator. The current prototype uses simplified
          coefficients; the deterministic engineering engine arrives in Phase 04, followed by the
          documented simulation model in Phase 05.
        </p>
      </div>
    </section>
  );
}
