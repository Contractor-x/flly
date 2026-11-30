# Authenticate and finalize (you need to do this step)

I prepared everything except the Atlassian sign-in, which must be done by you
in this environment.

## One command

From the repository root:

```bash
bash scripts/codegeist-finalize.sh
```

The script:
1. Switches to Node 24.22.3 (required by current Forge CLI)
2. Adds `app.rovo` metadata to `manifest.yml` (needed from 5 Jan 2027 during judging)
3. Runs `forge login` if you are not signed in
4. Runs `forge lint`, deploys production + development, and upgrades both installations
5. Prints the remaining steps for the judge installation link

If `forge login` opens a browser or asks for an API token, complete that flow.
I cannot do it for you because it needs your Atlassian credentials.

For a non-interactive shell you can provide credentials as environment variables:

```bash
FORGE_EMAIL=you@example.com FORGE_API_TOKEN=<atlassian-api-token> \
  bash scripts/codegeist-finalize.sh
```

The script detects both variables and uses `forge login --email ... --read-token
--non-interactive` automatically.

## Alternative: authenticate on your own machine

```bash
source ~/.nvm/nvm.sh && nvm install 24
npm install -g @forge/cli@latest
forge login
forge whoami
```

Then run the same deploy/install commands from `scripts/codegeist-finalize.sh`.

## Why this matters

- The current CLI is 14.2.0 (valid until 3 Feb 2027), but it does not understand
  `app.rovo`. The app works without it until 5 Jan 2027, which is when Codegeist
  judging starts.
- CLI 16 requires Node ≥24.22.1. Node 24.22.3 is already installed here; only
  the login is missing.
- `app.rovo` is mandatory for `rovo:skill`/`rovo:mcp` from 5 Jan 2027:
  ```yaml
  app:
    rovo:
      tag: flly
      description: Aerospace build traceability and diagnostics tools
      keywords: [aircraft, flight-test, diagnostics]
  ```

## After authentication

Create the judge installation link in the developer console:

1. <https://developer.atlassian.com/console/myapps/> → FLLY
2. **Distribution → Edit**
3. **Sharing** → "anyone with the link", product **Jira**
4. Copy the link into the Devpost submission

Marketplace listing is not required for the hackathon, but if you want the
Marketplace bonus, submit at <https://marketplace.atlassian.com/manage/apps/create>
and paste the review-ticket URL in Devpost.

## Completed state

Authentication succeeded and the final manifest was deployed:

- Production **v3.3.0** deployed; installation up to date
- Development **v4.0.0** deployed; installation up to date
- `app.rovo` metadata present in `manifest.yml`
- `forge lint` reports **No issues found**
- 24 Forge tests + 209 frontend tests pass
- JevStation key confirmed present in the production environment

Note: the shell in this environment defaults to Node 22 for `pnpm test`; run
tests with `PATH=/home/contractor/.nvm/versions/node/v24.22.3/bin:$PATH` or use
the script's Node prefix.
