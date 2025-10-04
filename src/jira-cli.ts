#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import { JiraClient } from './jira-client.js';
import { exec } from 'child_process';
import { promisify } from 'util';

const execP = promisify(exec);

const program = new Command();

// Initialize JIRA client
const jiraClient = new JiraClient();

// Reusable interactive priority change flow
async function interactiveChangePriority(ticketId: string) {
  try {
    console.log(chalk.blue(`🔍 Loading ticket ${ticketId} and available priorities...`));
    // Prefer per-issue editable priorities (respects field contexts/screens/validators)
    const ticketPromise = jiraClient.getTicket(ticketId);
    const editablePrioritiesPromise = jiraClient.getEditablePriorities(ticketId).catch(() => []);
    const globalPrioritiesPromise = jiraClient.getPriorities().catch(() => []);

    const ticket = await ticketPromise;
    let priorities = await editablePrioritiesPromise;
    const usedEditable = Array.isArray(priorities) && priorities.length > 0;

    if (!usedEditable) {
      // fallback to global priorities
      priorities = await globalPrioritiesPromise;
      console.log(chalk.yellow('⚠️ Using global priorities (per-issue editable priorities not available or empty)'));
    }

    if (!ticket) return false;

    const currentPriority = ticket.fields.priority?.name || 'None';
    console.log(chalk.gray(`Current priority: ${currentPriority}`));
    console.log('');

    // Normalize priority objects: editablePriorities have 'id' and 'value' or 'name'
    const priorityChoices = (priorities || []).map((priority: any) => {
      const name = priority.name || priority.value || String(priority);
      const id = priority.id || priority.key || name;
      return {
        name: `${name} ${name === currentPriority ? chalk.gray('(current)') : ''}`,
        value: id,
        short: name
      };
    });

    priorityChoices.push({ name: chalk.gray('✕ Cancel'), value: 'cancel', short: 'Cancel' });

    const answer = await inquirer.prompt([
      { type: 'list', name: 'priorityId', message: `Select new priority for ${ticketId}:`, choices: priorityChoices, pageSize: 10 }
    ]);

    if (answer.priorityId === 'cancel') {
      console.log(chalk.gray('Operation cancelled'));
      return false;
    }

    const selectedPriority = priorities.find((p: any) => p.id === answer.priorityId);
    const confirmation = await inquirer.prompt([
      { type: 'confirm', name: 'confirmed', message: `Update ${ticketId} priority from "${currentPriority}" to "${selectedPriority.name}"?`, default: false }
    ]);

    if (!confirmation.confirmed) {
      console.log(chalk.gray('Operation cancelled'));
      return false;
    }

    const success = await jiraClient.updateTicketPriority(ticketId, answer.priorityId);
    if (success) {
      console.log(chalk.green(`🎉 Successfully updated ${ticketId} priority to "${selectedPriority.name}"`));
      console.log(chalk.blue('\n🔍 Updated ticket info:'));
      await jiraClient.getTicket(ticketId);
      return true;
    }

    return false;
  } catch (error) {
    console.error(chalk.red('❌ Error updating priority:'), error instanceof Error ? error.message : error);
    return false;
  }
}

// Helper to render a shortened priority label
function shortPriority(name: string | undefined) {
  if (!name) return 'NA';
  const map: Record<string, string> = {
    'Highest': 'HS',
    'High': 'H',
    'Medium': 'M',
    'Low': 'L',
    'Lowest': 'LS'
  };
  const normalized = String(name).trim();
  if (map[normalized]) return map[normalized];
  // otherwise take up to 2 chars from words or the first 2 letters
  const parts = normalized.split(/\s+/).map(p => p[0]).filter(Boolean).join('');
  return (parts || normalized.substring(0,2)).toUpperCase();
}

// Colorize and shorten priority for table display
function colorShortPriority(name: string | undefined) {
  const short = shortPriority(name === 'None' ? undefined : name);
  switch (short) {
    case 'HS':
      return chalk.red(short);
    case 'H':
      return chalk.magenta(short);
    case 'M':
      return chalk.yellow(short);
    case 'L':
      return chalk.green(short);
    case 'LS':
      return chalk.dim.green(short);
    default:
      return chalk.white(short);
  }
}

