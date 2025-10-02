# Hybrid CLI + LLM Agent Architecture

## The Concept

### 🔧 **Layer 1: CLI Tool (Direct Access)**
```bash
# Direct CLI commands for power users:
./jira-cli get ABC-123
./jira-cli status ABC-123 "In Progress" 
./jira-cli comment ABC-123 "Starting work on this"
./jira-cli list --assignee me --status "To Do"
```

### 🤖 **Layer 2: LLM Agent (Natural Language)**
```bash
# AI agent that uses the CLI tool:
./agent "Check what tickets I have assigned to me"
./agent "Set ticket ABC-123 to in progress and add a comment"
./agent "What's the status of my tickets this week?"
```

## How It Works

### **Architecture Flow:**
```
[User] → [LLM Agent] → [Parses intent] → [Calls CLI tool] → [Returns results]
                 ↕
            [Ollama Llama 3.2]
```

### **Example Interaction:**
```bash
$ ./agent "Set ticket DEV-456 to done and add a comment that I fixed the bug"

🤖 I'll help you with that. Let me:
1. Update ticket DEV-456 status to "Done"  
2. Add comment: "Fixed the bug"

🔧 Running: jira-cli status DEV-456 "Done"
✅ Status updated successfully

🔧 Running: jira-cli comment DEV-456 "Fixed the bug"  
✅ Comment added successfully

✨ Task completed! Ticket DEV-456 is now marked as Done.
```

## Benefits of This Approach

### ✅ **For Power Users:**
- **Fast direct access:** `jira-cli status ABC-123 "Done"`
- **Scriptable:** Can use in bash scripts, CI/CD
- **Predictable:** Same commands, same results

### ✅ **For Natural Interaction:**
- **Conversational:** "What tickets do I have?"
- **Context aware:** Remembers previous commands
- **Error handling:** "That ticket doesn't exist, did you mean XYZ-123?"

### ✅ **For Development:**
- **Modular:** CLI tool works independently 
- **Testable:** Can test each layer separately
- **Extensible:** Easy to add new CLI commands

## Implementation Plan

### **Phase 1: Build CLI Tool**
```bash
./jira-cli get <ticket-id>
./jira-cli status <ticket-id> <new-status>
./jira-cli comment <ticket-id> <comment>
./jira-cli list [--assignee] [--status]
./jira-cli search <query>
```

### **Phase 2: Build LLM Agent**
```bash
./agent <natural-language-command>
```

### **Phase 3: Advanced Features**
```bash
./agent --interactive    # Chat mode
./agent --watch         # Monitor tickets
./agent --schedule "daily summary"
```

## Technical Implementation

### **CLI Tool (Node.js + Commander.js)**
```javascript
// jira-cli.js
import { program } from 'commander';
import { JiraClient } from './jira-client.js';

program
  .command('get <ticketId>')
  .description('Get ticket information')
  .action(async (ticketId) => {
    const jira = new JiraClient(config);
    const ticket = await jira.getTicket(ticketId);
    console.log(JSON.stringify(ticket, null, 2));
  });

program
  .command('status <ticketId> <newStatus>')
  .description('Update ticket status')
  .action(async (ticketId, newStatus) => {
    const jira = new JiraClient(config);
    await jira.updateTicketStatus(ticketId, newStatus);
    console.log(`✅ Updated ${ticketId} to ${newStatus}`);
  });
```

### **LLM Agent (Ollama + CLI Calls)**
```javascript
// agent.js
import { exec } from 'child_process';
import { promisify } from 'util';

class Agent {
  async processCommand(userInput) {
    // Ask Ollama to analyze the request
    const analysis = await this.askOllama(`
      User wants: "${userInput}"
      
      Available CLI commands:
      - jira-cli get <ticket-id>
      - jira-cli status <ticket-id> <status>
      - jira-cli comment <ticket-id> <comment>
      
      What CLI commands should I run? Respond with JSON.
    `);
    
    // Execute the CLI commands
    for (const command of analysis.commands) {
      const result = await this.runCLI(command);
      console.log(result);
    }
  }
}
```

## Example CLI Commands We'd Build

```bash
# Basic operations
./jira-cli get ABC-123
./jira-cli status ABC-123 "In Progress"
./jira-cli comment ABC-123 "Working on this now"

# List/search operations  
./jira-cli list --assignee me
./jira-cli list --status "To Do"
./jira-cli search "bug AND priority = High"

# Bulk operations
./jira-cli bulk-status --query "assignee = me AND status = 'To Do'" --status "In Progress"

# Output formats
./jira-cli get ABC-123 --format json
./jira-cli get ABC-123 --format table
./jira-cli list --format csv > my-tickets.csv
```

## Want to Start Building?

I can build this hybrid approach:

1. **Start with CLI tool** - Get the direct commands working
2. **Add LLM agent** - That calls the CLI tool
3. **Polish both** - Add advanced features

This gives you both **power** (direct CLI) and **convenience** (natural language) in one tool.

Should we start with the CLI tool structure?