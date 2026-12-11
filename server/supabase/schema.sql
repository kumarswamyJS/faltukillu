-- Davangere Civic Complaint Intelligence & Prioritization System
-- Idempotent Stage 1 Schema + Storage Bucket Setup

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Master Complaint Clusters
CREATE TABLE IF NOT EXISTS public.complaint_clusters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  department TEXT NOT NULL,
  ai_summary TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('High', 'Medium', 'Low')),
  severity_score INTEGER NOT NULL CHECK (severity_score BETWEEN 1 AND 10),
  location_sensitivity TEXT NOT NULL DEFAULT 'Residential',
  sensitivity_bonus INTEGER NOT NULL DEFAULT 0,
  priority_score INTEGER NOT NULL DEFAULT 0,
  urgency_tier TEXT NOT NULL CHECK (urgency_tier IN ('High', 'Medium', 'Low')),
  status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted', 'Under Review', 'In Progress', 'Resolved')),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  area_name TEXT NOT NULL DEFAULT 'Davangere',
  report_count INTEGER NOT NULL DEFAULT 1,
  estimated_resolution_days INTEGER NOT NULL DEFAULT 3,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_clusters_priority ON public.complaint_clusters (priority_score DESC);
CREATE INDEX IF NOT EXISTS idx_clusters_status ON public.complaint_clusters (status);
CREATE INDEX IF NOT EXISTS idx_clusters_category ON public.complaint_clusters (category);

-- 2. Individual Citizen Reports linked to a Master Cluster
CREATE TABLE IF NOT EXISTS public.citizen_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cluster_id UUID NOT NULL REFERENCES public.complaint_clusters(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  user_email TEXT,
  user_name TEXT,
  description TEXT NOT NULL,
  photo_url TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_citizen_reports_user_id ON public.citizen_reports (user_id);
CREATE INDEX IF NOT EXISTS idx_citizen_reports_cluster_id ON public.citizen_reports (cluster_id);

-- 3. Cluster Status History
CREATE TABLE IF NOT EXISTS public.cluster_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cluster_id UUID NOT NULL REFERENCES public.complaint_clusters(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('Submitted', 'Under Review', 'In Progress', 'Resolved')),
  note TEXT,
  changed_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_status_history_cluster_id ON public.cluster_status_history (cluster_id, created_at ASC);

-- 4. Citizen Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  cluster_id UUID REFERENCES public.complaint_clusters(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications (user_id, created_at DESC);

-- 5. Supabase Storage Bucket for Complaint Photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('complaint-photos', 'complaint-photos', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

-- Public read access for complaint photos
DROP POLICY IF EXISTS "Public read complaint photos" ON storage.objects;
CREATE POLICY "Public read complaint photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'complaint-photos');

-- Authenticated users can upload complaint photos
DROP POLICY IF EXISTS "Authenticated upload complaint photos" ON storage.objects;
CREATE POLICY "Authenticated upload complaint photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'complaint-photos');
