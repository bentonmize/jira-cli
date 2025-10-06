import { describe, it, expect, vi } from 'vitest';
import { assignMeHandler, branchTicketHandler } from '../src/handlers';

describe('handlers', () => {
  it('assignMeHandler assigns when ticket is provided and exists', async () => {
    const mockJira: any = {
      getTicket: vi.fn().mockResolvedValue({ key: 'BASAL-1', fields: {} }),
      assignIssueToMe: vi.fn().mockResolvedValue(true)
    };

    const res = await assignMeHandler({ ticketId: 'BASAL-1', jiraClient: mockJira });
    expect(res.success).toBe(true);
    expect(res.message).toBe('assigned');
    expect(mockJira.getTicket).toHaveBeenCalledWith('BASAL-1');
    expect(mockJira.assignIssueToMe).toHaveBeenCalledWith('BASAL-1');
  });

  it('assignMeHandler infers branch when no ticketId and detector provides one', async () => {
    const mockJira: any = {
      getTicket: vi.fn().mockResolvedValue({ key: 'SGNL-2', fields: {} }),
      assignIssueToMe: vi.fn().mockResolvedValue(true)
    };

    const detector = vi.fn().mockResolvedValue('SGNL-2');
    const res = await assignMeHandler({ jiraClient: mockJira, getTicketFromCurrentBranch: detector });
    expect(res.success).toBe(true);
    expect(res.message).toBe('assigned');
    expect(detector).toHaveBeenCalled();
  });

  it('assignMeHandler returns not-found when ticket missing', async () => {
    const mockJira: any = {
      getTicket: vi.fn().mockResolvedValue(null),
      assignIssueToMe: vi.fn()
    };

    const res = await assignMeHandler({ ticketId: 'BASAL-9', jiraClient: mockJira });
    expect(res.success).toBe(false);
    expect(res.message).toBe('not-found');
  });

  it('branchTicketHandler returns assign action when chosen', async () => {
    const mockJira: any = {
      getTicket: vi.fn().mockResolvedValue({ key: 'BASAL-3', fields: { assignee: null } }),
      assignIssueToMe: vi.fn().mockResolvedValue(true)
    };

    const mockInquirer: any = {
      prompt: vi.fn().mockResolvedValue({ detail: 'assign_me' })
    };

    const detector = vi.fn().mockResolvedValue('BASAL-3');
    const res = await branchTicketHandler({ jiraClient: mockJira, inquirer: mockInquirer, getTicketFromCurrentBranch: detector });
    expect(res.success).toBe(true);
    expect(res.action).toBe('assign_me');
    expect(mockJira.assignIssueToMe).toHaveBeenCalledWith('BASAL-3');
  });
});
