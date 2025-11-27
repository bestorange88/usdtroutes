// Shared authentication utilities for edge functions

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/**
 * Verify internal service-to-service calls using HMAC signature
 */
export function verifyInternalRequest(req: Request): boolean {
  const signature = req.headers.get('x-internal-signature');
  const timestamp = req.headers.get('x-internal-timestamp');
  const expectedSecret = Deno.env.get('INTERNAL_API_SECRET');
  
  // If no secret configured, reject all internal calls in production
  if (!expectedSecret) {
    console.warn('INTERNAL_API_SECRET not configured');
    return false;
  }
  
  if (!signature || !timestamp) {
    return false;
  }
  
  // Verify timestamp is within 5 minutes to prevent replay attacks
  const timestampNum = parseInt(timestamp);
  const now = Date.now();
  if (isNaN(timestampNum) || Math.abs(now - timestampNum) > 5 * 60 * 1000) {
    console.warn('Internal request timestamp expired or invalid');
    return false;
  }
  
  // Simple signature verification (in production, use proper HMAC)
  const expectedSignature = `${expectedSecret}-${timestamp}`;
  return signature === expectedSignature;
}

/**
 * Verify admin requests using admin key
 */
export function verifyAdminRequest(req: Request): boolean {
  const adminKey = req.headers.get('x-admin-key');
  const expectedKey = Deno.env.get('ADMIN_KEY');
  
  if (!expectedKey) {
    console.warn('ADMIN_KEY not configured');
    return false;
  }
  
  return adminKey === expectedKey;
}

/**
 * Verify scheduler requests
 */
export function verifySchedulerRequest(req: Request): boolean {
  const schedulerKey = req.headers.get('x-scheduler-key');
  const expectedKey = Deno.env.get('SCHEDULER_KEY');
  
  if (!expectedKey) {
    console.warn('SCHEDULER_KEY not configured');
    return false;
  }
  
  return schedulerKey === expectedKey;
}

/**
 * Create Supabase admin client
 */
export function createSupabaseAdmin() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  return createClient(supabaseUrl, supabaseKey);
}

/**
 * Unauthorized response helper
 */
export function unauthorizedResponse(corsHeaders: Record<string, string>) {
  return new Response(
    JSON.stringify({ error: 'Unauthorized' }),
    { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}
