import { describe, it, expect } from 'vitest';
import { parseTicketFromBranchName } from '../src/git-utils';

describe('parseTicketFromBranchName', () => {
  it('parses BASAL-1023/desc', () => {
    expect(parseTicketFromBranchName('BASAL-1023/desc')).toBe('BASAL-1023');
  });

  it('parses AGPT-5_info', () => {
    expect(parseTicketFromBranchName('AGPT-5_info')).toBe('AGPT-5');
  });

  it('returns null for no ticket', () => {
    expect(parseTicketFromBranchName('feature/no-ticket')).toBeNull();
  });

  it('supports JIRA_PROJECT_KEYS filter', () => {
    expect(parseTicketFromBranchName('SGNL-321/feat', ['BASAL','SGNL'])).toBe('SGNL-321');
    expect(parseTicketFromBranchName('OTHER-12/thing', ['BASAL','SGNL'])).toBeNull();
  });

  it('is case-insensitive', () => {
    expect(parseTicketFromBranchName('basal-123/desc')).toBe('basal-123');
  });
});
