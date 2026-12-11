export function getSensitivityBonus(locationSensitivity = '') {
  const normalized = String(locationSensitivity).toLowerCase();
  if (
    normalized.includes('school') ||
    normalized.includes('hospital') ||
    normalized.includes('clinic') ||
    normalized.includes('college')
  ) {
    return 15;
  }
  if (
    normalized.includes('main road') ||
    normalized.includes('highway') ||
    normalized.includes('market') ||
    normalized.includes('commercial') ||
    normalized.includes('junction')
  ) {
    return 10;
  }
  if (normalized.includes('residential')) {
    return 5;
  }
  return 0;
}

export function calculatePriorityScore({
  severityScore,
  locationSensitivity,
  reportCount = 1,
  pendingDays = 0,
}) {
  const clampedSeverity = Math.max(1, Math.min(10, Number(severityScore) || 1));
  const sensitivityBonus = getSensitivityBonus(locationSensitivity);
  const priorityScore =
    clampedSeverity * 10 +
    sensitivityBonus +
    Math.max(1, Number(reportCount) || 1) * 5 +
    Math.max(0, Number(pendingDays) || 0) * 3;

  const urgencyTier =
    priorityScore >= 75 ? 'High' : priorityScore >= 40 ? 'Medium' : 'Low';

  const estimatedResolutionDays =
    urgencyTier === 'High' ? 2 : urgencyTier === 'Medium' ? 4 : 7;

  return {
    sensitivityBonus,
    priorityScore,
    urgencyTier,
    estimatedResolutionDays,
  };
}

export function generateTicketCode() {
  const year = new Date().getFullYear();
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `DV${year}${rand}`;
}