// Shorten and color issue type
function colorShortType(typeName: string | undefined) {
  if (!typeName) return chalk.blue('NA');
  const t = String(typeName).trim().toLowerCase();
  if (t.includes('bug')) return chalk.red('BUG');
  if (t.includes('story')) return chalk.magenta('STY');
  if (t.includes('task')) return chalk.cyan('TSK');
  if (t.includes('epic')) return chalk.yellow('EPI');
  if (t.includes('sub')) return chalk.blue('SUB');
  // fallback: first 3 letters
  return chalk.white(t.substring(0,3).toUpperCase());
}

// Return uncolored short type code
function shortType(typeName: string | undefined) {
  if (!typeName) return 'NA';
  const t = String(typeName).trim().toLowerCase();
  if (t.includes('bug')) return 'BUG';
  if (t.includes('story')) return 'STY';
  if (t.includes('task')) return 'TSK';
  if (t.includes('epic')) return 'EPI';
  if (t.includes('sub')) return 'SUB';
  return t.substring(0,3).toUpperCase();
}

// Produce a padded colored priority cell (colors applied only to the short token)
function paddedColoredPriority(name: string | undefined, width: number) {
  const token = shortPriority(name === 'None' ? undefined : name);
  const pad = ' '.repeat(Math.max(0, width - token.length));
  return colorShortPriority(name) + pad;
}

