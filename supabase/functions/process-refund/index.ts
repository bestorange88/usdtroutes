import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Platform fee address (for refunds we may need to process manually)
const PLATFORM_FEE_ADDRESS = 'TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    const url = new URL(req.url);
    const action = url.pathname.split('/').pop();

    switch (action) {
      case 'check':
        return await handleCheckRefunds(supabase);
      case 'process':
        return await handleProcessRefund(req, supabase);
      case 'manual':
        return await handleManualRefund(req, supabase);
      default:
        return new Response(
          JSON.stringify({ error: 'Unknown action' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
  } catch (error) {
    console.error('Refund processing error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

/**
 * Check for orders that need refunds
 */
async function handleCheckRefunds(supabase: any) {
  console.log('Checking for orders requiring refunds...');

  // Find failed orders that haven't been refunded yet
  const { data: failedOrders, error } = await supabase
    .from('orders')
    .select('*')
    .eq('status', 'failed')
    .is('final_tx_hash', null) // No refund tx yet
    .gt('amount', 0)
    .order('created_at', { ascending: true })
    .limit(20);

  if (error) {
    throw error;
  }

  const refundCandidates = [];

  for (const order of failedOrders || []) {
    // Check if deposit was received (has deposit_tx_hash)
    if (order.deposit_tx_hash) {
      refundCandidates.push({
        orderId: order.id,
        userWallet: order.user_wallet_address,
        amount: order.amount,
        depositTxHash: order.deposit_tx_hash,
        errorMessage: order.error_message,
        createdAt: order.created_at,
        // Calculate refund amount (original amount minus any fees already deducted)
        refundAmount: order.amount - (order.platform_fee || 0),
      });
    }
  }

  console.log(`Found ${refundCandidates.length} orders requiring refunds`);

  return new Response(
    JSON.stringify({
      success: true,
      count: refundCandidates.length,
      orders: refundCandidates,
    }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

/**
 * Process automatic refund via cBridge
 */
async function handleProcessRefund(req: Request, supabase: any) {
  const { orderId, transferId } = await req.json();

  if (!orderId) {
    return new Response(
      JSON.stringify({ error: 'Order ID required' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Get order details
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();

  if (orderError || !order) {
    return new Response(
      JSON.stringify({ error: 'Order not found' }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // For cBridge transfers, check if refund is available
  if (transferId) {
    try {
      // Call cBridge to initiate refund
      const refundResult = await initiateCBridgeRefund(transferId);
      
      if (refundResult.success) {
        // Update order status
        await supabase
          .from('orders')
          .update({
            status: 'refunded',
            final_tx_hash: refundResult.refundTxHash,
            updated_at: new Date().toISOString(),
          })
          .eq('id', orderId);

        // Update order step
        await supabase
          .from('order_steps')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            tx_hash: refundResult.refundTxHash,
          })
          .eq('order_id', orderId)
          .eq('step_name', 'Refund');

        return new Response(
          JSON.stringify({
            success: true,
            orderId,
            refundTxHash: refundResult.refundTxHash,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } catch (error) {
      console.error('cBridge refund error:', error);
    }
  }

  // If automatic refund failed, mark for manual processing
  await supabase
    .from('orders')
    .update({
      error_message: `${order.error_message || ''} - Requires manual refund`,
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId);

  return new Response(
    JSON.stringify({
      success: false,
      orderId,
      message: 'Automatic refund not available, marked for manual processing',
    }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

/**
 * Handle manual refund (admin action)
 */
async function handleManualRefund(req: Request, supabase: any) {
  const { orderId, refundTxHash, adminKey } = await req.json();

  // Simple admin key validation (in production, use proper auth)
  const expectedAdminKey = Deno.env.get('ADMIN_KEY');
  if (!adminKey || adminKey !== expectedAdminKey) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (!orderId || !refundTxHash) {
    return new Response(
      JSON.stringify({ error: 'Order ID and refund tx hash required' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Update order as refunded
  const { error: updateError } = await supabase
    .from('orders')
    .update({
      status: 'refunded',
      final_tx_hash: refundTxHash,
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId);

  if (updateError) {
    throw updateError;
  }

  console.log(`Manual refund processed for order ${orderId}: ${refundTxHash}`);

  return new Response(
    JSON.stringify({
      success: true,
      orderId,
      refundTxHash,
    }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

/**
 * Initiate cBridge refund (placeholder - actual implementation depends on cBridge SDK)
 */
async function initiateCBridgeRefund(transferId: string): Promise<{
  success: boolean;
  refundTxHash?: string;
}> {
  // In production, this would call the cBridge refund API
  // For now, return unsuccessful to trigger manual processing
  console.log(`Attempting cBridge refund for transfer: ${transferId}`);
  
  // cBridge refund process:
  // 1. Check transfer status to confirm it's refundable
  // 2. Call withdrawLiquidity or requestRefund based on status
  // 3. Wait for refund confirmation
  
  return {
    success: false,
  };
}
