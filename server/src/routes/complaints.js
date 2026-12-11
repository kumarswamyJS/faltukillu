import { Router } from 'express';
import multer from 'multer';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAnyAuth, requireCitizen, requireOfficial } from '../middleware/auth.js';
import { analyzeComplaint, verifyDuplicateIssue } from '../services/gemini.js';
import {
  calculateHaversineMeters,
  calculatePriorityScore,
  computePendingDays,
  generateTicketCode,
  withEffectivePriority,
} from '../utils/priority.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

router.post('/', requireCitizen, upload.single('photo'), async (req, res, next) => {
  try {
    const { description, latitude, longitude, area_name, photo_url } = req.body || {};

    if (!description || !String(description).trim()) {
      return res.status(400).json({ error: 'Complaint description is required.' });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    }

    let imageBuffer = req.file?.buffer || null;
    let mimeType = req.file?.mimetype || 'image/jpeg';
    let finalPhotoUrl = photo_url || '';

    if (req.file) {
      const ext = mimeType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'jpg';
      const filePath = `${req.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

      const { error: uploadError } = await supabaseAdmin.storage
        .from('complaint-photos')
        .upload(filePath, req.file.buffer, {
          contentType: mimeType,
          upsert: false,
        });

      if (uploadError) {
        return res.status(500).json({ error: `Failed to upload photo to storage: ${uploadError.message}` });
      }

      const { data: publicUrlData } = supabaseAdmin.storage
        .from('complaint-photos')
        .getPublicUrl(filePath);
      finalPhotoUrl = publicUrlData.publicUrl;
    } else if (finalPhotoUrl) {
      const imgResponse = await fetch(finalPhotoUrl);
      if (!imgResponse.ok) {
        return res.status(400).json({ error: 'Unable to fetch the provided photo URL.' });
      }
      mimeType = imgResponse.headers.get('content-type') || 'image/jpeg';
      imageBuffer = Buffer.from(await imgResponse.arrayBuffer());
    } else {
      return res.status(400).json({ error: 'A complaint photo is required.' });
    }

    let analysis;
    try {
      analysis = await analyzeComplaint({
        description: String(description).trim(),
        imageBuffer,
        mimeType,
        areaName: area_name || 'Davangere',
      });
    } catch (aiErr) {
      const upstreamStatus = aiErr?.status || aiErr?.statusCode || 502;
      const upstreamMessage = aiErr?.message || 'Gemini AI classification failed.';
      console.error('[gemini error]', upstreamStatus, upstreamMessage);
      return res.status(upstreamStatus >= 400 && upstreamStatus < 600 ? upstreamStatus : 502).json({
        error: `AI classification service error: ${upstreamMessage}`,
      });
    }

    if (!analysis.is_valid_civic_issue) {
      return res.status(400).json({
        error:
          analysis.rejection_reason ||
          'The submitted photo and description do not appear to depict a valid civic issue.',
        analysis,
      });
    }

    const cleanArea = String(area_name || 'Davangere').trim() || 'Davangere';

    // Geospatial + Semantic Duplicate Detection (<= 100 meters, same category, non-resolved)
    const { data: openSameCategory } = await supabaseAdmin
      .from('complaint_clusters')
      .select('*')
      .eq('category', analysis.category)
      .neq('status', 'Resolved');

    const nearbyCandidates = (openSameCategory || [])
      .map((c) => ({
        ...c,
        distanceMeters: calculateHaversineMeters(lat, lng, c.latitude, c.longitude),
      }))
      .filter((c) => c.distanceMeters <= 100)
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .slice(0, 5);

    let duplicateDecision = { is_duplicate: false, matched_cluster_id: null, reason: '' };
    if (nearbyCandidates.length > 0) {
      try {
        duplicateDecision = await verifyDuplicateIssue({
          newDescription: String(description).trim(),
          newSummary: analysis.ai_summary,
          candidateClusters: nearbyCandidates,
        });
      } catch (dupErr) {
        console.warn('[duplicate check fallback]', dupErr?.message);
      }
    }

    const matchedCluster = duplicateDecision.is_duplicate
      ? nearbyCandidates.find((c) => c.id === duplicateDecision.matched_cluster_id)
      : null;

    if (matchedCluster) {
      const nextReportCount = (Number(matchedCluster.report_count) || 1) + 1;
      const upgradedSeverityScore = Math.max(
        Number(matchedCluster.severity_score) || 1,
        analysis.severity_score
      );
      const upgradedSeverity =
        upgradedSeverityScore >= 8
          ? 'High'
          : upgradedSeverityScore >= 5
          ? 'Medium'
          : 'Low';
      const pendingDays = computePendingDays(matchedCluster.created_at);

      const recalculated = calculatePriorityScore({
        severityScore: upgradedSeverityScore,
        locationSensitivity: matchedCluster.location_sensitivity,
        reportCount: nextReportCount,
        pendingDays,
      });

      const { data: updatedCluster, error: updateErr } = await supabaseAdmin
        .from('complaint_clusters')
        .update({
          report_count: nextReportCount,
          severity_score: upgradedSeverityScore,
          severity: upgradedSeverity,
          priority_score: recalculated.priorityScore,
          urgency_tier: recalculated.urgencyTier,
          estimated_resolution_days: recalculated.estimatedResolutionDays,
          updated_at: new Date().toISOString(),
        })
        .eq('id', matchedCluster.id)
        .select()
        .single();

      if (updateErr) {
        return res.status(500).json({ error: `Failed to merge duplicate cluster: ${updateErr.message}` });
      }

      const { data: mergedReport, error: mergedReportErr } = await supabaseAdmin
        .from('citizen_reports')
        .insert({
          cluster_id: matchedCluster.id,
          user_id: req.user.id,
          user_email: req.user.email,
          user_name: req.user.name,
          description: String(description).trim(),
          photo_url: finalPhotoUrl,
          latitude: lat,
          longitude: lng,
        })
        .select()
        .single();

      if (mergedReportErr) {
        return res.status(500).json({ error: `Database error saving report: ${mergedReportErr.message}` });
      }

      await supabaseAdmin.from('cluster_status_history').insert({
        cluster_id: matchedCluster.id,
        status: matchedCluster.status,
        note: `Duplicate report merged (Total reports: ${nextReportCount})`,
        changed_by: req.user.name,
      });

      await supabaseAdmin.from('notifications').insert({
        user_id: req.user.id,
        cluster_id: matchedCluster.id,
        message: `Your report was linked to existing complaint #${matchedCluster.ticket_code} (Total reports: ${nextReportCount}).`,
      });

      return res.status(200).json({
        cluster: { ...updatedCluster, photo_url: finalPhotoUrl },
        report: mergedReport,
        analysis,
        is_duplicate_merged: true,
        duplicate_reason: duplicateDecision.reason,
      });
    }

    const { sensitivityBonus, priorityScore, urgencyTier, estimatedResolutionDays } =
      calculatePriorityScore({
        severityScore: analysis.severity_score,
        locationSensitivity: analysis.location_sensitivity,
        reportCount: 1,
        pendingDays: 0,
      });

    const ticketCode = generateTicketCode();

    const { data: cluster, error: clusterError } = await supabaseAdmin
      .from('complaint_clusters')
      .insert({
        ticket_code: ticketCode,
        category: analysis.category,
        department: analysis.department,
        ai_summary: analysis.ai_summary,
        severity: analysis.severity,
        severity_score: analysis.severity_score,
        location_sensitivity: analysis.location_sensitivity,
        sensitivity_bonus: sensitivityBonus,
        priority_score: priorityScore,
        urgency_tier: urgencyTier,
        status: 'Submitted',
        latitude: lat,
        longitude: lng,
        area_name: cleanArea,
        report_count: 1,
        estimated_resolution_days: estimatedResolutionDays,
      })
      .select()
      .single();

    if (clusterError) {
      return res.status(500).json({ error: `Database error creating cluster: ${clusterError.message}` });
    }

    const { data: report, error: reportError } = await supabaseAdmin
      .from('citizen_reports')
      .insert({
        cluster_id: cluster.id,
        user_id: req.user.id,
        user_email: req.user.email,
        user_name: req.user.name,
        description: String(description).trim(),
        photo_url: finalPhotoUrl,
        latitude: lat,
        longitude: lng,
      })
      .select()
      .single();

    if (reportError) {
      return res.status(500).json({ error: `Database error saving report: ${reportError.message}` });
    }

    await supabaseAdmin.from('cluster_status_history').insert({
      cluster_id: cluster.id,
      status: 'Submitted',
      note: 'Complaint registered and analyzed by Gemini AI.',
      changed_by: req.user.name,
    });

    await supabaseAdmin.from('notifications').insert({
      user_id: req.user.id,
      cluster_id: cluster.id,
      message: `Complaint #${ticketCode} (${analysis.category}) registered with ${urgencyTier} priority.`,
    });

    return res.status(201).json({
      cluster: { ...cluster, photo_url: finalPhotoUrl },
      report,
      analysis,
      is_duplicate_merged: false,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAnyAuth, async (req, res, next) => {
  try {
    const { category, urgency_tier, status, search } = req.query;

    let query = supabaseAdmin
      .from('complaint_clusters')
      .select('*, citizen_reports(id, photo_url, description, user_name, created_at)')
      .order('priority_score', { ascending: false })
      .order('created_at', { ascending: false });

    if (category && category !== 'All') {
      query = query.eq('category', category);
    }
    if (urgency_tier && urgency_tier !== 'All') {
      query = query.eq('urgency_tier', urgency_tier);
    }
    if (status && status !== 'All') {
      query = query.eq('status', status);
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      query = query.or(`ticket_code.ilike.%${q}%,ai_summary.ilike.%${q}%,area_name.ilike.%${q}%`);
    }

    const { data, error } = await query;
    if (error) {
      return res.status(500).json({ error: error.message });
    }

    const clusters = (data || [])
      .map((c) => {
        const effective = withEffectivePriority(c);
        return {
          ...effective,
          photo_url: c.citizen_reports?.[0]?.photo_url || null,
          latest_description: c.citizen_reports?.[0]?.description || c.ai_summary,
        };
      })
      .sort((a, b) => b.priority_score - a.priority_score);

    return res.json({ complaints: clusters });
  } catch (err) {
    next(err);
  }
});

router.get('/my', requireCitizen, async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('citizen_reports')
      .select(`
        *,
        cluster:complaint_clusters(
          *,
          status_history:cluster_status_history(*)
        )
      `)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ reports: data || [] });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAnyAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabaseAdmin
      .from('complaint_clusters')
      .select(`
        *,
        citizen_reports(id, user_name, description, photo_url, latitude, longitude, created_at),
        status_history:cluster_status_history(id, status, note, changed_by, created_at)
      `)
      .eq('id', id)
      .single();

    if (error || !data) {
      return res.status(404).json({ error: 'Complaint cluster not found.' });
    }

    const sortedHistory = [...(data.status_history || [])].sort(
      (a, b) => new Date(a.created_at) - new Date(b.created_at)
    );
    const sortedReports = [...(data.citizen_reports || [])].sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );

    return res.json({
      complaint: {
        ...withEffectivePriority(data),
        photo_url: sortedReports[0]?.photo_url || null,
        citizen_reports: sortedReports,
        status_history: sortedHistory,
      },
    });
  } catch (err) {
    next(err);
  }
});

