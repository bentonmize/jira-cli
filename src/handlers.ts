import type { JiraClient } from './jira-client.js';

export async function assignMeHandler(opts: {
  ticketId?: string | undefined;
  jiraClient: any; // accept a JiraClient-like object for easier testing
  getTicketFromCurrentBranch?: () => Promise<string | null>;
}): Promise<{ success: boolean; message?: string }> {
  const { ticketId, jiraClient, getTicketFromCurrentBranch } = opts;
  try {
    let id = ticketId;
    if (!id) {
      if (!getTicketFromCurrentBranch) return { success: false, message: 'no-detector' };
      const inferred = await getTicketFromCurrentBranch();
      if (!inferred) return { success: false, message: 'no-ticket' };
      id = inferred;
    }

    const ticket = await jiraClient.getTicket(id);
    if (!ticket) return { success: false, message: 'not-found' };

    const ok = await jiraClient.assignIssueToMe(id);
    return { success: Boolean(ok), message: ok ? 'assigned' : 'assign-failed' };
  } catch (err: any) {
    return { success: false, message: err?.message || String(err) };
  }
}

export async function branchTicketHandler(opts: {
  jiraClient: any;
  inquirer: any;
  getTicketFromCurrentBranch: () => Promise<string | null>;
}): Promise<{ success: boolean; action?: string; message?: string }> {
  const { jiraClient, inquirer, getTicketFromCurrentBranch } = opts;
  try {
    const ticketId = await getTicketFromCurrentBranch();
    if (!ticketId) return { success: false, message: 'no-ticket' };

    const ticket = await jiraClient.getTicket(ticketId);
    if (!ticket) return { success: false, message: 'not-found' };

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

    const choiceAns = await inquirer.prompt([
      { type: 'list', name: 'detail', message: `What would you like to do for ${ticket.key}?`, choices: detailChoices, pageSize: 12 }
    ]);

    const detail = choiceAns?.detail;
    if (detail === 'assign_me') {
      await jiraClient.assignIssueToMe(ticket.key);
      return { success: true, action: 'assign_me' };
    }

    return { success: true, action: detail };
  } catch (err: any) {
    return { success: false, message: err?.message || String(err) };
  }
}
