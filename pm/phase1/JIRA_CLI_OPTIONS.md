# JIRA CLI Access Options

## Overview
Multiple ways to interact with JIRA programmatically, ranked by ease of use and security in your environment.

## Option 1: JIRA REST API (Direct HTTP) ⭐ **RECOMMENDED**
**What it is:** Direct HTTP calls to JIRA's REST API
**Perfect for:** Your secure environment, no extra dependencies

### Advantages:
- ✅ **Built into every JIRA instance**
- ✅ **No extra software to install**
- ✅ **Works behind VPN/firewalls**
- ✅ **Audit trail in JIRA**
- ✅ **Can use API tokens (more secure than passwords)**

### Example:
```bash
# Get ticket info
curl -u username:api_token \
  "https://your-company.atlassian.net/rest/api/3/issue/ABC-123"

# Update ticket status
curl -X PUT -u username:api_token \
  -H "Content-Type: application/json" \
  -d '{"fields":{"status":{"name":"In Progress"}}}' \
  "https://your-company.atlassian.net/rest/api/3/issue/ABC-123"
```

### In Your Agent:
```javascript
// Simple HTTP calls with axios
const response = await axios.get(
  `${jiraBaseUrl}/rest/api/3/issue/${ticketId}`,
  { auth: { username, password: apiToken } }
);
```

---

## Option 2: Official Atlassian CLI ⭐ **ENTERPRISE GRADE**
**What it is:** Atlassian's official command-line tool
**Perfect for:** If your company allows tool installations

### Installation:
```bash
# macOS
brew install atlassian-cli

# Or download from Atlassian
curl -o jira https://releases.atlassian.com/cli/jira
chmod +x jira
```

### Example Usage:
```bash
# Configure once
jira config set --server https://your-company.atlassian.net

# Use it
jira issue view ABC-123
jira issue assign ABC-123 --assignee your-username
jira issue transition ABC-123 --to "In Progress"
```

---

## Option 3: Node.js JIRA Libraries 🚀 **DEVELOPER FRIENDLY**
**What it is:** npm packages that wrap the JIRA API
**Perfect for:** Building agents with rich JIRA integration

### Popular Options:
```bash
# Most popular
npm install jira-client

# Alternative
npm install node-jira-client

# Modern/lightweight
npm install @atlassian/jira-api
```

### Example Usage:
```javascript
const JiraApi = require('jira-client');

const jira = new JiraApi({
  protocol: 'https',
  host: 'your-company.atlassian.net',
  username: 'your-email',
  password: 'your-api-token',
  apiVersion: '3',
  strictSSL: true
});

// Get issue
const issue = await jira.findIssue('ABC-123');

// Update issue
await jira.updateIssue('ABC-123', {
  fields: {
    status: { name: 'In Progress' }
  }
});

// Add comment
await jira.addComment('ABC-123', 'Starting work on this ticket');
```

---

## Option 4: Python JIRA Library 🐍 **DATA SCIENCE FRIENDLY**
**What it is:** Python library for JIRA integration
**Perfect for:** If you prefer Python or need data analysis

### Installation:
```bash
pip install jira
```

### Example:
```python
from jira import JIRA

# Connect
jira = JIRA(
    server='https://your-company.atlassian.net',
    basic_auth=('your-email', 'your-api-token')
)

# Get issue
issue = jira.issue('ABC-123')

# Update status
jira.transition_issue(issue, 'In Progress')

# Add comment
jira.add_comment(issue, 'Starting work on this ticket')
```

---

## Option 5: Custom Scripts with curl/httpie 🛠️ **MINIMAL**
**What it is:** Shell scripts using basic HTTP tools
**Perfect for:** Simple tasks, maximum control

### Example Script:
```bash
#!/bin/bash
# jira-helper.sh

JIRA_URL="https://your-company.atlassian.net"
AUTH="username:api_token"

case $1 in
  "get")
    curl -u $AUTH "$JIRA_URL/rest/api/3/issue/$2"
    ;;
  "update-status")
    curl -X PUT -u $AUTH \
      -H "Content-Type: application/json" \
      -d "{\"fields\":{\"status\":{\"name\":\"$3\"}}}" \
      "$JIRA_URL/rest/api/3/issue/$2"
    ;;
  "comment")
    curl -X POST -u $AUTH \
      -H "Content-Type: application/json" \
      -d "{\"body\":\"$3\"}" \
      "$JIRA_URL/rest/api/3/issue/$2/comment"
    ;;
esac

# Usage:
# ./jira-helper.sh get ABC-123
# ./jira-helper.sh update-status ABC-123 "In Progress"
# ./jira-helper.sh comment ABC-123 "Starting work"
```

---

## Comparison for Your Environment

| Option | Security | Setup | Medical IT Approval | Agent Integration |
|--------|----------|-------|-------------------|------------------|
| **REST API (Direct)** | ✅ Excellent | ✅ None needed | ✅ Likely approved | ✅ Perfect |
| **Atlassian CLI** | ✅ Excellent | ⚠️ Install required | ⚠️ Might need approval | ✅ Good |
| **Node.js Library** | ✅ Excellent | ✅ npm install | ✅ Likely approved | ✅ Perfect |
| **Python Library** | ✅ Excellent | ✅ pip install | ✅ Likely approved | ✅ Good |
| **Custom curl Scripts** | ✅ Excellent | ✅ None needed | ✅ Definitely approved | ✅ Basic |

## Recommended Approach for Your Agent

**Use Node.js + Direct API calls** because:

1. ✅ **No CLI tools to install/approve**
2. ✅ **Works with your existing Node.js setup**
3. ✅ **Maximum control and flexibility**
4. ✅ **Easy to integrate with Ollama**
5. ✅ **Secure (API tokens, not passwords)**

### Your Agent Architecture:
```
[You] → [Agent CLI] → [Ollama for planning] → [JIRA API calls] → [Results]
```

Instead of:
```
[You] → [Agent CLI] → [Ollama for planning] → [Playwright browser] → [JIRA web UI] → [Results]
```

**Much simpler, faster, and more reliable!**

## Next Steps
1. Get your JIRA API token
2. Test basic API calls
3. Build agent with direct API integration
4. Skip Playwright entirely for JIRA tasks

Would you like me to show you how to set up the API integration?