/**
 * Teamwork Graph context for the FLL issue panel.
 *
 * Uses curated queries via `api.asUser().requestTeamworkGraph` to answer three
 * questions: who is doing what, what was decided, and what needs next. Missing
 * scopes silently omit rows in TWG, so each section reports its own state.
 *
 * All data is permission-filtered by Atlassian for the calling user.
 */

const QUERY = `
query FllIssueContext($issueAri: ID!) {
  jiraWorkItem(id: $issueAri) {
    id
    key
    summary
    dueAt
    webUrl
    status { name }
    assignee { name }
  }
  jiraWorkItemComments(id: $issueAri, since: "P30D", first: 25) {
    edges {
      node {
        __typename
        ... on JiraWorkItemComment {
          id
          content
          createdAt
          author { name }
        }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
  jiraWorkItemLinkedExternalBuilds(id: $issueAri, first: 25) {
    edges {
      node {
        __typename
        ... on ExternalBuild {
          id
          displayName
          state
          buildNumber
          url
          createdBy { name }
        }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
  jiraWorkItemGoals(id: $issueAri, first: 25) {
    edges {
      node {
        __typename
        ... on AtlassianGoal {
          id
          name
          key
          url
        }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}`;

function nodes(connection) {
  return Array.isArray(connection?.edges)
    ? connection.edges.map((edge) => edge?.node).filter(Boolean)
    : [];
}

function decisions(comments) {
  const keywords = /decid|approv|sign-?off|agreed|conclusion|accepted|resolved/i;
  return comments
    .filter((comment) => keywords.test(String(comment.content ?? '')))
    .slice(0, 5)
    .map((comment) => ({
      id: comment.id,
      author: comment.author?.name ?? 'Unknown',
      at: comment.createdAt,
      text: String(comment.content ?? '').slice(0, 300)
    }));
}

function nextActions(comments, builds) {
  const actions = comments
    .filter((comment) => /next|todo|follow-?up|action|blocked|need/i.test(String(comment.content ?? '')))
    .slice(0, 5)
    .map((comment) => String(comment.content ?? '').slice(0, 300));
  const failed = builds
    .filter((build) => String(build.state ?? '').toUpperCase() === 'FAILED')
    .map((build) => `Failed build: ${build.displayName ?? build.buildNumber ?? build.id}`);
  return [...failed, ...actions];
}

/** Backend resolver payload accepts either an issue ARI or a cloudId+issueId. */
export async function issueContext(payload, api) {
  const issueAri =
    typeof payload?.issueAri === 'string'
      ? payload.issueAri
      : payload?.cloudId && payload?.issueId
        ? `ari:cloud:jira:${payload.cloudId}:issue/${payload.issueId}`
        : undefined;

  if (!issueAri) {
    return { available: false, reason: 'No Jira issue context was supplied.' };
  }

  try {
    const response = await api
      .asUser()
      .requestTeamworkGraph(QUERY, { issueAri });
    const json = await response.json();
    if (Array.isArray(json.errors) && json.errors.length > 0) {
      return {
        available: false,
        reason: json.errors.map((error) => error.message).join('; ').slice(0, 400)
      };
    }
    const data = json.data ?? {};
    const comments = nodes(data.jiraWorkItemComments);
    const builds = nodes(data.jiraWorkItemLinkedExternalBuilds);
    const goals = nodes(data.jiraWorkItemGoals);
    const item = data.jiraWorkItem ?? {};

    return {
      available: true,
      issue: {
        key: item.key,
        summary: item.summary,
        status: item.status?.name,
        dueAt: item.dueAt,
        webUrl: item.webUrl
      },
      who: {
        assignee: item.assignee?.name ?? null,
        buildAuthors: [...new Set(builds.map((build) => build.createdBy?.name).filter(Boolean))]
      },
      decided: {
        comments: decisions(comments),
        goals: goals.map((goal) => ({ name: goal.name, key: goal.key, url: goal.url }))
      },
      next: nextActions(comments, builds),
      builds: builds.slice(0, 5).map((build) => ({
        name: build.displayName ?? build.buildNumber ?? build.id,
        state: build.state,
        url: build.url
      })),
      notice:
        'Sourced from Atlassian Teamwork Graph with the calling user’s permissions. ' +
        'Missing scopes can silently omit rows.'
    };
  } catch (error) {
    return {
      available: false,
      reason: error instanceof Error ? error.message.slice(0, 300) : 'Teamwork Graph call failed.'
    };
  }
}
