import { Icon } from '../ui/Icon';

export function JiraView() {
  return (
    <section className="view-sheet" aria-labelledby="jira-view-title">
      <p className="view-sheet__kicker">Atlassian</p>
      <h1 className="view-sheet__title" id="jira-view-title">
        Engineering findings should leave the lab.
      </h1>
      <p className="view-sheet__lede">
        FLLY is designed to keep a configuration, its analysis report, and the Jira issue that
        tracks the investigation in the same loop. The integration is intentionally not presented
        as live until Phase 09 is implemented and tested.
      </p>

      <div className="jira-grid">
        <div className="jira-flow" aria-label="Planned Jira workflow">
          <div className="jira-step">
            <span className="jira-step__index">01</span>
            <div>
              <h3>Associate a configuration</h3>
              <p>Bind an aircraft assembly to a Jira project and issue.</p>
            </div>
          </div>
          <div className="jira-step">
            <span className="jira-step__index">02</span>
            <div>
              <h3>Run the model</h3>
              <p>Generate deterministic telemetry and evidence-backed diagnostics.</p>
            </div>
          </div>
          <div className="jira-step">
            <span className="jira-step__index">03</span>
            <div>
              <h3>Create an investigation</h3>
              <p>Turn a diagnostic report into a Jira issue with linked evidence.</p>
            </div>
          </div>
          <div className="jira-step">
            <span className="jira-step__index">04</span>
            <div>
              <h3>Keep the trail</h3>
              <p>Save the report and surface issue status where permissions allow.</p>
            </div>
          </div>
        </div>

        <div className="jira-card">
          <span className="jira-status">
            <span className="jira-status__dot" aria-hidden="true" />
            Not connected
          </span>
          <h2>Jira arrives in Phase 09.</h2>
          <p>
            No issue has been created and no project is linked. The connection, permissions, and
            resolver authorization will be built against a dedicated Jira test site.
          </p>
          <button type="button" className="button button--primary" disabled>
            <Icon name="link" size={14} />
            Connect a Jira project
          </button>
        </div>
      </div>
    </section>
  );
}
