import axios from 'axios';
import chalk from 'chalk';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

interface JiraConfig {
  url: string;
  token: string;
}

class JiraClient {
  private config: JiraConfig;
  private headers: { Authorization: string };

  constructor(config: JiraConfig) {
    this.config = config;
    this.headers = {
      Authorization: `Bearer ${config.token}`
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
}

// Test script
async function main() {
  console.log(chalk.bold.blue('🤖 JIRA Agent Test Suite\n'));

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