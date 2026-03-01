import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-scheduler-key',
};

/**
 * Verify scheduler requests using secret key
 */
function verifySchedulerRequest(req: Request): boolean {
  const schedulerKey = req.headers.get('x-scheduler-key');
  const expectedKey = Deno.env.get('SCHEDULER_KEY');
  
  if (!expectedKey) {
    console.warn('SCHEDULER_KEY not configured - blocking request');
    return false;
  }
  
  return schedulerKey === expectedKey;
}

/**
 * Scheduler edge function
 * This can be called by a cron job service (like cron-job.org or Supabase scheduled functions)
 * to periodically run maintenance tasks
 * 
 * SECURITY: Requires x-scheduler-key header for authentication
 */
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // SECURITY: Verify scheduler key
  if (!verifySchedulerRequest(req)) {
    console.warn('Unauthorized scheduler request blocked');
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const internalSecret = Deno.env.get('INTERNAL_API_SECRET') || '';

  try {
    console.log('Scheduler running at:', new Date().toISOString());
    
    const results: Record<string, any> = {};
    const timestamp = Date.now().toString();
    const internalSignature = `${internalSecret}-${timestamp}`;

    // Task 1: Monitor bridge status
    try {
      const monitorResponse = await fetch(`${supabaseUrl}/functions/v1/monitor-bridge-status`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json',
          'x-internal-signature': internalSignature,
          'x-internal-timestamp': timestamp,
        },
      });
      results.monitorBridgeStatus = await monitorResponse.json();
      console.log('Monitor bridge status result:', results.monitorBridgeStatus);
    } catch (error) {
      console.error('Monitor bridge status error:', error);
      results.monitorBridgeStatus = { error: error instanceof Error ? error.message : 'Unknown error' };
    }

    // Task 2: Check for pending refunds
    try {
      const refundResponse = await fetch(`${supabaseUrl}/functions/v1/process-refund/check`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json',
          'x-internal-signature': internalSignature,
          'x-internal-timestamp': timestamp,
        },
      });
      results.refundCheck = await refundResponse.json();
      console.log('Refund check result:', results.refundCheck);
    } catch (error) {
      console.error('Refund check error:', error);
      results.refundCheck = { error: error instanceof Error ? error.message : 'Unknown error' };
    }

    // Task 3: Monitor deposits for transfer mode orders
    try {
      const depositResponse = await fetch(`${supabaseUrl}/functions/v1/monitor-deposits`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json',
        },
      });
      results.monitorDeposits = await depositResponse.json();
      console.log('Monitor deposits result:', results.monitorDeposits);
    } catch (error) {
      console.error('Monitor deposits error:', error);
      results.monitorDeposits = { error: error instanceof Error ? error.message : 'Unknown error' };
    }

    // Task 4: Clean up expired risk cache (older than 24 hours)
    try {
      const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
      const supabase = createClient(supabaseUrl, serviceRoleKey);
      
      const { error } = await supabase
        .from('address_risk_cache')
        .delete()
        .lt('expires_at', new Date().toISOString());
      
      if (error) {
        console.error('Cache cleanup error:', error);
        results.cacheCleanup = { error: error.message };
      } else {
        results.cacheCleanup = { success: true };
      }
    } catch (error) {
      console.error('Cache cleanup error:', error);
      results.cacheCleanup = { error: error instanceof Error ? error.message : 'Unknown error' };
    }

    console.log('Scheduler completed:', results);

    return new Response(
      JSON.stringify({
        success: true,
        timestamp: new Date().toISOString(),
        results,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Scheduler error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
