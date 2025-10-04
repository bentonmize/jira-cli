import axios from 'axios';
import chalk from 'chalk';
import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';

// Load environment variables
dotenv.config();

interface JiraConfig {
  url: string;
  token: string;
}

class JiraClient {
  private config: JiraConfig;
  private headers: { Authorization: string };

  constructor(config?: JiraConfig) {
    // Use provided config first, then env vars, then global config file fallback
    if (config && config.url && config.token) {
      this.config = config;
    } else {
      const envUrl = process.env.JIRA_URL;
      const envToken = process.env.JIRA_TOKEN;

      if (envUrl && envToken) {
        this.config = { url: envUrl, token: envToken };
      } else {
        // Try global config locations
        const possiblePaths = [
          path.join(os.homedir(), '.jira-cli'),
          path.join(os.homedir(), '.jira-cli.json'),
          path.join(os.homedir(), '.config', 'jira-cli', 'config.json')
        ];

        let found: JiraConfig | null = null;
        for (const p of possiblePaths) {
          try {
            if (!fs.existsSync(p)) continue;
            const data = fs.readFileSync(p, 'utf8');
            // allow plain key=value or JSON
            if (data.trim().startsWith('{')) {
              const parsed = JSON.parse(data);
              if (parsed.url && parsed.token) {
                found = { url: parsed.url, token: parsed.token };
                break;
              }
            } else {
              // parse simple KEY=VAL lines
              const lines = data.split(/\r?\n/);
              const map: any = {};
              for (const line of lines) {
                const m = line.match(/^\s*([^=]+)=(.*)$/);
                if (m) map[m[1].trim()] = m[2].trim();
              }
              if (map.JIRA_URL && map.JIRA_TOKEN) {
                found = { url: map.JIRA_URL, token: map.JIRA_TOKEN };
                break;
              }
            }
          } catch (e) {
            // ignore and continue
          }
        }

        if (found) {
          this.config = found;
        } else {
          throw new Error('JIRA configuration not found. Set JIRA_URL and JIRA_TOKEN in environment or create ~/.jira-cli or ~/.config/jira-cli/config.json');
        }
      }
    }

    // Validate URL
    try {
      // eslint-disable-next-line no-new
      new URL(this.config.url);
    } catch (e) {
      throw new Error(`Invalid JIRA_URL: ${this.config.url}`);
    }

    this.headers = {
      Authorization: `Bearer ${this.config.token}`
    };
  }

  /**
   * Test the JIRA connection and authentication
   */
  async testConnection(): Promise<boolean> {
    try {
      console.log(chalk.blue('🔍 Testing JIRA connection...'));
      
      const response = await axios.get(
        `${this.config.url}/rest/api/2/myself`,
        { 
          headers: this.headers,
          timeout: 10000 
        }
      );

      console.log(chalk.green('✅ JIRA connection successful!'));
      console.log(chalk.gray(`   User: ${response.data.displayName}`));
      console.log(chalk.gray(`   Email: ${response.data.emailAddress}`));
      return true;

    } catch (error: any) {
      console.log(chalk.red('❌ JIRA connection failed:'));
      
      if (error.response) {
        console.log(chalk.red(`   Status: ${error.response.status}`));
        console.log(chalk.red(`   Message: ${error.response.statusText}`));
        
        if (error.response.status === 401) {
          console.log(chalk.yellow('   💡 This usually means your email or token is incorrect'));
        } else if (error.response.status === 403) {
          console.log(chalk.yellow('   💡 This usually means you don\'t have API access permissions'));
        }
      } else if (error.code === 'ENOTFOUND') {
        console.log(chalk.red('   Network error: Cannot reach JIRA server'));
        console.log(chalk.yellow('   💡 Check your VPN connection'));
      } else {
        console.log(chalk.red(`   Error: ${error.message}`));
      }
      
      return false;
    }
  }

