-- ============================================================================
-- PIXORA — Complete Supabase Database, Storage, RLS & Admin RPC Schema
-- ============================================================================
-- Run this script once in your Supabase Project -> SQL Editor.
-- Do NOT expose your Supabase service_role key in any frontend code.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin')),
  is_suspended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_created_at ON public.profiles(created_at DESC);

CREATE TABLE IF NOT EXISTS public.images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  short_code text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  original_filename text NOT NULL,
  title text NOT NULL DEFAULT '',
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  file_size bigint NOT NULL CHECK (file_size > 0 AND file_size <= 10485760),
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_images_user_created ON public.images(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_images_short_code ON public.images(short_code);
CREATE INDEX IF NOT EXISTS idx_images_public_created ON public.images(is_public, created_at DESC);

-- ----------------------------------------------------------------------------
-- 2. SECURITY HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_not_suspended()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT COALESCE(
    (SELECT is_suspended FROM public.profiles WHERE id = auth.uid()),
    true
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. TRIGGERS (Auto-profile creation & Role Protection)
-- ----------------------------------------------------------------------------

-- Always create new accounts with 'user' role (never auto-promote first user).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name text;
BEGIN
  v_display_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''),
    split_part(COALESCE(NEW.email, ''), '@', 1),
    'Creator'
  );

  INSERT INTO public.profiles (id, display_name, role, is_suspended)
  VALUES (NEW.id, v_display_name, 'user', false)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Backfill profiles for any auth.users created prior to running this script
INSERT INTO public.profiles (id, display_name, role, is_suspended)
SELECT
  u.id,
  COALESCE(
    NULLIF(TRIM(u.raw_user_meta_data ->> 'display_name'), ''),
    split_part(COALESCE(u.email, ''), '@', 1),
    'Creator'
  ),
  'user',
  false
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- Prevent ordinary profile UPDATE calls from altering role or suspension status.
CREATE OR REPLACE FUNCTION public.guard_profile_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();

  IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_suspended IS DISTINCT FROM OLD.is_suspended THEN
    IF current_setting('pixora.allow_role_change', true) IS DISTINCT FROM 'true'
       AND current_user NOT IN ('postgres', 'supabase_admin') THEN
      RAISE EXCEPTION 'Unauthorized: role and suspension status can only be modified through authorized admin functions';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_fields ON public.profiles;
CREATE TRIGGER protect_profile_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_update();

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.images ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.get_my_role() IN ('admin', 'super_admin'));

DROP POLICY IF EXISTS "Users can update own display name" ON public.profiles;
CREATE POLICY "Users can update own display name"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id AND public.is_not_suspended())
  WITH CHECK (auth.uid() = id AND public.is_not_suspended());

-- Images policies
-- Note: Anonymous/public viewers do NOT receive direct SELECT access to public.images
-- so they cannot enumerate or list other users' images. Public image pages
-- fetch a single image strictly by identifier via public.get_public_image().

DROP POLICY IF EXISTS "Owners can view own images" ON public.images;
CREATE POLICY "Owners can view own images"
  ON public.images
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all images" ON public.images;
CREATE POLICY "Admins can view all images"
  ON public.images
  FOR SELECT
  TO authenticated
  USING (public.get_my_role() IN ('admin', 'super_admin'));

DROP POLICY IF EXISTS "Authenticated users can insert own images" ON public.images;
CREATE POLICY "Authenticated users can insert own images"
  ON public.images
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND public.is_not_suspended()
    AND storage_path LIKE (auth.uid()::text || '/%')
  );

DROP POLICY IF EXISTS "Owners can update own images" ON public.images;
CREATE POLICY "Owners can update own images"
  ON public.images
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND public.is_not_suspended())
  WITH CHECK (auth.uid() = user_id AND public.is_not_suspended());

DROP POLICY IF EXISTS "Admins can moderate image visibility" ON public.images;
CREATE POLICY "Admins can moderate image visibility"
  ON public.images
  FOR UPDATE
  TO authenticated
  USING (public.get_my_role() IN ('admin', 'super_admin'))
  WITH CHECK (public.get_my_role() IN ('admin', 'super_admin'));

