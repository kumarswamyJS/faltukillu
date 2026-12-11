import { Router } from 'express';
import multer from 'multer';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAnyAuth, requireCitizen } from '../middleware/auth.js';
import { analyzeComplaint } from '../services/gemini.js';
import { calculatePriorityScore, generateTicketCode } from '../utils/priority.js';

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

    const { sensitivityBonus, priorityScore, urgencyTier, estimatedResolutionDays } =
      calculatePriorityScore({
        severityScore: analysis.severity_score,
        locationSensitivity: analysis.location_sensitivity,
        reportCount: 1,
        pendingDays: 0,
      });

    const ticketCode = generateTicketCode();
    const cleanArea = String(area_name || 'Davangere').trim() || 'Davangere';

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

    const clusters = (data || []).map((c) => ({
      ...c,
      photo_url: c.citizen_reports?.[0]?.photo_url || null,
      latest_description: c.citizen_reports?.[0]?.description || c.ai_summary,
    }));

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
        ...data,
        photo_url: sortedReports[0]?.photo_url || null,
        citizen_reports: sortedReports,
        status_history: sortedHistory,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
