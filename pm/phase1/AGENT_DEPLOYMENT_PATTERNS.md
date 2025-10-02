# How Agents Actually Work in Practice

## Agent Deployment Patterns

### 1. **On-Demand Agents** (Most Common Starting Point)
```bash
# You manually trigger them
./my-agent "Update JIRA ticket ABC-123 to In Progress"
./my-agent "Summarize today's commits in the repo"
```

**How it works:**
- Agent starts when you call it
- Does the task
- Exits when done
- No persistent process

**Pros:** Simple, predictable, no resource usage when idle
**Cons:** Requires manual triggering

### 2. **Daemon Agents** (Always Running)
```bash
# Starts once and runs forever
./my-agent --daemon --watch-repo /path/to/repo

# Agent is now running in background, watching for:
# - New commits
# - Pull requests
# - File changes
# - Schedule triggers
```

**How it works:**
- Starts as background process
- Continuously monitors events
- Reacts automatically
- Keeps running until stopped

**Pros:** Fully automated, immediate response
**Cons:** Uses system resources, more complex

### 3. **Scheduled Agents** (Cron-style)
```bash
# Runs every hour
0 * * * * /path/to/my-agent "Check for stale JIRA tickets"

# Runs every morning at 9am
0 9 * * * /path/to/my-agent "Send daily standup reminder"
```

**How it works:**
- System scheduler (cron/systemd) triggers agent
- Agent runs, does task, exits
- No persistent process between runs

### 4. **Event-Driven Agents** (Webhook/API triggered)
```javascript
// Web server that receives webhooks
app.post('/webhook/github', async (req, res) => {
  if (req.body.action === 'opened' && req.body.pull_request) {
    await agent.reviewPullRequest(req.body.pull_request);
  }
});
```

**How it works:**
- Web server receives external events
- Triggers agent for specific events
- Agent processes and responds

## Real-World Examples

### Repository Watching Agent (Daemon Style)
```javascript
// This would run continuously
const watcher = new RepoWatcher('/path/to/repo');

watcher.on('new-commit', async (commit) => {
  const analysis = await ollama.analyze(`Analyze this commit: ${commit.message}`);
  if (analysis.suggests_review) {
    await slack.notify(`Commit ${commit.hash} might need review: ${analysis.reason}`);
  }
});

watcher.on('large-file-added', async (file) => {
  await github.createIssue({
    title: `Large file detected: ${file.name}`,
    body: `File ${file.name} (${file.size}) might be better stored in LFS`
  });
});

watcher.start(); // Now it's watching forever
```

### Productivity Agent (On-Demand + Scheduled)
```javascript
// On-demand usage
$ agent jira "Set ticket ABC-123 to done"

// Scheduled usage (runs every morning)
$ agent daily-report "What tickets are overdue?"

// The agent script:
if (args.includes('--schedule')) {
  // Run as scheduled task
  setInterval(checkOverdueTickets, 1000 * 60 * 60); // Every hour
} else {
  // Run once and exit
  await processCommand(args);
  process.exit(0);
}
```

## Architecture Patterns

### Simple: Process-per-Task
```
[You] → [Start Agent] → [Ollama] → [Do Task] → [Exit]
[You] → [Start Agent] → [Ollama] → [Do Task] → [Exit]
```

### Advanced: Persistent Daemon
```
[Agent Daemon] ← [File Watcher]
       ↓         [Git Hooks]
   [Ollama] ← [Webhooks]
       ↓         [Cron Jobs]
   [Actions]
```

### Hybrid: Smart Scheduling
```
[Cron] → [Agent] → [Check if work needed] → [Ollama] → [Take action]
                                         ↘ [Nothing to do] → [Exit]
```

## What People Actually Build

### 1. **Code Review Bots**
- Run on every PR
- Check code quality, suggest improvements
- Post comments automatically

### 2. **Monitoring Agents**
- Watch logs, metrics, system health
- Alert when patterns detected
- Auto-remediate simple issues

### 3. **Content Agents**
- Monitor RSS feeds, social media
- Summarize, categorize, alert
- Post to Slack/Discord

### 4. **DevOps Agents**
- Watch deployments
- Auto-rollback on errors
- Update documentation

### 5. **Personal Productivity Agents**
- Email sorting and summarization
- Calendar optimization
- Task prioritization

## Your Specific Use Case Options

### Option A: Simple On-Demand
```bash
# You call it when needed
./agent "Check my JIRA dashboard and summarize"
./agent "Review today's commits for security issues"
```

### Option B: Repo Watcher Daemon
```bash
# Starts once, runs forever
./agent --watch-repo /path/to/work/repo
# Now automatically:
# - Reviews new commits
# - Checks for TODO comments
# - Monitors file sizes
# - Suggests refactoring
```

### Option C: Hybrid Approach
```bash
# Manual tasks
./agent jira "..."

# Plus scheduled background tasks
# (via cron or systemd timer)
./agent --check-stale-branches
./agent --daily-summary
```

## Starting Recommendation

**Begin with Option A (On-Demand)** because:
1. ✅ Simple to build and debug
2. ✅ No resource usage when idle
3. ✅ Easy to test and iterate
4. ✅ Can evolve into daemon later

**Then add scheduled tasks** for routine work:
```bash
# Add to crontab
0 9 * * * /path/to/agent "Daily JIRA summary"
0 17 * * * /path/to/agent "End of day report"
```

**Finally, add watching** for critical workflows:
```bash
# Long-running process
./agent --daemon --watch /path/to/important/repo
```

This way you can start simple and grow into more sophisticated automation as you learn what's useful.

Would you like me to show you a simple example of each pattern?