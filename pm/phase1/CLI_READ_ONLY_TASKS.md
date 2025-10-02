# CLI Read-Only Operations Task Breakdown

## Phase 1A: Read-Only CLI Tool (Current Focus)

### Core Read Operations

#### 🎫 **Individual Ticket Operations**
```bash
# Basic ticket info
./jira-cli get <ticket-id>                    # Get full ticket details
./jira-cli summary <ticket-id>                # Just summary info
./jira-cli status <ticket-id>                 # Just current status
```

#### 📋 **List Operations (My Stories)**
```bash
# Basic lists
./jira-cli list --assignee me                 # My assigned tickets
./jira-cli list --reporter me                 # Tickets I created
./jira-cli list --watcher me                  # Tickets I'm watching

# Status filtering (project-aware)
./jira-cli list --assignee me --status "In Progress"
./jira-cli list --assignee me --status "To Do,In Progress"
./jira-cli list --assignee me --status-category "In Progress"

# Project filtering
./jira-cli list --assignee me --project DEV
./jira-cli list --assignee me --project "DEV,QA"
```

#### 🔍 **Advanced Filtering**
```bash
# Type filtering
./jira-cli list --assignee me --type Story
./jira-cli list --assignee me --type "Story,Task,Bug"

# Priority filtering  
./jira-cli list --assignee me --priority High
./jira-cli list --assignee me --priority "High,Critical"

# Date filtering
./jira-cli list --assignee me --updated-since "2025-10-01"
./jira-cli list --assignee me --created-since "2025-10-01"

# Combined filters
./jira-cli list --assignee me --project DEV --status "In Progress" --type Story
```

#### 📊 **Status Discovery (Project-Aware)**
```bash
# Discover available statuses for filtering
./jira-cli statuses --project DEV             # All statuses in DEV project
./jira-cli statuses --project DEV --category  # Status categories (To Do, In Progress, Done)
./jira-cli projects                           # List all accessible projects
```

## Technical Implementation Tasks

### Task 1: CLI Framework Setup
- [ ] Install and configure Commander.js
- [ ] Create main CLI entry point (`jira-cli`)
- [ ] Set up command structure and help system
- [ ] Add global options (--format, --verbose, --project-default)

### Task 2: Basic Ticket Operations  
- [ ] `get <ticket-id>` - Full ticket details
- [ ] `summary <ticket-id>` - Key info only
- [ ] `status <ticket-id>` - Current status
- [ ] Error handling for invalid tickets

### Task 3: List Command Foundation
- [ ] `list` base command structure
- [ ] `--assignee` filter (me, username, email)
- [ ] `--reporter` filter  
- [ ] `--project` filter (single and multiple)
- [ ] Basic output formatting (table view)

### Task 4: Status System (Smart)
- [ ] `statuses` command to discover available statuses
- [ ] Project-aware status validation
- [ ] Status category support (To Do/In Progress/Done)
- [ ] Cache status info to avoid repeated API calls

### Task 5: Advanced Filters
- [ ] `--status` filter with validation
- [ ] `--type` filter (Story, Task, Bug, etc.)
- [ ] `--priority` filter
- [ ] Date filters (`--updated-since`, `--created-since`)
- [ ] Multiple value support (comma-separated)

### Task 6: Output Formatting
- [ ] `--format table` (default, human-readable)
- [ ] `--format json` (machine-readable)
- [ ] `--format csv` (spreadsheet import)
- [ ] `--format summary` (one-line per ticket)
- [ ] Custom field selection (`--fields key,summary,status`)

## Example Usage Scenarios

### Daily Workflow Examples
```bash
# What am I working on?
./jira-cli list --assignee me --status "In Progress"

# What's in my backlog?
./jira-cli list --assignee me --status "To Do" --project DEV

# What did I work on this week?
./jira-cli list --assignee me --updated-since "2025-09-25"

# What bugs are assigned to me?
./jira-cli list --assignee me --type Bug

# Export my tickets to CSV
./jira-cli list --assignee me --format csv > my-tickets.csv
```

### Project Management Examples
```bash
# See all statuses available in project
./jira-cli statuses --project DEV

# All high priority items in project
./jira-cli list --project DEV --priority High

# All stories ready for review
./jira-cli list --project DEV --status "Ready for Review" --type Story
```

## API Endpoints Needed

### JIRA REST API Calls
```javascript
// Individual tickets
GET /rest/api/2/issue/{ticketId}

// Search/List (using JQL)
GET /rest/api/2/search?jql=assignee=currentUser()
GET /rest/api/2/search?jql=project=DEV AND assignee=currentUser()

// Project metadata
GET /rest/api/2/project/{projectKey}
GET /rest/api/2/project/{projectKey}/statuses

// System info
GET /rest/api/2/priority
GET /rest/api/2/issuetype
```

## Data Structures to Handle

### Project-Specific Status Discovery
```javascript
// Each project can have different statuses
{
  "DEV": {
    "statuses": ["To Do", "In Progress", "Code Review", "Testing", "Done"],
    "categories": {
      "To Do": ["To Do"],
      "In Progress": ["In Progress", "Code Review", "Testing"], 
      "Done": ["Done"]
    }
  },
  "QA": {
    "statuses": ["Backlog", "Active", "Review", "Closed"],
    "categories": {
      "To Do": ["Backlog"],
      "In Progress": ["Active", "Review"],
      "Done": ["Closed"]
    }
  }
}
```

## Success Criteria for Phase 1A

### Must Have (MVP)
- [ ] `get <ticket-id>` works for any valid ticket
- [ ] `list --assignee me` shows my assigned tickets
- [ ] `--status` filter works with project validation
- [ ] `--project` filter works
- [ ] Table output is readable and useful
- [ ] Error handling for invalid tickets/projects

### Should Have 
- [ ] Multiple output formats (json, csv)
- [ ] Status discovery commands
- [ ] Multiple filter combinations work
- [ ] Performance is acceptable (< 3 sec for list commands)

### Nice to Have
- [ ] Caching for repeated queries
- [ ] Custom field selection
- [ ] Colored output for better UX

## Risk Mitigation

### Potential Issues
- **Different status workflows per project** → Status discovery API calls
- **Large result sets** → Pagination and limits  
- **API rate limiting** → Caching and request throttling
- **Complex JQL generation** → Start simple, expand gradually

Want me to start implementing these tasks in order?