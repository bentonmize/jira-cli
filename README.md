# jira-cli

## Overview
Brief description of the jira-cli project.

## Project Management
This project uses a phase-based task management approach:
- Tasks are organized in the `pm/` directory
- Current phase tasks are tracked in `pm/phase1/TASKS.md`
- See `.github/copilot-instructions.md` for development guidelines

## Getting Started

### Prerequisites
- Node.js (recommended LTS, e.g. 16/18/20+) and npm installed
- A JIRA Personal Access Token with API permissions
- Network access to your JIRA instance (VPN if required)

### Environment
Create a `.env` file at the project root (or export the variables in your shell) with these values:

```
JIRA_URL=https://your-jira.example.com
JIRA_TOKEN=your_personal_access_token_here
```

The CLI reads these values using `dotenv`. Keep `.env` out of version control.

Alternatively, for system-wide/global installs you can create a config file so the global CLI doesn't rely on a local `.env` file. Supported locations (checked in order):

- `~/.jira-cli` (simple KEY=VALUE lines),
- `~/.jira-cli.json` (JSON with { "url": "...", "token": "..." }),
- `~/.config/jira-cli/config.json` (JSON with { "url": "...", "token": "..." }).

Example `~/.jira-cli` contents:

```
JIRA_URL=https://your-jira.example.com
JIRA_TOKEN=your_personal_access_token_here
```

Example JSON config (`~/.config/jira-cli/config.json`):

```json
{
	"url": "https://your-jira.example.com",
	"token": "your_personal_access_token_here"
}
```

### Install (local development)
Install dependencies and run the CLI locally:

```bash
# from the project root
npm install

# run the TypeScript CLI directly (dev)
npm run cli -- --help
```

Important development note:

1. Add unit tests for new behavior and make sure they run locally.
2. Tests must pass before committing changes. Run:

```bash
npm test
# or
npx vitest
```

3. After a successful build and tests, install the CLI globally so you can use it system-wide during development:

```bash
npm install -g .
# then run
jira-cli --help
```

### Install (make CLI available system-wide)
You have two simple options to make the `jira-cli` command available globally on your machine.

1) Use `npm link` (recommended for active development)

```bash
# from the project root
npm link

# now you can run the global command
jira-cli --help
```

2) Install globally (production/simple install)

```bash
# from the project root
npm install -g .

# then use
jira-cli --help
```

To undo the link:

```bash
npm unlink -g jira-cli   # or run npm unlink inside the project then unlink globally
```

### Quick usage examples

- Show help:

```bash
jira-cli --help
```

- List tickets assigned to you (limit 10):

```bash
jira-cli list --assignee me --limit 10
```

- Run a saved filter by id or name:

```bash
jira-cli filter 30746 --limit 20
# or
jira-cli filter "My Filter Name" --limit 10
```

- Interactively pick a saved filter and then a ticket:

```bash
jira-cli pick-filter --limit 10
```

- Change a ticket's priority interactively (will ask for confirmation):

```bash
jira-cli pick-priority BASAL-1053
```

- Change status interactively (or use `--dry-run` to list transitions):

```bash
jira-cli set-status BASAL-1053 --dry-run
jira-cli set-status BASAL-1053
```

Notes:
- Write operations prompt for confirmation by default; use `--force` on `set-status` to skip confirmation in scripts.
- `set-status` respects per-issue transitions exposed by JIRA (it prefers per-issue transitions and will fail if you lack permission or a transition requires extra fields).


### Project Management Workflow
1. Review the current phase tasks in `pm/phase1/TASKS.md`
2. Check the copilot instructions in `.github/copilot-instructions.md`
3. Set up your development environment
4. Start working on assigned tasks

## Project Structure
```
jira-cli/
├── .github/
│   └── copilot-instructions.md  # Development guidelines for AI assistance
├── README.md                    # This file
├── pm/                          # Project management
│   └── phase1/                  # Current phase
│       └── TASKS.md             # Task tracking
└── src/                         # Source code (create as needed)
```

## Contributing
1. Check current tasks and pick an unassigned TODO item
2. Update task status to IN_PROGRESS
3. Work on the task following project guidelines
4. Write tests for new functionality
5. Update task status as you progress
6. Mark as DONE when complete

## License
[Specify your license here]

---

*Generated on: 10/02/2025, 08:08:41*
