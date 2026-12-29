import { describe, expect, it } from 'vitest';
import { passwordIssues, passwordStrength } from './password';
import { getRemediationSnippets } from './remediation';

describe('password policy', () => {
  it('matches the backend rules', () => {
    expect(passwordIssues('short')).toContain('At least 8 characters');
    expect(passwordIssues('onlyletters')).toEqual(['A number']);
    expect(passwordIssues('Password123')).toEqual([]);
  });

  it('scores strength', () => {
    expect(passwordStrength('').score).toBe(0);
    expect(passwordStrength('Abcdefgh1234!').score).toBe(5);
  });
});

describe('remediation snippets', () => {
  it('maps findings to server configuration', () => {
    const hsts = getRemediationSnippets('Missing HSTS (Strict-Transport-Security) Header', 'example.com');
    expect(hsts.nginx).toContain('Strict-Transport-Security');
    expect(getRemediationSnippets('Missing SPF (Sender Policy Framework) Record').title).toMatch(/SPF/i);
  });
});