// Produce a padded colored type cell
function paddedColoredType(name: string | undefined, width: number) {
  const token = shortType(name);
  const pad = ' '.repeat(Math.max(0, width - token.length));
  return colorShortType(name) + pad;
}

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
    const statusWidth = 14;
    const assigneeWidth = 16;
    const priorityWidth = 3; // 'P'
    const typeWidth = 3; // 'T'
        
        console.log(
          chalk.bold(
    'KEY'.padEnd(keyWidth) + ' ' +
  'STATUS'.padEnd(statusWidth) + ' ' +
  'ASSIGNEE'.padEnd(assigneeWidth) + ' ' +
  'P'.padEnd(priorityWidth) + ' ' +
  'T'.padEnd(typeWidth) + ' ' +
  'SUMMARY'
          )
        );
        console.log(chalk.gray('─'.repeat(100)));
        
        // Print tickets
        response.issues.forEach((ticket: any) => {
          const key = ticket.key.padEnd(keyWidth);
          const status = (ticket.fields.status?.name || 'Unknown').substring(0, statusWidth - 1).padEnd(statusWidth);
          const assignee = (ticket.fields.assignee?.displayName || 'Unassigned').substring(0, assigneeWidth - 1).padEnd(assigneeWidth);
          const priority = paddedColoredPriority(ticket.fields.priority?.name || 'None', priorityWidth);
          const type = paddedColoredType(ticket.fields.issuetype?.name || 'Unknown', typeWidth);
          const summary = (ticket.fields.summary || 'No summary').substring(0, 60);
          
          console.log(
            chalk.cyan(key) + ' ' +
            chalk.yellow(status) + ' ' +
            chalk.green(assignee) + ' ' +
            priority + ' ' +
            type + ' ' +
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
  const statusWidth = 14;
  const assigneeWidth = 16;
  const priorityWidth = 3; // P
  const typeWidth = 3; // T
        
        console.log(
          chalk.bold(
    'KEY'.padEnd(keyWidth) + ' ' +
  'STATUS'.padEnd(statusWidth) + ' ' +
  'ASSIGNEE'.padEnd(assigneeWidth) + ' ' +
  'P'.padEnd(priorityWidth) + ' ' +
  'T'.padEnd(typeWidth) + ' ' +
  'SUMMARY'
          )
        );
        console.log(chalk.gray('─'.repeat(100)));
        
        // Print tickets
        result.results.issues.forEach((ticket: any) => {
          const key = ticket.key.padEnd(keyWidth);
          const status = (ticket.fields.status?.name || 'Unknown').substring(0, statusWidth - 1).padEnd(statusWidth);
          const assignee = (ticket.fields.assignee?.displayName || 'Unassigned').substring(0, assigneeWidth - 1).padEnd(assigneeWidth);
          const summary = (ticket.fields.summary || 'No summary').substring(0, 60);
          const priority = paddedColoredPriority(ticket.fields.priority?.name || 'None', priorityWidth);
          const type = paddedColoredType(ticket.fields.issuetype?.name || 'Unknown', typeWidth);

          console.log(
            chalk.cyan(key) + ' ' +
            chalk.yellow(status) + ' ' +
            chalk.green(assignee) + ' ' +
            priority + ' ' +
            type + ' ' +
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

// Interactive filter selection command
program
  .command('pick-filter')
  .description('Interactively select and run a saved JIRA filter')
  .option('-l, --limit <limit>', 'Limit number of results', '20')
  .action(async (options) => {
    try {
      console.log(chalk.blue('🔍 Loading your saved filters...'));
      const filters = await jiraClient.getMyFilters();
      
      if (!filters || filters.length === 0) {
        console.log(chalk.yellow('📭 No saved filters found'));
        return;
      }
      
      // Create choices for inquirer
      const choices = filters.map((filter: any) => ({
        name: `${chalk.cyan(filter.name)} ${chalk.gray(`(${filter.id})`)} ${filter.description ? chalk.gray(`- ${filter.description}`) : ''}`,
        value: filter.id,
        short: filter.name
      }));
      
      // Add option to cancel
      choices.push({
        name: chalk.gray('✕ Cancel'),
        value: 'cancel',
        short: 'Cancel'
      });
      
      console.log(''); // Add some space
      const answers = await inquirer.prompt([
        {
          type: 'list',
          name: 'filterId',
          message: 'Select a filter to run:',
          choices: choices,
          pageSize: 10
        }
      ]);
      
      if (answers.filterId === 'cancel') {
        console.log(chalk.gray('Operation cancelled'));
        return;
      }
      
      // Find the selected filter for display
      const selectedFilter = filters.find((f: any) => f.id === answers.filterId);
      console.log(chalk.blue(`\n🔍 Executing filter: ${selectedFilter.name}...`));
      
      const maxResults = parseInt(options.limit) || 20;
      const result = await jiraClient.executeFilter(answers.filterId, maxResults);
      
      if (result.results.issues && result.results.issues.length > 0) {
        console.log(chalk.green(`✅ Filter "${result.filter.name}" returned ${result.results.issues.length} ticket(s):`));
        console.log(chalk.gray(`JQL: ${result.filter.jql}`));
        console.log('');
        
        // Print header
  const keyWidth = 12;
  const statusWidth = 14;
  const assigneeWidth = 16;
  const priorityWidth = 3; // P
  const typeWidth = 3; // T
        
        console.log(
          chalk.bold(
            'KEY'.padEnd(keyWidth) + ' ' +
            'STATUS'.padEnd(statusWidth) + ' ' +
            'ASSIGNEE'.padEnd(assigneeWidth) + ' ' +
            'P'.padEnd(priorityWidth) + ' ' +
            'T'.padEnd(typeWidth) + ' ' +
            'SUMMARY'
          )
        );
        console.log(chalk.gray('─'.repeat(100)));
        
        // Print tickets
        result.results.issues.forEach((ticket: any) => {
          const key = ticket.key.padEnd(keyWidth);
          const status = (ticket.fields.status?.name || 'Unknown').substring(0, statusWidth - 1).padEnd(statusWidth);
          const assignee = (ticket.fields.assignee?.displayName || 'Unassigned').substring(0, assigneeWidth - 1).padEnd(assigneeWidth);
          const priority = paddedColoredPriority(ticket.fields.priority?.name || 'None', priorityWidth);
          const type = paddedColoredType(ticket.fields.issuetype?.name || 'Unknown', typeWidth);
          const summary = (ticket.fields.summary || 'No summary').substring(0, 60);
          
          console.log(
            chalk.cyan(key) + ' ' +
            chalk.yellow(status) + ' ' +
            chalk.green(assignee) + ' ' +
            priority + ' ' +
            type + ' ' +
            summary
          );
        });
        
        if (result.results.total > result.results.issues.length) {
          console.log('');
          console.log(chalk.gray(`Showing ${result.results.issues.length} of ${result.results.total} total results`));
        }
        
        // Ask if they want to select a ticket to view details
        if (result.results.issues.length > 0) {
          console.log('');
          const ticketChoices = result.results.issues.map((ticket: any) => ({
            name: `${chalk.cyan(ticket.key)} - ${ticket.fields.summary}`,
            value: ticket.key,
            short: ticket.key
          }));
          
          ticketChoices.push({
            name: chalk.gray('✕ Done'),
            value: 'done',
            short: 'Done'
          });

          // Keep showing the ticket list until user chooses Done
          let keepSelecting = true;
          while (keepSelecting) {
            const ticketAnswer = await inquirer.prompt([
              {
                type: 'list',
                name: 'selectedTicket',
                message: 'Select a ticket to view details (or Done to finish):',
                choices: ticketChoices,
                pageSize: 10
              }
            ]);

            if (ticketAnswer.selectedTicket === 'done') {
              keepSelecting = false;
              break;
            }

            console.log(chalk.blue(`\n🔍 Fetching ticket ${ticketAnswer.selectedTicket}...`));
            const ticket = await jiraClient.getTicket(ticketAnswer.selectedTicket);

            // The ticket details are already printed by getTicket method
            // Present an interactive menu for more details
            // Build detail choices dynamically; add 'Assign to me' for Stories
            const detailChoices: any[] = [
                { name: 'Summary', value: 'summary' },
                { name: 'Description', value: 'description' },
                { name: 'Comments', value: 'comments' },
                { name: 'Changelog / History', value: 'changelog' },
                { name: 'Attachments', value: 'attachments' },
                { name: 'Change Priority', value: 'change_priority' },
                { name: 'Change Status', value: 'change_status' }
              ];

            const isUnassigned = !ticket.fields?.assignee;
            if (isUnassigned) {
              detailChoices.push({ name: 'Assign to me (if unassigned)', value: 'assign_me' });
            }

            detailChoices.push({ name: 'Back to ticket list', value: 'back' });

            let backToList = false;
            while (!backToList) {
              const choiceAns = await inquirer.prompt([
                {
                  type: 'list',
                  name: 'detail',
                  message: `What would you like to view for ${ticket.key}?`,
                  choices: detailChoices,
                  pageSize: 10
                }
              ]);

              switch (choiceAns.detail) {
                case 'summary':
                  console.log(chalk.bold('\nSummary:'));
                  console.log(ticket.fields.summary || 'No summary');
                  break;

                case 'description':
                  console.log(chalk.bold('\nDescription:'));
                  console.log(ticket.fields.description || 'No description');
                  break;

                case 'comments': {
                  console.log(chalk.bold('\nComments:'));
                  const comments = await jiraClient.getComments(ticket.key);
                  if (!comments || comments.length === 0) {
                    console.log(chalk.gray('No comments'));
                  } else {
                    comments.forEach((c: any, idx: number) => {
                      console.log(chalk.yellow(`\n[${idx + 1}] ${c.author.displayName} (${c.created}):`));
                      console.log(c.body || '(empty)');
                    });
                  }
                  break;
                }

                case 'changelog': {
                  console.log(chalk.bold('\nChangelog / History:'));
                  const changelog = await jiraClient.getChangelog(ticket.key);
                  const histories = changelog.histories || [];
                  if (histories.length === 0) {
                    console.log(chalk.gray('No changelog entries'));
                  } else {
                    histories.slice(-20).reverse().forEach((h: any) => {
                      console.log(chalk.gray(`\nBy: ${h.author.displayName} at ${h.created}`));
                      h.items.forEach((it: any) => {
                        console.log(chalk.magenta(` - ${it.field}: ${it.fromString || ''} → ${it.toString || ''}`));
                      });
                    });
                  }
                  break;
                }

                case 'attachments': {
                  console.log(chalk.bold('\nAttachments:'));
                  const attachments = await jiraClient.getAttachments(ticket.key);
                  if (!attachments || attachments.length === 0) {
                    console.log(chalk.gray('No attachments'));
                  } else {
                    attachments.forEach((a: any) => {
                      console.log(chalk.cyan(`\n- ${a.filename} (${a.size} bytes) by ${a.author?.displayName || 'unknown'}`));
                      console.log(chalk.gray(`  URL: ${a.content}`));
                    });
                  }
                  break;
                }

                case 'change_priority': {
                  // call reusable interactive flow
                  await interactiveChangePriority(ticket.key);
                  break;
                }

                case 'assign_me': {
                  await jiraClient.assignIssueToMe(ticket.key);
                  break;
                }

                case 'change_status': {
                  await interactiveChangeStatus(ticket.key);
                  break;
                }

                case 'back':
                default:
                  backToList = true;
                  break;
              }

              // after viewing, pause so user can read (unless going back)
              if (!backToList) {
                await inquirer.prompt([{ type: 'input', name: 'continue', message: 'Press Enter to continue...' }]);
              }
            }
            // after backToList becomes true, loop will return to ticket list
          }
        }
      } else {
        console.log(chalk.yellow(`📭 Filter "${result.filter.name}" returned no results`));
      }
    } catch (error) {
      console.error(chalk.red('❌ Error with interactive filter selection:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Reusable interactive status change flow
async function interactiveChangeStatus(ticketId: string, options?: { dryRun?: boolean; force?: boolean }) {
  try {
    console.log(chalk.blue(`🔍 Loading ticket ${ticketId} and available transitions...`));
    const ticket = await jiraClient.getTicket(ticketId);
    if (!ticket) return false;

    const transitions = await jiraClient.getTransitions(ticketId);
    if (!transitions || transitions.length === 0) {
      console.log(chalk.yellow('No available transitions for this ticket.'));
      return false;
    }

    if (options?.dryRun) {
      console.log(chalk.green('Available transitions:'));
      transitions.forEach((t: any) => console.log(`- ${t.id}: ${t.name} -> ${t.to?.name || ''}`));
      return true;
    }

    // Build map by target status name
    const mapByToName = transitions.reduce((acc: any, t: any) => {
      const toName = t.to?.name || t.name || `Transition ${t.id}`;
      acc[toName.toLowerCase()] = acc[toName.toLowerCase()] || [];
      acc[toName.toLowerCase()].push(t);
      return acc;
    }, {} as Record<string, any[]>);

    // Ask user to pick a transition
    const choices = transitions.map((t: any) => ({ name: `${t.id}: ${t.name} → ${t.to?.name || ''}`, value: t.id }));
    const ans = await inquirer.prompt([{ type: 'list', name: 'tid', message: `Select transition for ${ticketId}:`, choices, pageSize: 12 }]);
    const chosenTransition = transitions.find((t: any) => t.id === ans.tid);
    if (!chosenTransition) {
      console.log(chalk.red('No transition selected'));
      return false;
    }

    if (!options?.force) {
      const confirm = await inquirer.prompt([{ type: 'confirm', name: 'ok', message: `Apply transition '${chosenTransition.name}' -> '${chosenTransition.to?.name}' on ${ticketId}?`, default: false }]);
      if (!confirm.ok) {
        console.log(chalk.gray('Cancelled'));
        return false;
      }
    }

    const result = await jiraClient.transitionIssue(ticketId, chosenTransition.id);
    if (result && result.success) {
      console.log(chalk.green(`✅ Transition applied: ${chosenTransition.name} -> ${chosenTransition.to?.name}`));
      await jiraClient.getTicket(ticketId);
      return true;
    }

    console.log(chalk.red('❌ Failed to apply transition'));
    console.log(result);
    return false;
  } catch (error) {
    console.error(chalk.red('❌ Error during interactive status change:'), error instanceof Error ? error.message : error);
    return false;
  }
}

// Update ticket priority command
program
  .command('set-priority <ticketId>')
  .description('Update the priority of a JIRA ticket')
  .action(async (ticketId: string) => {
    const ok = await interactiveChangePriority(ticketId);
    if (!ok) {
      // interactiveChangePriority already printed errors
    }
  });

// New pick-priority command
program
  .command('pick-priority <ticketId>')
  .description('Interactively pick and set a priority for a ticket')
  .action(async (ticketId: string) => {
    const ok = await interactiveChangePriority(ticketId);
    if (!ok) {
      // handled inside
    }
  });

// set-status command (shorthand + interactive)
program
  .command('set-status <ticketId> [statusName]')
  .description('Change the status of a ticket (interactive if no status provided)')
  .option('-d, --dry-run', 'Show available transitions without performing any change')
  .option('-f, --force', 'Skip confirmation prompts')
  .action(async (ticketId: string, statusName: string | undefined, options) => {
    // Reuse interactiveChangeStatus helper which prefers per-issue transitions and handles confirmations
    try {
      if (options.dryRun) {
        await interactiveChangeStatus(ticketId, { dryRun: true });
        return;
      }

      if (statusName) {
        // If user provided a statusName, we try to map and apply it non-interactively where possible
        const transitions = await jiraClient.getTransitions(ticketId);
        const mapByToName = transitions.reduce((acc: any, t: any) => {
          const toName = t.to?.name || t.name || `Transition ${t.id}`;
          acc[toName.toLowerCase()] = acc[toName.toLowerCase()] || [];
          acc[toName.toLowerCase()].push(t);
          return acc;
        }, {} as Record<string, any[]>);

        const matches = mapByToName[statusName.toLowerCase()];
        if (!matches || matches.length === 0) {
          console.log(chalk.red(`No transition leads to status "${statusName}"`));
          console.log(chalk.gray('Available transitions:'));
          transitions.forEach((t: any) => console.log(`- ${t.id}: ${t.name} -> ${t.to?.name || ''}`));
          return;
        }

        let chosenTransition = matches.length === 1 ? matches[0] : null;
        if (!chosenTransition) {
          const choice = await inquirer.prompt([{ type: 'list', name: 'tid', message: 'Multiple transitions match, choose one:', choices: matches.map((m: any) => ({ name: `${m.id}: ${m.name}`, value: m.id })) }]);
          chosenTransition = matches.find((m: any) => m.id === choice.tid);
        }

        if (!options.force) {
          const confirm = await inquirer.prompt([{ type: 'confirm', name: 'ok', message: `Apply transition '${chosenTransition.name}' -> '${chosenTransition.to?.name}' on ${ticketId}?`, default: false }]);
          if (!confirm.ok) {
            console.log(chalk.gray('Cancelled'));
            return;
          }
        }

        const result = await jiraClient.transitionIssue(ticketId, chosenTransition.id);
        if (result && result.success) {
          console.log(chalk.green(`✅ Transition applied: ${chosenTransition.name} -> ${chosenTransition.to?.name}`));
          await jiraClient.getTicket(ticketId);
        } else {
          console.log(chalk.red('❌ Failed to apply transition'));
          console.log(result);
        }

      } else {
        // No statusName provided — interactive flow
        await interactiveChangeStatus(ticketId, { force: options.force });
      }
    } catch (error) {
      console.error(chalk.red('❌ Error changing status:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Assign to me command
program
  .command('assign-me [ticketId]')
  .description('Assign the ticket to the current user (if unassigned). If no ticketId provided, will infer from current git branch.')
  .action(async (ticketId: string | undefined) => {
    try {
      let id = ticketId;
      if (!id) {
        const inferred = await getTicketFromCurrentBranch();
        if (!inferred) {
          console.log(chalk.yellow('⚠️ No ticket ID provided and none found in current branch.'));
          process.exit(1);
        }
        id = inferred;
        console.log(chalk.gray(`Inferred ticket ${id} from branch`));
      }

      const ticket = await jiraClient.getTicket(id);
      if (!ticket) {
        console.log(chalk.red('❌ Ticket not found'));
        process.exit(1);
      }

      const success = await jiraClient.assignIssueToMe(id!);
      if (success) {
        console.log(chalk.green(`✅ ${id} is now assigned to you`));
      }
    } catch (error) {
      console.error(chalk.red('❌ Error assigning to me:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Helper: detect JIRA ticket key from current git branch name
async function getTicketFromCurrentBranch(): Promise<string | null> {
  try {
    const { stdout } = await execP('git rev-parse --abbrev-ref HEAD');
    const branch = String(stdout || '').trim();
    if (!branch) return null;

      // Build a regex from env JIRA_PROJECT_KEYS if provided (comma-separated keys like BASAL,AGPT,SGNL)
      const envKeys = process.env.JIRA_PROJECT_KEYS;
      let regex: RegExp;
      if (envKeys) {
        const keys = envKeys.split(',').map(k => k.trim()).filter(Boolean).map(k => k.replace(/[^A-Za-z0-9]/g, ''));
        if (keys.length > 0) {
          const group = keys.map(k => k.toUpperCase()).join('|');
          regex = new RegExp(`\\b(?:${group})-\\d+\\b`, 'i');
        } else {
          regex = /([A-Z][A-Z0-9]+-\d+)/i;
        }
      } else {
        regex = /([A-Z][A-Z0-9]+-\d+)/i; // generic fallback
      }

      const m = branch.match(regex);
      if (m && m[0]) return String(m[0]);
    return null;
  } catch (err) {
    return null;
  }
}

// New command: operate on ticket inferred from current git branch
program
  .command('branch-ticket')
  .description('Detect ticket from current git branch and open interactive ticket options')
  .action(async () => {
    try {
      console.log(chalk.blue('🔎 Detecting ticket from current git branch...'));
      const ticketId = await getTicketFromCurrentBranch();
      if (!ticketId) {
        console.log(chalk.yellow('⚠️ No ticket key found in current branch name'));
        console.log(chalk.gray('Branch naming examples: BASAL-1023/desc or BASAL-1023-info'));
        process.exit(1);
      }

      console.log(chalk.green(`✅ Found ticket ${ticketId} based on branch`));

      // Fetch ticket to ensure it exists
      console.log(chalk.blue(`
🔍 Fetching ticket ${ticketId}...`));
      const ticket = await jiraClient.getTicket(ticketId);
      if (!ticket) {
        console.log(chalk.red('❌ Ticket not found in JIRA'));
        process.exit(1);
      }

      // Reuse the interactive ticket detail flow from pick-filter: show details and present actions
      const detailChoices: any[] = [
        { name: 'Summary', value: 'summary' },
        { name: 'Description', value: 'description' },
        { name: 'Comments', value: 'comments' },
        { name: 'Changelog / History', value: 'changelog' },
        { name: 'Attachments', value: 'attachments' },
        { name: 'Change Priority', value: 'change_priority' },
        { name: 'Change Status', value: 'change_status' }
      ];

      const isUnassigned = !ticket.fields?.assignee;
      if (isUnassigned) {
        detailChoices.push({ name: 'Assign to me (if unassigned)', value: 'assign_me' });
      }

      detailChoices.push({ name: 'Exit', value: 'exit' });

      let exitLoop = false;
      while (!exitLoop) {
        const choiceAns = await inquirer.prompt([
          { type: 'list', name: 'detail', message: `What would you like to do for ${ticket.key}?`, choices: detailChoices, pageSize: 12 }
        ]);

        switch (choiceAns.detail) {
          case 'summary':
            console.log(chalk.bold('\nSummary:'));
            console.log(ticket.fields.summary || 'No summary');
            break;

          case 'description':
            console.log(chalk.bold('\nDescription:'));
            console.log(ticket.fields.description || 'No description');
            break;

          case 'comments': {
            console.log(chalk.bold('\nComments:'));
            const comments = await jiraClient.getComments(ticket.key);
            if (!comments || comments.length === 0) {
              console.log(chalk.gray('No comments'));
            } else {
              comments.forEach((c: any, idx: number) => {
                console.log(chalk.yellow(`\n[${idx + 1}] ${c.author.displayName} (${c.created}):`));
                console.log(c.body || '(empty)');
              });
            }
            break;
          }

          case 'changelog': {
            console.log(chalk.bold('\nChangelog / History:'));
            const changelog = await jiraClient.getChangelog(ticket.key);
            const histories = changelog.histories || [];
            if (histories.length === 0) {
              console.log(chalk.gray('No changelog entries'));
            } else {
              histories.slice(-20).reverse().forEach((h: any) => {
                console.log(chalk.gray(`\nBy: ${h.author.displayName} at ${h.created}`));
                h.items.forEach((it: any) => {
                  console.log(chalk.magenta(` - ${it.field}: ${it.fromString || ''} → ${it.toString || ''}`));
                });
              });
            }
            break;
          }

          case 'attachments': {
            console.log(chalk.bold('\nAttachments:'));
            const attachments = await jiraClient.getAttachments(ticket.key);
            if (!attachments || attachments.length === 0) {
              console.log(chalk.gray('No attachments'));
            } else {
              attachments.forEach((a: any) => {
                console.log(chalk.cyan(`\n- ${a.filename} (${a.size} bytes) by ${a.author?.displayName || 'unknown'}`));
                console.log(chalk.gray(`  URL: ${a.content}`));
              });
            }
            break;
          }

          case 'change_priority': {
            await interactiveChangePriority(ticket.key);
            // refresh ticket
            console.log(chalk.blue('\n🔍 Refreshing ticket...'));
            await jiraClient.getTicket(ticket.key);
            break;
          }

          case 'change_status': {
            await interactiveChangeStatus(ticket.key);
            // refresh ticket
            console.log(chalk.blue('\n🔍 Refreshing ticket...'));
            await jiraClient.getTicket(ticket.key);
            break;
          }

          case 'assign_me': {
            await jiraClient.assignIssueToMe(ticket.key);
            break;
          }

          case 'exit':
          default:
            exitLoop = true;
            break;
        }

        if (!exitLoop) {
          await inquirer.prompt([{ type: 'input', name: 'continue', message: 'Press Enter to continue...' }]);
        }
      }

      process.exit(0);
    } catch (error) {
      console.error(chalk.red('❌ Error handling branch-ticket:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

program.parse();