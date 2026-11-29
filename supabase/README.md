# PIXORA Supabase Setup Guide

## 1. Required Tables

1. **`public.profiles`**
   - `id` (`uuid`, primary key referencing `auth.users(id)` on delete cascade)
   - `display_name` (`text`)
   - `role` (`'user' | 'admin' | 'super_admin'`, defaults to `'user'`)
   - `is_suspended` (`boolean`, defaults to `false`)
   - `created_at`, `updated_at` (`timestamptz`)

2. **`public.images`**
   - `id` (`uuid`, primary key)
   - `short_code` (`text`, unique URL-safe public identifier for `/i/:imageId`)
   - `user_id` (`uuid`, references `public.profiles(id)` on delete cascade)
   - `storage_path` (`text`, unique path inside `pixora-images` bucket)
   - `original_filename` (`text`)
   - `title` (`text`)
   - `mime_type` (`'image/jpeg' | 'image/png' | 'image/webp'`)
   - `file_size` (`bigint`, max 10 MB / `10485760` bytes)
   - `is_public` (`boolean`, defaults to `true`)
   - `created_at` (`timestamptz`)

## 2. Storage Bucket (`pixora-images`)

- **Private bucket** (`public = false`) with `10 MB` size limit and MIME allowlist (`image/jpeg`, `image/png`, `image/webp`).
- Why private? Keeping `public = false` prevents unauthenticated bucket listing or scanning of private files.
- Public image pages (`/i/:imageId`) request a single public record via `get_public_image(identifier)` and generate a scoped short-lived signed URL authorized by Storage RLS only when `is_public = true` and the owner is not suspended.

## 3. Row Level Security (RLS) & Admin Hierarchy

- Users can only read/update their own `display_name` and cannot change `role` or `is_suspended` directly (blocked by the `guard_profile_update` trigger).
- Users can only upload into their own `{user_id}/...` storage folder and cannot overwrite existing files.
- Admins and super admins access user lists, login timestamps (`auth.users.last_sign_in_at`), and moderation controls through `SECURITY DEFINER` PostgreSQL RPCs that verify the caller's role in `public.profiles` on the server.
- Only `super_admin` accounts can promote/demote roles via `admin_set_user_role`.

## 4. Initializing the First Super Administrator

1. Run `supabase/schema.sql` in the **Supabase SQL Editor**.
2. Register your administrator account normally through the PIXORA signup page.
3. Run the following SQL command in the **Supabase SQL Editor** (never exposed to browser clients):

```sql
SELECT public.promote_user_to_super_admin('admin@yourdomain.com');
```

4. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your environment variables (never add the `service_role` key to frontend environment variables).
