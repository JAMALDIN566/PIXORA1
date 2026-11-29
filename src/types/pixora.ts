export type UserRole = 'user' | 'admin' | 'super_admin';

export interface UserProfile {
  id: string;
  display_name: string;
  role: UserRole;
  is_suspended: boolean;
  created_at: string;
  updated_at: string;
}

export interface ImageRecord {
  id: string;
  short_code: string;
  user_id: string;
  storage_path: string;
  original_filename: string;
  title: string;
  mime_type: 'image/jpeg' | 'image/png' | 'image/webp';
  file_size: number;
  is_public: boolean;
  created_at: string;
  signed_url?: string;
}

export interface PublicImageRecord {
  id: string;
  short_code: string;
  storage_path: string;
  original_filename: string;
  title: string;
  mime_type: string;
  file_size: number;
  created_at: string;
}

export interface AdminOverviewStats {
  total_users: number;
  total_images: number;
  total_admins: number;
  public_images: number;
}

export interface AdminUserRecord {
  id: string;
  display_name: string;
  email: string;
  role: UserRole;
  is_suspended: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed_at: string | null;
  image_count: number;
}

export interface AdminImageRecord {
  id: string;
  short_code: string;
  user_id: string;
  owner_display_name: string;
  owner_email: string;
  storage_path: string;
  original_filename: string;
  title: string;
  mime_type: string;
  file_size: number;
  is_public: boolean;
  created_at: string;
  signed_url?: string;
}