DROP POLICY IF EXISTS "Owners can delete own images" ON public.images;
CREATE POLICY "Owners can delete own images"
  ON public.images
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id AND public.is_not_suspended());

DROP POLICY IF EXISTS "Admins can delete any image" ON public.images;
CREATE POLICY "Admins can delete any image"
  ON public.images
  FOR DELETE
  TO authenticated
  USING (public.get_my_role() IN ('admin', 'super_admin'));

-- ----------------------------------------------------------------------------
-- 5. PRIVATE STORAGE BUCKET & SCOPED POLICIES
-- ----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pixora-images',
  'pixora-images',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Authenticated users upload into own folder" ON storage.objects;
CREATE POLICY "Authenticated users upload into own folder"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'pixora-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_not_suspended()
  );

DROP POLICY IF EXISTS "Scoped read for owners admins and intentionally public images" ON storage.objects;
CREATE POLICY "Scoped read for owners admins and intentionally public images"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'pixora-images'
    AND (
      (auth.role() = 'authenticated' AND (storage.foldername(name))[1] = auth.uid()::text)
      OR (auth.role() = 'authenticated' AND public.get_my_role() IN ('admin', 'super_admin'))
      OR EXISTS (
        SELECT 1
        FROM public.images i
        JOIN public.profiles p ON p.id = i.user_id
        WHERE i.storage_path = name
          AND i.is_public = true
          AND p.is_suspended = false
      )
    )
  );

DROP POLICY IF EXISTS "Owners and admins can delete storage objects" ON storage.objects;
CREATE POLICY "Owners and admins can delete storage objects"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'pixora-images'
    AND (
      ((storage.foldername(name))[1] = auth.uid()::text AND public.is_not_suspended())
      OR public.get_my_role() IN ('admin', 'super_admin')
    )
  );

