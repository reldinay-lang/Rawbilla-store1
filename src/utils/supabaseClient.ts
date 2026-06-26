import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Keys for localStorage
export const LS_KEY_SUPABASE_URL = 'pc_supabase_url';
export const LS_KEY_SUPABASE_KEY = 'pc_supabase_anon_key';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

/**
 * Get active Supabase credentials from localStorage or environment variables
 */
export function getSupabaseCredentials(): SupabaseConfig | null {
  // Check localStorage first (takes precedence for dynamic custom setup)
  const localUrl = localStorage.getItem(LS_KEY_SUPABASE_URL);
  const localKey = localStorage.getItem(LS_KEY_SUPABASE_KEY);

  if (localUrl && localKey) {
    return { url: localUrl.trim(), anonKey: localKey.trim() };
  }

  // Fallback to Vite env variables
  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (envUrl && envKey) {
    return { url: envUrl.trim(), anonKey: envKey.trim() };
  }

  return null;
}

function sanitizeSupabaseUrl(url: string): string {
  let u = url.trim();
  if (u.endsWith('/')) u = u.slice(0, -1);
  if (u.endsWith('/rest/v1')) u = u.slice(0, -8);
  if (u.endsWith('/')) u = u.slice(0, -1);
  return u;
}

// Keep a singleton reference to the Supabase client
let supabaseInstance: SupabaseClient | null = null;

/**
 * Initialize or re-initialize the Supabase client
 */
export function initSupabase(url?: string, anonKey?: string): SupabaseClient | null {
  if (url && anonKey) {
    supabaseInstance = createClient(sanitizeSupabaseUrl(url), anonKey.trim(), {
      auth: { persistSession: false }
    });
    return supabaseInstance;
  }

  const creds = getSupabaseCredentials();
  if (creds) {
    supabaseInstance = createClient(sanitizeSupabaseUrl(creds.url), creds.anonKey.trim(), {
      auth: { persistSession: false }
    });
    return supabaseInstance;
  }

  supabaseInstance = null;
  return null;
}

/**
 * Get the current Supabase client instance (or initialize it if not already done)
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (supabaseInstance) return supabaseInstance;
  return initSupabase();
}

/**
 * Test a Supabase connection with specific credentials
 */
export async function testSupabaseConnection(url: string, anonKey: string): Promise<{ success: boolean; message: string }> {
  try {
    const tempClient = createClient(sanitizeSupabaseUrl(url), anonKey.trim(), {
      auth: { persistSession: false }
    });

    // Try a simple select from store_settings table (the table might not exist yet, which is fine, as long as we reach the API)
    const { error } = await tempClient.from('store_settings').select('key').limit(1);

    if (error) {
      // If table doesn't exist, it means credentials are correct but tables are not created yet! That is a success!
      if (error.code === 'PGRST116' || error.message.includes('relation "store_settings" does not exist')) {
        return {
          success: true,
          message: 'تم الاتصال بـ Supabase بنجاح! قاعدة البيانات فارغة وجاهزة لإنشاء الجداول.'
        };
      }
      
      // If API key is invalid
      if (error.message.includes('JWT') || error.message.includes('API key') || error.status === 401 || error.status === 403) {
        return {
          success: false,
          message: 'رمز Anon Key غير صحيح أو غير مصرح به.'
        };
      }

      return {
        success: false,
        message: `خطأ في الاتصال: ${error.message} (رمز الخطأ: ${error.code})`
      };
    }

    return {
      success: true,
      message: 'تم الاتصال بـ Supabase وقاعدة الجداول مهيأة بنجاح!'
    };
  } catch (err) {
    return {
      success: false,
      message: `فشل الاتصال: ${err instanceof Error ? err.message : 'خطأ غير معروف'}`
    };
  }
}
