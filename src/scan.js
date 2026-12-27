export const example = `The service is provided “as is” and as available. Our total liability shall not exceed the fees paid in the previous month.

Customers may request an export within 30 days of termination. A data egress fee of $0.05 per GB applies to all transfers.`;

export const sources = {
  dataAct: { label: 'Data Act', name: 'EU Data Act (Regulation 2023/2854)', url: 'https://eur-lex.europa.eu/eli/reg/2023/2854/oj' },
  pld: { label: 'PLD', name: 'Product Liability Directive (Directive 2024/2853)', url: 'https://eur-lex.europa.eu/eli/dir/2024/2853/oj' },
};

// A local, illustrative check, not a legal assessment. Show one excerpt per family.
export const rules = [
  {
    id: 'fees',
    title: 'Switching and egress fees',
    check: 'No switching or egress fees',
    framework: 'dataAct',
    severity: 'high',
    pattern: /\b(?:egress|switching|migration|data transfer|export) (?:fees?|charges?|costs?)\b/i,
    except: /\b(?:no|without|waive[sd]?|zero) (?:an? |any )?(?:data )?(?:egress|switching|migration|data transfer|export) (?:fees?|charges?|costs?)\b/i,
    prompt: 'Check what a customer would pay to move their data. Separate switching charges from optional services.',
    why: 'The Data Act phases out switching and data egress charges for data processing services.',
    rewrite: 'The Provider shall not charge switching or data egress fees for transferring Customer Data to another provider or to the Customer’s own infrastructure.',
  },
  {
    id: 'export',
    title: 'Restrictions on export',
    check: 'Export without an approval gate',
    framework: 'dataAct',
    severity: 'high',
    pattern: /\b(?:cannot|may not|not permitted to|unable to|must not) (?:be )?(?:download|export|transfer)(?:ed)?\b|\bexports? (?:is |are )?(?:unavailable|prohibited|not supported|restricted)\b/i,
    prompt: 'Can customers retrieve their data when leaving? Specify the export method, format, and timing.',
    why: 'Switching terms should let customers port their exportable data, without obstacles from the provider.',
    rewrite: 'Customer Data shall be exportable at any time, without prior approval, in a structured, commonly used and machine-readable format.',
  },
  {
    id: 'deletion',
    title: 'Deletion timing',
    check: 'Retrieval window before deletion',
    framework: 'dataAct',
    severity: 'medium',
    pattern: /\b(?:immediately|automatically) (?:delete[ds]?|erase[ds]?|purge[ds]?)\b|\b(?:deleted|erased|purged) (?:immediately|upon termination)\b/i,
    prompt: 'Check that customers have time to retrieve a copy before their data is removed.',
    why: 'Switching terms should give customers a period to retrieve their data before it is erased.',
    rewrite: 'Following termination, the Provider shall keep Customer Data available for retrieval for at least 30 days, and erase it only after that period ends.',
  },
  {
    id: 'as-is',
    title: '“As is” disclaimer',
    check: 'No blanket “as is” disclaimer',
    framework: 'pld',
    severity: 'medium',
    pattern: /\bas[ -]is\b|\bas available\b/i,
    prompt: 'Specify what the service promises, where the disclaimer applies, and which obligations remain.',
    why: 'Software counts as a product under the new PLD, and liability to injured persons can’t be excluded by contract.',
    rewrite: 'Except as expressly set out in this Agreement and to the extent permitted by law, the Services are provided without additional warranties. Nothing in this Agreement limits liability that cannot be limited under applicable law.',
  },
  {
    id: 'liability',
    title: 'Liability cap',
    check: 'Liability cap has legal carve-outs',
    framework: 'pld',
    severity: 'high',
    pattern: /\bliability\b.{0,90}\b(?:capped|limited|not exceed|lesser of|greater of)\b|\b(?:cap on|limit of) liability\b|\bin no event\b.{0,60}\bliable\b/i,
    prompt: 'Check which claims the cap covers and whether any exceptions need to be spelled out.',
    why: 'A blanket cap or exclusion may conflict with liability for defective products, including software.',
    rewrite: 'The limitations in this section do not apply to liability for death or personal injury, liability for defective products under applicable law, or any other liability that cannot be limited by law.',
  },
  {
    id: 'warranty',
    title: 'Warranty exclusion',
    check: 'Warranties described, not wholly excluded',
    framework: 'pld',
    severity: 'medium',
    pattern: /\b(?:disclaims?|without|no|excludes?) (?:all |any |express |implied |other ){0,3}warrant(?:y|ies)\b/i,
    prompt: 'Review which warranties are excluded and whether the contract still describes the service accurately.',
    why: 'Broad exclusions can leave the contract silent on safety and quality obligations that still apply.',
    rewrite: 'The Provider warrants that the Services will perform materially in accordance with the Documentation and will receive security updates for the subscription term.',
  },
];

export function scan(text, frameworks = Object.keys(sources)) {
  const clauses = text.split(/(?:[.!?;](?=\s|$)|\n)+/).map(s => s.trim()).filter(Boolean);
  const findings = [];
  for (const rule of rules) {
    if (!frameworks.includes(rule.framework)) continue;
    const { id, title, pattern, except, prompt, framework, severity, why, rewrite } = rule;
    for (const clause of clauses) {
      const index = clause.search(pattern);
      if (index === -1 || except?.test(clause)) continue;
      const start = Math.max(0, index - 85);
      const end = Math.min(clause.length, index + 145);
      const excerpt = (start ? '…' : '') + clause.slice(start, end) + (end < clause.length ? '…' : '');
      findings.push({ id, title, excerpt, prompt, framework, severity, why, rewrite });
      break;
    }
  }
  return findings;
}
