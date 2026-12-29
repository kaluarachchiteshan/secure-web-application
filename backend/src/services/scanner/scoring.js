export const SEVERITY_WEIGHTS = Object.freeze({ Critical: 25, High: 15, Medium: 8, Low: 3 });

export const gradeFor = (score) => {
  if (score >= 95) return 'A+';
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
};

export const riskLevelFor = (score, vulnerabilities = []) => {
  let level = 'Low';
  if (score < 40) level = 'Critical';
  else if (score < 65) level = 'High';
  else if (score < 85) level = 'Medium';

  // A single critical finding always means at least "High" risk.
  if (level !== 'Critical' && vulnerabilities.some((v) => v.severity === 'Critical')) level = 'High';
  return level;
};

export const computeScore = (vulnerabilities) => {
  const penalty = vulnerabilities.reduce((sum, v) => sum + (SEVERITY_WEIGHTS[v.severity] || 0), 0);
  const securityScore = Math.max(0, Math.min(100, 100 - penalty));
  return {
    securityScore,
    grade: gradeFor(securityScore),
    riskLevel: riskLevelFor(securityScore, vulnerabilities),
  };
};

export const countBySeverity = (vulnerabilities = []) =>
  vulnerabilities.reduce(
    (acc, v) => {
      acc[v.severity] = (acc[v.severity] || 0) + 1;
      return acc;
    },
    { Critical: 0, High: 0, Medium: 0, Low: 0 }
  );