  /**
   * Get information about a JIRA ticket
   */
  async getTicket(ticketId: string) {
    try {
      console.log(chalk.blue(`🎫 Getting ticket ${ticketId}...`));
      
      const response = await axios.get(
        `${this.config.url}/rest/api/2/issue/${ticketId}`,
        { headers: this.headers }
      );

      const issue = response.data;
      console.log(chalk.green('✅ Ticket found:'));
      console.log(chalk.white(`   Key: ${issue.key}`));
      console.log(chalk.white(`   Summary: ${issue.fields.summary}`));
      console.log(chalk.white(`   Status: ${issue.fields.status.name}`));
      console.log(chalk.white(`   Assignee: ${issue.fields.assignee?.displayName || 'Unassigned'}`));
      
      return issue;

    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log(chalk.red(`❌ Ticket ${ticketId} not found`));
      } else {
        console.log(chalk.red(`❌ Error getting ticket: ${error.message}`));
      }
      return null;
    }
  }

  /**
   * Update a ticket's status
   */
  async updateTicketStatus(ticketId: string, newStatus: string) {
    try {
      console.log(chalk.blue(`🔄 Updating ${ticketId} status to "${newStatus}"...`));
      
      // First, get available transitions
      const transitionsResponse = await axios.get(
        `${this.config.url}/rest/api/2/issue/${ticketId}/transitions`,
        { headers: this.headers }
      );

      const transitions = transitionsResponse.data.transitions;
      const targetTransition = transitions.find((t: any) => 
        t.to.name.toLowerCase() === newStatus.toLowerCase()
      );

      if (!targetTransition) {
        console.log(chalk.red(`❌ Cannot transition to "${newStatus}"`));
        console.log(chalk.yellow('   Available transitions:'));
        transitions.forEach((t: any) => {
          console.log(chalk.yellow(`   - ${t.to.name}`));
        });
        return false;
      }

      // Perform the transition
      await axios.post(
        `${this.config.url}/rest/api/2/issue/${ticketId}/transitions`,
        {
          transition: {
            id: targetTransition.id
          }
        },
        { headers: this.headers }
      );

      console.log(chalk.green(`✅ Successfully updated ${ticketId} to "${newStatus}"`));
      return true;

    } catch (error: any) {
      console.log(chalk.red(`❌ Error updating ticket: ${error.message}`));
      return false;
    }
  }

  /**
   * Add a comment to a ticket
   */
  async addComment(ticketId: string, comment: string) {
    try {
      console.log(chalk.blue(`💬 Adding comment to ${ticketId}...`));
      
      await axios.post(
        `${this.config.url}/rest/api/2/issue/${ticketId}/comment`,
        {
          body: comment
        },
        { headers: this.headers }
      );

      console.log(chalk.green(`✅ Comment added to ${ticketId}`));
      return true;

    } catch (error: any) {
      console.log(chalk.red(`❌ Error adding comment: ${error.message}`));
      return false;
    }
  }

  /**
   * Search for tickets using JQL
   */
  async searchTickets(jql: string = '', maxResults: number = 20) {
    try {
      const params = new URLSearchParams({
        jql,
        maxResults: maxResults.toString(),
        fields: 'key,summary,status,assignee,reporter,priority,issuetype,description'
      });

      const response = await axios.get(
        `${this.config.url}/rest/api/2/search?${params}`,
        { headers: this.headers }
      );

      return response.data;

    } catch (error: any) {
      console.log(chalk.red(`❌ Error searching tickets: ${error.message}`));
      throw error;
    }
  }

  /**
   * Get available statuses for a specific project
   */
  async getProjectStatuses(projectKey: string) {
    try {
      const response = await axios.get(
        `${this.config.url}/rest/api/2/project/${projectKey}/statuses`,
        { headers: this.headers }
      );

      // Flatten the statuses from all issue types
      const allStatuses = new Map();
      response.data.forEach((issueType: any) => {
        issueType.statuses.forEach((status: any) => {
          allStatuses.set(status.id, status);
        });
      });

      return Array.from(allStatuses.values());

    } catch (error: any) {
      console.log(chalk.red(`❌ Error getting project statuses: ${error.message}`));
      throw error;
    }
  }

  /**
   * Get all available statuses in JIRA
   */
  async getAllStatuses() {
    try {
      const response = await axios.get(
        `${this.config.url}/rest/api/2/status`,
        { headers: this.headers }
      );

      return response.data;

    } catch (error: any) {
      console.log(chalk.red(`❌ Error getting all statuses: ${error.message}`));
      throw error;
    }
  }

  /**
   * Get user's saved filters
   */
  async getMyFilters() {
    try {
      const response = await axios.get(
        `${this.config.url}/rest/api/2/filter/favourite`,
        { headers: this.headers }
      );

      return response.data;

    } catch (error: any) {
      console.log(chalk.red(`❌ Error getting filters: ${error.message}`));
      throw error;
    }
  }

  /**
   * Execute a saved filter by ID
   */
  async executeFilter(filterId: string, maxResults: number = 20) {
    try {
      const params = new URLSearchParams({
        maxResults: maxResults.toString(),
        fields: 'key,summary,status,assignee,reporter,priority,issuetype,description'
      });

      const response = await axios.get(
        `${this.config.url}/rest/api/2/filter/${filterId}?${params}`,
        { headers: this.headers }
      );

      // Get the filter details first
      const filterResponse = await axios.get(
        `${this.config.url}/rest/api/2/filter/${filterId}`,
        { headers: this.headers }
      );

      // Execute the search using the filter's JQL
      const searchResponse = await axios.get(
        `${this.config.url}/rest/api/2/search?jql=${encodeURIComponent(filterResponse.data.jql)}&maxResults=${maxResults}&fields=key,summary,status,assignee,reporter,priority,issuetype,description`,
        { headers: this.headers }
      );

      return {
        filter: filterResponse.data,
        results: searchResponse.data
      };

    } catch (error: any) {
      console.log(chalk.red(`❌ Error executing filter: ${error.message}`));
      throw error;
    }
  }

  /**
   * Get available priorities
   */
  async getPriorities() {
    try {
      const response = await axios.get(
        `${this.config.url}/rest/api/2/priority`,
        { headers: this.headers }
      );

      return response.data;

    } catch (error: any) {
      console.log(chalk.red(`❌ Error getting priorities: ${error.message}`));
      throw error;
    }
  }

  /**
   * Get editable/allowed priority values for a specific issue.
   * Uses the editmeta endpoint which takes into account field contexts, screen schemes, validators, etc.
   */
  async getEditablePriorities(issueId: string) {
    try {
      const response = await axios.get(
        `${this.config.url}/rest/api/2/issue/${issueId}/editmeta`,
        { headers: this.headers }
      );

      // The editmeta payload contains a `fields` map. Priority field (id: "priority") should have allowedValues
      const fields = response.data.fields || {};
      const priorityField = fields.priority || fields['priority'];

      if (priorityField && Array.isArray(priorityField.allowedValues)) {
        return priorityField.allowedValues;
      }

      return [];
    } catch (error: any) {
      console.log(chalk.yellow(`⚠️ Could not fetch per-issue editable priorities: ${error.message}`));
      // Don't throw — caller can fall back to global priorities
      return [];
    }
  }

  /**
   * Update a ticket's priority
   */
  async updateTicketPriority(ticketId: string, priorityId: string) {
    try {
      console.log(chalk.blue(`🔄 Updating ${ticketId} priority...`));
      
      await axios.put(
        `${this.config.url}/rest/api/2/issue/${ticketId}`,
        {
          fields: {
            priority: {
              id: priorityId
            }
          }
        },
        { headers: this.headers }
      );

      console.log(chalk.green(`✅ Successfully updated ${ticketId} priority`));
      return true;

    } catch (error: any) {
      console.log(chalk.red(`❌ Error updating ticket priority: ${error.message}`));
      return false;
    }
  }

  /**
   * Get comments for an issue
   */
  async getComments(ticketId: string) {
    try {
      const response = await axios.get(
        `${this.config.url}/rest/api/2/issue/${ticketId}/comment`,
        { headers: this.headers }
      );

      return response.data.comments || [];
    } catch (error: any) {
      console.log(chalk.red(`❌ Error getting comments for ${ticketId}: ${error.message}`));
      throw error;
    }
  }

  /**
   * Get issue changelog (history)
   */
  async getChangelog(ticketId: string) {
    try {
      const response = await axios.get(
        `${this.config.url}/rest/api/2/issue/${ticketId}?expand=changelog`,
        { headers: this.headers }
      );

      return response.data.changelog || { histories: [] };
    } catch (error: any) {
      console.log(chalk.red(`❌ Error getting changelog for ${ticketId}: ${error.message}`));
      throw error;
    }
  }

  /**
   * Get attachments metadata for an issue
   */
  async getAttachments(ticketId: string) {
    try {
      const response = await axios.get(
        `${this.config.url}/rest/api/2/issue/${ticketId}?fields=attachment`,
        { headers: this.headers }
      );

      return response.data.fields?.attachment || [];
    } catch (error: any) {
      console.log(chalk.red(`❌ Error getting attachments for ${ticketId}: ${error.message}`));
      throw error;
    }
  }

  /**
   * Get available transitions for an issue
   */
  async getTransitions(ticketId: string) {
    try {
      const response = await axios.get(
        `${this.config.url}/rest/api/2/issue/${ticketId}/transitions`,
        { headers: this.headers }
      );

      return response.data.transitions || [];
    } catch (error: any) {
      console.log(chalk.red(`❌ Error getting transitions for ${ticketId}: ${error.message}`));
      throw error;
    }
  }

  /**
   * Transition an issue using a transition id and optional payload
   */
  async transitionIssue(ticketId: string, transitionId: string, payload?: any) {
    try {
      const body: any = { transition: { id: transitionId } };
      if (payload && typeof payload === 'object') {
        // merge additional fields into the body if provided
        Object.assign(body, payload);
      }

      const response = await axios.post(
        `${this.config.url}/rest/api/2/issue/${ticketId}/transitions`,
        body,
        { headers: this.headers }
      );

      return { success: true, data: response.data };
    } catch (error: any) {
      // Return structured error details
      const err = {
        success: false,
        status: error.response?.status,
        message: error.response?.data || error.message
      };
      console.log(chalk.red(`❌ Error transitioning ${ticketId}: ${err.message}`));
      return err;
    }
  }

  /**
   * Assign the issue to the current authenticated user if it's not already assigned.
   */
  async assignIssueToMe(ticketId: string) {
    try {
      console.log(chalk.blue(`🔄 Assigning ${ticketId} to current user if unassigned...`));

      // Fetch the issue to check current assignee
      const issueResp = await axios.get(`${this.config.url}/rest/api/2/issue/${ticketId}`, { headers: this.headers });
      const issue = issueResp.data;
      const currentAssignee = issue.fields?.assignee;
      if (currentAssignee) {
        console.log(chalk.yellow(`⚠️ ${ticketId} is already assigned to ${currentAssignee.displayName || currentAssignee.name || currentAssignee.accountId}`));
        return false;
      }

      // Get current user details
      const meResp = await axios.get(`${this.config.url}/rest/api/2/myself`, { headers: this.headers });
      const me = meResp.data;

      // Prefer accountId (Cloud), fall back to name or key if available
      const accountId = me.accountId || me.name || me.key || me.userName;
      if (!accountId) {
        console.log(chalk.red('❌ Could not determine current user account id/name to assign the issue'));
        return false;
      }

      // Try assigning using accountId (modern JIRA expects accountId)
      try {
        await axios.put(
          `${this.config.url}/rest/api/2/issue/${ticketId}/assignee`,
          { accountId },
          { headers: this.headers }
        );
        console.log(chalk.green(`✅ ${ticketId} assigned to ${me.displayName || accountId}`));
        return true;
      } catch (errAssign: any) {
        // Try legacy 'name' property if accountId failed (server may expect username)
        try {
          await axios.put(
            `${this.config.url}/rest/api/2/issue/${ticketId}/assignee`,
            { name: me.name || me.userName || accountId },
            { headers: this.headers }
          );
          console.log(chalk.green(`✅ ${ticketId} assigned to ${me.displayName || accountId}`));
          return true;
        } catch (err2: any) {
          console.log(chalk.red(`❌ Failed to assign ${ticketId}: ${errAssign?.message || err2?.message || 'unknown error'}`));
          return false;
        }
      }

    } catch (error: any) {
      console.log(chalk.red(`❌ Error assigning issue: ${error.message}`));
      return false;
    }
  }
}

