import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireCitizen } from '../middleware/auth.js';

const router = Router();

const CATEGORY_LIST = [
  'Roads / Pothole',
  'Sanitation / Garbage',
  'Water Supply / Leakage',
  'Electricity / Broken Streetlight',
  'Stormwater / Open Drain',
  'Other',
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

export default router;
