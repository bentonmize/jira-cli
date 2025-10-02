#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import { JiraClient } from './jira-client.js';

const program = new Command();

// Initialize JIRA client
const jiraClient = new JiraClient();

program
  .name('jira-cli')
  .description('CLI tool for JIRA operations')
  .version('1.0.0');

// Get single ticket command
program
  .command('get <ticketId>')
  .description('Get details for a specific JIRA ticket')
  .action(async (ticketId: string) => {
    try {
      console.log(chalk.blue(`🔍 Fetching ticket ${ticketId}...`));
      const ticket = await jiraClient.getTicket(ticketId);
      
      if (ticket) {
        console.log(chalk.green('✅ Ticket found!'));
        console.log('');
        console.log(chalk.bold.cyan('Key:'), ticket.key);
        console.log(chalk.bold.cyan('Summary:'), ticket.fields.summary);
        console.log(chalk.bold.cyan('Status:'), chalk.yellow(ticket.fields.status.name));
        console.log(chalk.bold.cyan('Assignee:'), ticket.fields.assignee?.displayName || 'Unassigned');
        console.log(chalk.bold.cyan('Reporter:'), ticket.fields.reporter?.displayName || 'Unknown');
        console.log(chalk.bold.cyan('Priority:'), ticket.fields.priority?.name || 'None');
        console.log(chalk.bold.cyan('Type:'), ticket.fields.issuetype?.name || 'Unknown');
        
        if (ticket.fields.description) {
          console.log('');
          console.log(chalk.bold.cyan('Description:'));
          console.log(ticket.fields.description);
        }
      } else {
        console.log(chalk.red('❌ Ticket not found'));
      }
    } catch (error) {
      console.error(chalk.red('❌ Error fetching ticket:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// List tickets command
program
  .command('list')
  .description('List JIRA tickets with optional filters')
  .option('-a, --assignee <assignee>', 'Filter by assignee (use "me" for current user)')
  .option('-s, --status <status>', 'Filter by status')
  .option('-p, --project <project>', 'Filter by project key')
  .option('-l, --limit <limit>', 'Limit number of results', '20')
  .action(async (options) => {
    try {
      console.log(chalk.blue('🔍 Searching for tickets...'));
      
      // Build JQL query based on options
      const jqlParts: string[] = [];
      
      if (options.assignee) {
        if (options.assignee.toLowerCase() === 'me') {
          jqlParts.push('assignee = currentUser()');
        } else {
          jqlParts.push(`assignee = "${options.assignee}"`);
        }
      }
      
      if (options.status) {
        jqlParts.push(`status = "${options.status}"`);
      }
      
      if (options.project) {
        jqlParts.push(`project = "${options.project}"`);
      }
      
      const jql = jqlParts.length > 0 ? jqlParts.join(' AND ') : '';
      const maxResults = parseInt(options.limit) || 20;
      
      console.log(chalk.gray(`JQL: ${jql || '(no filters)'}`));
      console.log('');
      
      const response = await jiraClient.searchTickets(jql, maxResults);
      
      if (response.issues && response.issues.length > 0) {
        console.log(chalk.green(`✅ Found ${response.issues.length} ticket(s):`));
        console.log('');
        
        // Print header
        const keyWidth = 12;
        const statusWidth = 18;
        const assigneeWidth = 18;
        const typeWidth = 12;
        
        console.log(
          chalk.bold(
            'KEY'.padEnd(keyWidth) + ' ' +
            'STATUS'.padEnd(statusWidth) + ' ' +
            'ASSIGNEE'.padEnd(assigneeWidth) + ' ' +
            'TYPE'.padEnd(typeWidth) + ' ' +
            'SUMMARY'
          )
        );
        console.log(chalk.gray('─'.repeat(100)));
        
        // Print tickets
        response.issues.forEach((ticket: any) => {
          const key = ticket.key.padEnd(keyWidth);
          const status = (ticket.fields.status?.name || 'Unknown').substring(0, statusWidth - 1).padEnd(statusWidth);
          const assignee = (ticket.fields.assignee?.displayName || 'Unassigned').substring(0, assigneeWidth - 1).padEnd(assigneeWidth);
          const type = (ticket.fields.issuetype?.name || 'Unknown').substring(0, typeWidth - 1).padEnd(typeWidth);
          const summary = (ticket.fields.summary || 'No summary').substring(0, 60);
          
          console.log(
            chalk.cyan(key) + ' ' +
            chalk.yellow(status) + ' ' +
            chalk.green(assignee) + ' ' +
            chalk.magenta(type) + ' ' +
            summary
          );
        });
        
        if (response.total > response.issues.length) {
          console.log('');
          console.log(chalk.gray(`Showing ${response.issues.length} of ${response.total} total results`));
        }
      } else {
        console.log(chalk.yellow('📭 No tickets found matching your criteria'));
      }
    } catch (error) {
      console.error(chalk.red('❌ Error searching tickets:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Status discovery command
program
  .command('status-options')
  .description('Discover available statuses for JIRA projects')
  .option('-p, --project <project>', 'Get statuses for specific project')
  .action(async (options) => {
    try {
      console.log(chalk.blue('🔍 Discovering available statuses...'));
      
      if (options.project) {
        // Get statuses for specific project
        const statuses = await jiraClient.getProjectStatuses(options.project);
        if (statuses && statuses.length > 0) {
          console.log(chalk.green(`✅ Statuses for project ${options.project}:`));
          console.log('');
          statuses.forEach((status: any) => {
            console.log(chalk.yellow(`• ${status.name}`));
          });
        } else {
          console.log(chalk.yellow(`📭 No statuses found for project ${options.project}`));
        }
      } else {
        // Get all statuses across projects
        const statuses = await jiraClient.getAllStatuses();
        if (statuses && statuses.length > 0) {
          console.log(chalk.green(`✅ All available statuses:`));
          console.log('');
          statuses.forEach((status: any) => {
            console.log(chalk.yellow(`• ${status.name}`));
          });
        } else {
          console.log(chalk.yellow('📭 No statuses found'));
        }
      }
    } catch (error) {
      console.error(chalk.red('❌ Error fetching statuses:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Test connection command
program
  .command('test')
  .description('Test JIRA connection')
  .action(async () => {
    try {
      console.log(chalk.blue('🔧 Testing JIRA connection...'));
      const isConnected = await jiraClient.testConnection();
      
      if (isConnected) {
        console.log(chalk.green('✅ JIRA connection successful!'));
      } else {
        console.log(chalk.red('❌ JIRA connection failed'));
        process.exit(1);
      }
    } catch (error) {
      console.error(chalk.red('❌ Connection error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// List saved filters command
program
  .command('filters')
  .description('List your saved JIRA filters')
  .action(async () => {
    try {
      console.log(chalk.blue('🔍 Getting your saved filters...'));
      const filters = await jiraClient.getMyFilters();
      
      if (filters && filters.length > 0) {
        console.log(chalk.green(`✅ Found ${filters.length} saved filter(s):`));
        console.log('');
        
        // Print header
        const idWidth = 8;
        const nameWidth = 30;
        
        console.log(
          chalk.bold(
            'ID'.padEnd(idWidth) + ' ' +
            'NAME'.padEnd(nameWidth) + ' ' +
            'DESCRIPTION'
          )
        );
        console.log(chalk.gray('─'.repeat(80)));
        
        // Print filters
        filters.forEach((filter: any) => {
          const id = filter.id.padEnd(idWidth);
          const name = (filter.name || 'Unnamed').substring(0, nameWidth - 1).padEnd(nameWidth);
          const description = (filter.description || 'No description').substring(0, 40);
          
          console.log(
            chalk.cyan(id) + ' ' +
            chalk.yellow(name) + ' ' +
            chalk.gray(description)
          );
        });
        
        console.log('');
        console.log(chalk.gray('💡 Use "filter <id>" or "filter <name>" to run a specific filter'));
      } else {
        console.log(chalk.yellow('📭 No saved filters found'));
      }
    } catch (error) {
      console.error(chalk.red('❌ Error getting filters:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Execute saved filter command
program
  .command('filter <filterIdOrName>')
  .description('Execute a saved JIRA filter by ID or name')
  .option('-l, --limit <limit>', 'Limit number of results', '20')
  .action(async (filterIdOrName: string, options) => {
    try {
      console.log(chalk.blue(`🔍 Executing filter: ${filterIdOrName}...`));
      
      let filterId = filterIdOrName;
      
      // If it's not a number, try to find filter by name
      if (isNaN(parseInt(filterIdOrName))) {
        console.log(chalk.gray('Looking up filter by name...'));
        const filters = await jiraClient.getMyFilters();
        const matchingFilter = filters.find((f: any) => 
          f.name.toLowerCase().includes(filterIdOrName.toLowerCase())
        );
        
        if (!matchingFilter) {
          console.log(chalk.red(`❌ No filter found matching "${filterIdOrName}"`));
          console.log(chalk.yellow('💡 Use "filters" command to see available filters'));
          process.exit(1);
        }
        
        filterId = matchingFilter.id;
        console.log(chalk.gray(`Found filter: ${matchingFilter.name} (ID: ${filterId})`));
      }
      
      const maxResults = parseInt(options.limit) || 20;
      const result = await jiraClient.executeFilter(filterId, maxResults);
      
      if (result.results.issues && result.results.issues.length > 0) {
        console.log(chalk.green(`✅ Filter "${result.filter.name}" returned ${result.results.issues.length} ticket(s):`));
        console.log(chalk.gray(`JQL: ${result.filter.jql}`));
        console.log('');
        
        // Print header
        const keyWidth = 12;
        const statusWidth = 18;
        const assigneeWidth = 18;
        const typeWidth = 12;
        
        console.log(
          chalk.bold(
            'KEY'.padEnd(keyWidth) + ' ' +
            'STATUS'.padEnd(statusWidth) + ' ' +
            'ASSIGNEE'.padEnd(assigneeWidth) + ' ' +
            'TYPE'.padEnd(typeWidth) + ' ' +
            'SUMMARY'
          )
        );
        console.log(chalk.gray('─'.repeat(100)));
        
        // Print tickets
        result.results.issues.forEach((ticket: any) => {
          const key = ticket.key.padEnd(keyWidth);
          const status = (ticket.fields.status?.name || 'Unknown').substring(0, statusWidth - 1).padEnd(statusWidth);
          const assignee = (ticket.fields.assignee?.displayName || 'Unassigned').substring(0, assigneeWidth - 1).padEnd(assigneeWidth);
          const type = (ticket.fields.issuetype?.name || 'Unknown').substring(0, typeWidth - 1).padEnd(typeWidth);
          const summary = (ticket.fields.summary || 'No summary').substring(0, 60);
          
          console.log(
            chalk.cyan(key) + ' ' +
            chalk.yellow(status) + ' ' +
            chalk.green(assignee) + ' ' +
            chalk.magenta(type) + ' ' +
            summary
          );
        });
        
        if (result.results.total > result.results.issues.length) {
          console.log('');
          console.log(chalk.gray(`Showing ${result.results.issues.length} of ${result.results.total} total results`));
        }
      } else {
        console.log(chalk.yellow(`📭 Filter "${result.filter.name}" returned no results`));
      }
    } catch (error) {
      console.error(chalk.red('❌ Error executing filter:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

program.parse();