// Test script
async function main() {
  console.log(chalk.bold.blue('🤖 JIRA CLI Test Suite\n'));

  // Check environment variables
  const requiredVars = ['JIRA_URL', 'JIRA_TOKEN'];
  const missing = requiredVars.filter(v => !process.env[v]);
  
  if (missing.length > 0) {
    console.log(chalk.red('❌ Missing environment variables:'));
    missing.forEach(v => console.log(chalk.red(`   ${v}`)));
    console.log(chalk.yellow('\n💡 Create a .env file with your credentials (see .env.example)'));
    process.exit(1);
  }

  const jira = new JiraClient({
    url: process.env.JIRA_URL!,
    token: process.env.JIRA_TOKEN!
  });

  // Test connection
  const connected = await jira.testConnection();
  if (!connected) {
    console.log(chalk.red('\n❌ Cannot connect to JIRA. Please check your credentials.'));
    process.exit(1);
  }

  console.log(chalk.green('\n🎉 JIRA integration is working! You can now build your agent.'));
  
  // Example usage
  console.log(chalk.blue('\n📖 Example usage:'));
  console.log(chalk.gray('   await jira.getTicket("ABC-123");'));
  console.log(chalk.gray('   await jira.updateTicketStatus("ABC-123", "In Progress");'));
  console.log(chalk.gray('   await jira.addComment("ABC-123", "Starting work on this");'));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export { JiraClient };