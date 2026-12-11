import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireCitizen, requireOfficial } from '../middleware/auth.js';
import { withEffectivePriority } from '../utils/priority.js';

const router = Router();

const CATEGORY_LIST = [
  'Roads / Pothole',
  'Sanitation / Garbage',
  'Water Supply / Leakage',
  'Electricity / Broken Streetlight',
  'Stormwater / Open Drain',
  'Other',
];

const DEPARTMENT_LIST = [
  'Public Works / Roads',
  'Sanitation',
  'Water Supply',
  'Electrical',
  'Stormwater & Drainage',
];

router.get('/citizen-summary', requireCitizen, async (req, res, next) => {
  try {
    // 1. Citizen's own reports with cluster + status history
    const { data: myReports, error: reportsError } = await supabaseAdmin
      .from('citizen_reports')
      .select(`
        id,
        cluster_id,
        description,
        photo_url,
        created_at,
        cluster:complaint_clusters(
          *,
          status_history:cluster_status_history(*)
        )
      `)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (reportsError) {
      return res.status(500).json({ error: reportsError.message });
    }

    // Deduplicate clusters for this citizen, preserving latest first
    const seenClusters = new Set();
    const citizenClusters = [];
    for (const r of myReports || []) {
      if (r.cluster && !seenClusters.has(r.cluster.id)) {
        seenClusters.add(r.cluster.id);
        const sortedHistory = [...(r.cluster.status_history || [])].sort(
          (a, b) => new Date(a.created_at) - new Date(b.created_at)
        );
        citizenClusters.push({
          ...r.cluster,
          photo_url: r.photo_url,
          status_history: sortedHistory,
        });
      }
    }

    // Prefer latest non-resolved cluster as primary active, fallback to latest overall
    const activeComplaint =
      citizenClusters.find((c) => c.status !== 'Resolved') || citizenClusters[0] || null;

    // 2. City-wide category & status counts
    const { data: allClusters, error: allError } = await supabaseAdmin
      .from('complaint_clusters')
      .select('id, category, status, urgency_tier');

    if (allError) {
      return res.status(500).json({ error: allError.message });
    }

    const totalComplaints = (allClusters || []).length;
    const categoryMap = Object.fromEntries(CATEGORY_LIST.map((cat) => [cat, 0]));
    const statusMap = {
      Submitted: 0,
      'Under Review': 0,
      'In Progress': 0,
      Resolved: 0,
    };

    for (const c of allClusters || []) {
      if (categoryMap[c.category] !== undefined) {
        categoryMap[c.category] += 1;
      } else {
        categoryMap.Other += 1;
      }
      if (statusMap[c.status] !== undefined) {
        statusMap[c.status] += 1;
      }
    }

    const categoryBreakdown = CATEGORY_LIST.map((cat) => {
      const count = categoryMap[cat];
      const percentage = totalComplaints > 0 ? Math.round((count / totalComplaints) * 100) : 0;
      return { category: cat, count, percentage };
    });

    // 3. Citizen's recent notifications joined with ticket_code
    const { data: notifications, error: notifError } = await supabaseAdmin
      .from('notifications')
      .select(`
        id,
        cluster_id,
        message,
        is_read,
        created_at,
        cluster:complaint_clusters(ticket_code, status)
      `)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(10);

    if (notifError) {
      return res.status(500).json({ error: notifError.message });
    }

    const unreadCount = (notifications || []).filter((n) => !n.is_read).length;

    return res.json({
      activeComplaint,
      citizenClusters,
      totalComplaints,
      categoryBreakdown,
      statusBreakdown: statusMap,
      recentUpdates: notifications || [],
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
});

function computePctDelta(current, previous) {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

router.get('/admin-summary', requireOfficial, async (req, res, next) => {
  try {
    const [clustersRes, reportsRes, historyRes] = await Promise.all([
      supabaseAdmin
        .from('complaint_clusters')
        .select('*')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('citizen_reports')
        .select('id, cluster_id, user_id, user_name, user_email, created_at')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('cluster_status_history')
        .select(`
          id,
          cluster_id,
          status,
          note,
          changed_by,
          created_at,
          cluster:complaint_clusters(ticket_code, category, area_name, department)
        `)
        .order('created_at', { ascending: false })
        .limit(12),
    ]);

    if (clustersRes.error) return res.status(500).json({ error: clustersRes.error.message });
    if (reportsRes.error) return res.status(500).json({ error: reportsRes.error.message });
    if (historyRes.error) return res.status(500).json({ error: historyRes.error.message });

    const clusters = (clustersRes.data || []).map(withEffectivePriority);
    const reports = reportsRes.data || [];
    const history = historyRes.data || [];

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const last30Start = now - 30 * dayMs;
    const prev30Start = now - 60 * dayMs;

    const totalComplaints = clusters.length;
    const resolvedComplaints = clusters.filter((c) => c.status === 'Resolved').length;
    const pendingComplaints = totalComplaints - resolvedComplaints;
    const highPriorityComplaints = clusters.filter(
      (c) => c.urgency_tier === 'High' && c.status !== 'Resolved'
    ).length;

    const last30 = clusters.filter((c) => new Date(c.created_at).getTime() >= last30Start);
    const prev30 = clusters.filter((c) => {
      const t = new Date(c.created_at).getTime();
      return t >= prev30Start && t < last30Start;
    });

    const totalDelta = computePctDelta(last30.length, prev30.length);
    const resolvedDelta = computePctDelta(
      last30.filter((c) => c.status === 'Resolved').length,
      prev30.filter((c) => c.status === 'Resolved').length
    );
    const pendingDelta = computePctDelta(
      last30.filter((c) => c.status !== 'Resolved').length,
      prev30.filter((c) => c.status !== 'Resolved').length
    );
    const highDelta = computePctDelta(
      last30.filter((c) => c.urgency_tier === 'High' && c.status !== 'Resolved').length,
      prev30.filter((c) => c.urgency_tier === 'High' && c.status !== 'Resolved').length
    );

    // 7-point daily sparklines for the last 7 days
    const sparklines = { total: [], resolved: [], pending: [], highPriority: [] };
    for (let d = 6; d >= 0; d -= 1) {
      const dayEnd = now - d * dayMs;
      const dayStart = dayEnd - dayMs;
      const dayClusters = clusters.filter((c) => {
        const t = new Date(c.created_at).getTime();
        return t >= dayStart && t < dayEnd;
      });
      sparklines.total.push(dayClusters.length);
      sparklines.resolved.push(dayClusters.filter((c) => c.status === 'Resolved').length);
      sparklines.pending.push(dayClusters.filter((c) => c.status !== 'Resolved').length);
      sparklines.highPriority.push(
        dayClusters.filter((c) => c.urgency_tier === 'High' && c.status !== 'Resolved').length
      );
    }

    // Status Overview
    const statusMap = { Submitted: 0, 'Under Review': 0, 'In Progress': 0, Resolved: 0 };
    for (const c of clusters) {
      if (statusMap[c.status] !== undefined) statusMap[c.status] += 1;
    }
    const resolvedPct =
      totalComplaints > 0 ? Number(((resolvedComplaints / totalComplaints) * 100).toFixed(1)) : 0;
    const pendingPct =
      totalComplaints > 0 ? Number(((pendingComplaints / totalComplaints) * 100).toFixed(1)) : 0;

    // Category Breakdown
    const categoryMap = Object.fromEntries(CATEGORY_LIST.map((cat) => [cat, 0]));
    for (const c of clusters) {
      if (categoryMap[c.category] !== undefined) categoryMap[c.category] += 1;
      else categoryMap.Other += 1;
    }
    const categoryBreakdown = CATEGORY_LIST.map((cat) => ({
      category: cat,
      count: categoryMap[cat],
      percentage: totalComplaints > 0 ? Math.round((categoryMap[cat] / totalComplaints) * 100) : 0,
    }));

    // Monthly Trend (last 7 months)
    const monthlyTrend = [];
    const baseDate = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
      const yr = d.getFullYear();
      const mo = d.getMonth();
      const label = d.toLocaleString('en-US', { month: 'short' });

      const received = clusters.filter((c) => {
        const cd = new Date(c.created_at);
        return cd.getFullYear() === yr && cd.getMonth() === mo;
      }).length;

      const resolved = clusters.filter((c) => {
        if (c.status !== 'Resolved') return false;
        const rd = new Date(c.resolved_at || c.updated_at || c.created_at);
        return rd.getFullYear() === yr && rd.getMonth() === mo;
      }).length;

      monthlyTrend.push({ label, received, resolved });
    }

    // Top Hotspots grouped by area_name (or rounded grid fallback)
    const hotspotMap = new Map();
    for (const c of clusters) {
      const areaKey =
        c.area_name && c.area_name.trim()
          ? c.area_name.trim()
          : `${Number(c.latitude).toFixed(2)}, ${Number(c.longitude).toFixed(2)}`;
      if (!hotspotMap.has(areaKey)) {
        hotspotMap.set(areaKey, {
          area_name: areaKey,
          count: 0,
          open_count: 0,
          priority_sum: 0,
          lat_sum: 0,
          lng_sum: 0,
        });
      }
      const entry = hotspotMap.get(areaKey);
      entry.count += 1;
      if (c.status !== 'Resolved') entry.open_count += 1;
      entry.priority_sum += Number(c.priority_score) || 0;
      entry.lat_sum += Number(c.latitude);
      entry.lng_sum += Number(c.longitude);
    }

    const topHotspots = Array.from(hotspotMap.values())
      .map((h) => ({
        area_name: h.area_name,
        count: h.count,
        open_count: h.open_count,
        avg_priority: Math.round(h.priority_sum / h.count),
        latitude: h.lat_sum / h.count,
        longitude: h.lng_sum / h.count,
      }))
      .sort((a, b) => b.count - a.count || b.avg_priority - a.avg_priority)
      .slice(0, 5);

    // Recent Activities
    const recentActivities = history.slice(0, 10).map((h) => {
      const ticket = h.cluster?.ticket_code || 'UNKNOWN';
      const dept = h.cluster?.department || 'Municipal';
      const cat = h.cluster?.category?.split('/')[0]?.trim() || 'Issue';
      let message = `Complaint #${ticket} (${cat}) updated to ${h.status}`;
      if (h.status === 'Submitted') {
        message = `New complaint reported - ${cat} (#${ticket})`;
      } else if (h.status === 'Resolved') {
        message = `Complaint #${ticket} resolved`;
      } else if (h.status === 'In Progress') {
        message = `Complaint #${ticket} assigned to ${dept}`;
      }
      return {
        id: h.id,
        cluster_id: h.cluster_id,
        status: h.status,
        message,
        changed_by: h.changed_by,
        created_at: h.created_at,
      };
    });

    // Departments Summary
    const departmentsSummary = DEPARTMENT_LIST.map((dept) => {
      const deptClusters = clusters.filter((c) => c.department === dept);
      const total = deptClusters.length;
      const resolved = deptClusters.filter((c) => c.status === 'Resolved').length;
      const pending = total - resolved;
      const avgPriorityScore =
        total > 0
          ? Math.round(
              deptClusters.reduce((acc, c) => acc + (Number(c.priority_score) || 0), 0) / total
            )
          : 0;
      return { department: dept, total, pending, resolved, avgPriorityScore };
    });

    // Citizens Summary
    const citizenMap = new Map();
    for (const r of reports) {
      if (!citizenMap.has(r.user_id)) {
        citizenMap.set(r.user_id, {
          user_id: r.user_id,
          user_name: r.user_name || 'Citizen',
          user_email: r.user_email || '',
          report_count: 0,
          last_report_at: r.created_at,
        });
      }
      const cEntry = citizenMap.get(r.user_id);
      cEntry.report_count += 1;
      if (new Date(r.created_at) > new Date(cEntry.last_report_at)) {
        cEntry.last_report_at = r.created_at;
      }
    }
    const citizensSummary = Array.from(citizenMap.values()).sort(
      (a, b) => b.report_count - a.report_count
    );

    return res.json({
      kpis: {
        total_complaints: totalComplaints,
        resolved_complaints: resolvedComplaints,
        pending_complaints: pendingComplaints,
        high_priority_complaints: highPriorityComplaints,
        deltas: {
          total: totalDelta,
          resolved: resolvedDelta,
          pending: pendingDelta,
          highPriority: highDelta,
        },
        sparklines,
      },
      statusOverview: {
        total: totalComplaints,
        resolvedCount: resolvedComplaints,
        pendingCount: pendingComplaints,
        resolvedPct,
        pendingPct,
        breakdown: statusMap,
      },
      categoryBreakdown,
      monthlyTrend,
      topHotspots,
      recentActivities,
      departmentsSummary,
      citizensSummary,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
