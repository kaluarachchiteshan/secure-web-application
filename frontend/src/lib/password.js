/** Mirrors the backend password policy and scores strength for the UI meter. */
export const passwordIssues = (password) => {
  const issues = [];
  if (password.length < 8) issues.push('At least 8 characters');
  if (!/[a-z]/i.test(password)) issues.push('A letter');
  if (!/\d/.test(password)) issues.push('A number');
  return issues;
};

export const passwordStrength = (password) => {
  if (!password) return { score: 0, label: '' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^a-z0-9]/i.test(password)) score += 1;
  const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong', 'Excellent'];
  return { score, label: labels[score] };
};