-- ----------------------------------------------------------------------------
-- 6. PUBLIC IMAGE VIEWING RPC (No owner PII exposed)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_public_image(p_identifier text)
RETURNS TABLE (
  id uuid,
  short_code text,
  storage_path text,
  original_filename text,
  title text,
  mime_type text,
  file_size bigint,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    i.id,
    i.short_code,
    i.storage_path,
    i.original_filename,
    i.title,
    i.mime_type,
    i.file_size,
    i.created_at
  FROM public.images i
  JOIN public.profiles p ON p.id = i.user_id
  WHERE (i.short_code = p_identifier OR i.id::text = p_identifier)
    AND i.is_public = true
    AND p.is_suspended = false
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_image(text) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 7. ADMIN BACKEND RPCs (Role-Verified on Server/PostgreSQL)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_get_overview()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_role text;
  v_total_users bigint;
  v_total_images bigint;
  v_total_admins bigint;
  v_public_images bigint;
BEGIN
  v_role := public.get_my_role();
  IF v_role NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'Forbidden: admin privileges required';
  END IF;

  SELECT COUNT(*) INTO v_total_users FROM public.profiles;
  SELECT COUNT(*) INTO v_total_images FROM public.images;
  SELECT COUNT(*) INTO v_total_admins FROM public.profiles WHERE role IN ('admin', 'super_admin');
  SELECT COUNT(*) INTO v_public_images FROM public.images WHERE is_public = true;

  RETURN jsonb_build_object(
    'total_users', v_total_users,
    'total_images', v_total_images,
    'total_admins', v_total_admins,
    'public_images', v_public_images
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_get_overview() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (
  id uuid,
  display_name text,
  email text,
  role text,
  is_suspended boolean,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  email_confirmed_at timestamptz,
  image_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_role text;
BEGIN
  v_role := public.get_my_role();
  IF v_role NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'Forbidden: admin privileges required';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.display_name,
    u.email::text,
    p.role,
    p.is_suspended,
    p.created_at,
    u.last_sign_in_at,
    u.email_confirmed_at,
    COALESCE((SELECT COUNT(*) FROM public.images i WHERE i.user_id = p.id), 0) AS image_count
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.id
  ORDER BY p.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_images()
RETURNS TABLE (
  id uuid,
  short_code text,
  user_id uuid,
  owner_display_name text,
  owner_email text,
  storage_path text,
  original_filename text,
  title text,
  mime_type text,
  file_size bigint,
  is_public boolean,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_role text;
BEGIN
  v_role := public.get_my_role();
  IF v_role NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'Forbidden: admin privileges required';
  END IF;

  RETURN QUERY
  SELECT
    i.id,
    i.short_code,
    i.user_id,
    p.display_name AS owner_display_name,
    u.email::text AS owner_email,
    i.storage_path,
    i.original_filename,
    i.title,
    i.mime_type,
    i.file_size,
    i.is_public,
    i.created_at
  FROM public.images i
  JOIN public.profiles p ON p.id = i.user_id
  JOIN auth.users u ON u.id = i.user_id
  ORDER BY i.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_list_images() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(
  target_user_id uuid,
  new_role text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
  v_target_role text;
  v_super_admin_count bigint;
BEGIN
  v_caller_role := public.get_my_role();

  IF v_caller_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Forbidden: only super administrators can modify user roles';
  END IF;

  IF new_role NOT IN ('user', 'admin', 'super_admin') THEN
    RAISE EXCEPTION 'Invalid role specified';
  END IF;

  SELECT role INTO v_target_role FROM public.profiles WHERE id = target_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target user not found';
  END IF;

  IF target_user_id = auth.uid() AND v_target_role = 'super_admin' AND new_role <> 'super_admin' THEN
    SELECT COUNT(*) INTO v_super_admin_count FROM public.profiles WHERE role = 'super_admin';
    IF v_super_admin_count <= 1 THEN
      RAISE EXCEPTION 'Cannot demote the last remaining super administrator';
    END IF;
  END IF;

  PERFORM set_config('pixora.allow_role_change', 'true', true);
  UPDATE public.profiles
  SET role = new_role, updated_at = now()
  WHERE id = target_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_set_user_role(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_user_suspension(
  target_user_id uuid,
  suspend boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
  v_target_role text;
BEGIN
  v_caller_role := public.get_my_role();
  IF v_caller_role NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'Forbidden: admin privileges required';
  END IF;

  IF target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Cannot suspend your own account';
  END IF;

  SELECT role INTO v_target_role FROM public.profiles WHERE id = target_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target user not found';
  END IF;

  IF v_caller_role = 'admin' AND v_target_role IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'Forbidden: regular admins cannot suspend other administrators';
  END IF;

  IF v_target_role = 'super_admin' THEN
    RAISE EXCEPTION 'Forbidden: super administrators cannot be suspended through this action';
  END IF;

  PERFORM set_config('pixora.allow_role_change', 'true', true);
  UPDATE public.profiles
  SET is_suspended = suspend, updated_at = now()
  WHERE id = target_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_set_user_suspension(uuid, boolean) TO authenticated;

-- ----------------------------------------------------------------------------
-- 8. INITIAL SUPER ADMIN BOOTSTRAP PROCEDURE (SQL Editor Only)
-- ----------------------------------------------------------------------------
-- Never automatically promote the first user. After creating your account via
-- standard signup, run this function inside the Supabase SQL Editor:
--   SELECT public.promote_user_to_super_admin('your-admin@example.com');

CREATE OR REPLACE FUNCTION public.promote_user_to_super_admin(target_email text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user_id uuid;
  v_display text;
BEGIN
  SELECT id,
    COALESCE(
      NULLIF(TRIM(raw_user_meta_data ->> 'display_name'), ''),
      split_part(COALESCE(email, ''), '@', 1),
      'Administrator'
    )
  INTO v_user_id, v_display
  FROM auth.users
  WHERE lower(email) = lower(trim(target_email))
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No auth.users record found for email: %', target_email;
  END IF;

  PERFORM set_config('pixora.allow_role_change', 'true', true);
  INSERT INTO public.profiles (id, display_name, role, is_suspended)
  VALUES (v_user_id, v_display, 'super_admin', false)
  ON CONFLICT (id) DO UPDATE
  SET role = 'super_admin', is_suspended = false, updated_at = now();

  RETURN 'Promoted ' || target_email || ' (' || v_user_id::text || ') to super_admin';
END;
$$;

REVOKE ALL ON FUNCTION public.promote_user_to_super_admin(text) FROM PUBLIC, anon, authenticated;
