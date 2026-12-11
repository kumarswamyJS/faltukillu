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

export function computePendingDays(createdAt) {
  if (!createdAt) return 0;
  const diffMs = Date.now() - new Date(createdAt).getTime();
  return Math.max(0, Math.floor(diffMs / 86400000));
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

export function withEffectivePriority(cluster) {
  if (!cluster || cluster.status === 'Resolved') return cluster;
  const pendingDays = computePendingDays(cluster.created_at);
  if (pendingDays <= 0) return cluster;
  const { priorityScore, urgencyTier } = calculatePriorityScore({
    severityScore: cluster.severity_score,
    locationSensitivity: cluster.location_sensitivity,
    reportCount: cluster.report_count,
    pendingDays,
  });
  return {
    ...cluster,
    priority_score: priorityScore,
    urgency_tier: urgencyTier,
    pending_days: pendingDays,
  };
}

export function calculateHaversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (Number(deg) * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function generateTicketCode() {
  const year = new Date().getFullYear();
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `DV${year}${rand}`;
}
