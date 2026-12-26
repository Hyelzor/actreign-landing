import test from 'node:test';
import assert from 'node:assert/strict';
import { example, scan } from '../src/scan.js';

test('flags six wording families and preserves excerpts, including decimals', () => {
  const findings = scan(`${example} Users cannot export data. Files are deleted immediately. We disclaim all warranties.`);
  assert.equal(findings.length, 6);
  assert.match(findings[0].excerpt, /\$0\.05 per GB/);
  assert.ok(findings.every(item => item.prompt && item.excerpt));
});

test('handles repeats, ordinary language, and explicit fee waivers', () => {
  assert.equal(scan('AS IS. This product is sold as-is.').length, 1);
  assert.deepEqual(scan('Customers can export data without any switching fees.'), []);
  assert.deepEqual(scan('No egress fees. Exporting is supported.'), []);
  assert.deepEqual(scan(''), []);
});

test('bounds long excerpts around the match', () => {
  const [finding] = scan('data '.repeat(5000) + 'export fees ' + 'data '.repeat(5000));
  assert.ok(finding.excerpt.length < 240);
  assert.match(finding.excerpt, /export fees/);
});
