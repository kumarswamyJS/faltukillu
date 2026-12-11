import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireCitizen } from '../middleware/auth.js';

const router = Router();

router.get('/', requireCitizen, async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .select(`
        id,
        cluster_id,
        message,
        is_read,
        created_at,
        cluster:complaint_clusters(ticket_code, category, status, area_name)
      `)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    const notifications = data || [];
    const unreadCount = notifications.filter((n) => !n.is_read).length;

    return res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', requireCitizen, async (req, res, next) => {
  try {
    const { error } = await supabaseAdmin
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', req.user.id)
      .eq('is_read', false);

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
