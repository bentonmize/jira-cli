export function parseTicketFromBranchName(branch: string, projectKeys?: string[]): string | null {
  if (!branch) return null;
  const cleaned = branch.trim();
  if (!cleaned) return null;

  if (projectKeys && projectKeys.length > 0) {
    const keys = projectKeys.map(k => String(k).trim()).filter(Boolean).map(k => k.replace(/[^A-Za-z0-9]/g, ''));
    if (keys.length > 0) {
      const group = keys.map(k => k.toUpperCase()).join('|');
      const regex = new RegExp(`\\b(?:${group})-\\d+\\b`, 'i');
      const m = cleaned.match(regex);
      return m ? String(m[0]) : null;
    }
  }

  const generic = cleaned.match(/([A-Z][A-Z0-9]+-\d+)/i);
  return generic ? String(generic[0]) : null;
}
