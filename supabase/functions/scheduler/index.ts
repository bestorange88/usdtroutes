import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Scheduler edge function
 * This can be called by a cron job service (like cron-job.org or Supabase scheduled functions)
 * to periodically run maintenance tasks
 */
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  
  // Verify scheduler key for security
  const schedulerKey = req.headers.get('x-scheduler-key');
  const expectedKey = Deno.env.get('SCHEDULER_KEY');
  
  // Allow calls without key for development, but log warning
  if (expectedKey && schedulerKey !== expectedKey) {
    console.warn('Scheduler called without valid key');
    // In production, you might want to reject unauthorized calls:
    // return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  try {
    console.log('Scheduler running at:', new Date().toISOString());
    
    const results: Record<string, any> = {};

    // Task 1: Monitor bridge status
    try {
      const monitorResponse = await fetch(`${supabaseUrl}/functions/v1/monitor-bridge-status`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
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
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
        },
      });
      results.refundCheck = await refundResponse.json();
      console.log('Refund check result:', results.refundCheck);
    } catch (error) {
      console.error('Refund check error:', error);
      results.refundCheck = { error: error instanceof Error ? error.message : 'Unknown error' };
    }

    // Task 3: Clean up expired risk cache (older than 24 hours)
    try {
      const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
      const supabase = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      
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
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
