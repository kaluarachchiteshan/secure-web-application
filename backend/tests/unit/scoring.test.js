import { describe, expect, it } from 'vitest';
import { computeScore, countBySeverity, gradeFor, riskLevelFor } from '../../src/services/scanner/scoring.js';

describe('scanner scoring', () => {
  it('gives a perfect score with no findings', () => {
    expect(computeScore([])).toEqual({ securityScore: 100, grade: 'A+', riskLevel: 'Low' });
  });

  it('deducts by severity weight and never goes below zero', () => {
    expect(computeScore([{ severity: 'High' }, { severity: 'Low' }]).securityScore).toBe(82);
    const many = Array.from({ length: 10 }, () => ({ severity: 'Critical' }));
    expect(computeScore(many).securityScore).toBe(0);
  });

  it('maps scores to grades', () => {
    expect(gradeFor(96)).toBe('A+');
    expect(gradeFor(90)).toBe('A');
    expect(gradeFor(81)).toBe('B');
    expect(gradeFor(70)).toBe('C');
    expect(gradeFor(60)).toBe('D');
    expect(gradeFor(10)).toBe('F');
  });

  it('raises risk to High whenever a critical finding exists', () => {
    expect(riskLevelFor(75, [{ severity: 'Critical' }])).toBe('High');
    expect(riskLevelFor(30, [{ severity: 'Critical' }])).toBe('Critical');
  });

  it('counts findings by severity', () => {
    expect(countBySeverity([{ severity: 'High' }, { severity: 'High' }, { severity: 'Low' }])).toEqual({
      Critical: 0,
      High: 2,
      Medium: 0,
      Low: 1,
    });
  });
});