const VALID_STATUSES = new Set(['Submitted', 'Under Review', 'In Progress', 'Resolved']);

router.patch('/:id/status', requireOfficial, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, department, estimated_resolution_days, note } = req.body || {};

    if (!status || !VALID_STATUSES.has(status)) {
      return res.status(400).json({
        error: 'Valid status is required (Submitted, Under Review, In Progress, Resolved).',
      });
    }

    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('complaint_clusters')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchErr || !existing) {
      return res.status(404).json({ error: 'Complaint cluster not found.' });
    }

    const nextDepartment = department || existing.department;
    const nextEta =
      estimated_resolution_days !== undefined && estimated_resolution_days !== ''
        ? Math.max(0, Number(estimated_resolution_days))
        : existing.estimated_resolution_days;

    const updates = {
      status,
      department: nextDepartment,
      estimated_resolution_days: nextEta,
      updated_at: new Date().toISOString(),
      resolved_at: status === 'Resolved' ? new Date().toISOString() : null,
    };

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from('complaint_clusters')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (updateErr) {
      return res.status(500).json({ error: updateErr.message });
    }

    const historyNote =
      note && String(note).trim()
        ? String(note).trim()
        : `Status updated to ${status} (${nextDepartment}).`;

    await supabaseAdmin.from('cluster_status_history').insert({
      cluster_id: id,
      status,
      note: historyNote,
      changed_by: `Official (${req.user.id})`,
    });

    // Fan-out notifications to all distinct citizens linked to this cluster
    const { data: linkedReports } = await supabaseAdmin
      .from('citizen_reports')
      .select('user_id')
      .eq('cluster_id', id);

    const distinctUserIds = Array.from(
      new Set((linkedReports || []).map((r) => r.user_id).filter(Boolean))
    );

    if (distinctUserIds.length > 0) {
      const notificationMessage = `Your complaint #${updated.ticket_code} is now ${status} (Assigned to ${nextDepartment}).`;
      await supabaseAdmin.from('notifications').insert(
        distinctUserIds.map((uid) => ({
          user_id: uid,
          cluster_id: id,
          message: notificationMessage,
        }))
      );
    }

    const { data: fullHistory } = await supabaseAdmin
      .from('cluster_status_history')
      .select('id, status, note, changed_by, created_at')
      .eq('cluster_id', id)
      .order('created_at', { ascending: true });

    return res.json({
      complaint: {
        ...updated,
        status_history: fullHistory || [],
      },
      notifiedCitizens: distinctUserIds.length,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
