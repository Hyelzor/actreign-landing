export const example = `The service is provided “as is” and as available. Our total liability shall not exceed the fees paid in the previous month.

Customers may request an export within 30 days of termination. A data egress fee of $0.05 per GB applies to all transfers.`;

// A local, illustrative check, not a legal assessment. Show one excerpt per family.
const rules = [
  {
    title: 'Switching and egress fees',
    pattern: /\b(?:egress|switching|migration|data transfer|export) (?:fees?|charges?|costs?)\b/i,
    except: /\b(?:no|without|waive[sd]?|zero) (?:an? |any )?(?:data )?(?:egress|switching|migration|data transfer|export) (?:fees?|charges?|costs?)\b/i,
    prompt: 'Check what a customer would pay to move their data. Separate switching charges from optional services.',
  },
  {
    title: 'Restrictions on export',
    pattern: /\b(?:cannot|may not|not permitted to|unable to|must not) (?:download|export|transfer)\b|\bexports? (?:is |are )?(?:unavailable|prohibited|not supported|restricted)\b/i,
    prompt: 'Can customers retrieve their data when leaving? Specify the export method, format, and timing.',
  },
  {
    title: 'Deletion timing',
    pattern: /\b(?:immediately|automatically) (?:delete[ds]?|erase[ds]?|purge[ds]?)\b|\b(?:deleted|erased|purged) (?:immediately|upon termination)\b/i,
    prompt: 'Check that customers have time to retrieve a copy before their data is removed.',
  },
  {
    title: '“As is” disclaimer',
    pattern: /\bas[ -]is\b|\bas available\b/i,
    prompt: 'Specify what the service promises, where the disclaimer applies, and which obligations remain.',
  },
  {
    title: 'Liability cap',
    pattern: /\bliability\b.{0,90}\b(?:capped|limited|not exceed|lesser of|greater of)\b|\b(?:cap on|limit of) liability\b/i,
    prompt: 'Check which claims the cap covers and whether any exceptions need to be spelled out.',
  },
  {
    title: 'Warranty exclusion',
    pattern: /\b(?:disclaims?|without|no|excludes?) (?:all |any |express |implied ){0,3}warrant(?:y|ies)\b/i,
    prompt: 'Review which warranties are excluded and whether the contract still describes the service accurately.',
  },
];

export function scan(text) {
  const clauses = text.split(/(?:[.!?;](?=\s|$)|\n)+/).map(s => s.trim()).filter(Boolean);
  const findings = [];
  for (const { title, pattern, except, prompt } of rules) {
    for (const clause of clauses) {
      const index = clause.search(pattern);
      if (index === -1 || except?.test(clause)) continue;
      const start = Math.max(0, index - 85);
      const end = Math.min(clause.length, index + 145);
      const excerpt = (start ? '…' : '') + clause.slice(start, end) + (end < clause.length ? '…' : '');
      findings.push({ title, excerpt, prompt });
      break;
    }
  }
  return findings;
}
