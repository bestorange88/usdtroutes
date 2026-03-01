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

// cBridge API endpoint
const CBRIDGE_GATEWAY = 'https://cbridge-prod2.celer.app/v2';

/**
 * Initiate cBridge refund via the cBridge gateway API
 */
async function initiateCBridgeRefund(transferId: string): Promise<{
  success: boolean;
  refundTxHash?: string;
}> {
  console.log(`Attempting cBridge refund for transfer: ${transferId}`);

  try {
    // Step 1: Check transfer status to confirm it's refundable
    const statusResponse = await fetch(`${CBRIDGE_GATEWAY}/getTransferStatus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transfer_id: transferId }),
    });

    const statusData = await statusResponse.json();

    if (statusData.err) {
      console.error('cBridge status check error:', statusData.err);
      return { success: false };
    }

    const cBridgeStatus = statusData.status;
    console.log(`Transfer ${transferId} cBridge status: ${cBridgeStatus}`);

    // Status 7 = TRANSFER_TO_BE_REFUNDED
    // Status 8 = TRANSFER_REFUND_TO_BE_CONFIRMED
    // Status 9 = TRANSFER_REFUNDED (already done)
    if (cBridgeStatus === 9) {
      // Already refunded
      return {
        success: true,
        refundTxHash: statusData.dst_block_tx_link
          ? statusData.dst_block_tx_link.split('/tx/').pop()
          : transferId,
      };
    }

    if (cBridgeStatus !== 7 && cBridgeStatus !== 8) {
      console.log(`Transfer ${transferId} is not in refundable state (status: ${cBridgeStatus})`);
      return { success: false };
    }

    // Step 2: Request withdrawal of refund from cBridge
    const withdrawResponse = await fetch(`${CBRIDGE_GATEWAY}/withdrawLiquidity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transfer_id: transferId,
        estimated_received_amt: statusData.refund_amt || '0',
      }),
    });

    const withdrawData = await withdrawResponse.json();

    if (withdrawData.err) {
      console.error('cBridge withdraw error:', withdrawData.err);
      return { success: false };
    }

    console.log(`Refund initiated for transfer ${transferId}:`, withdrawData);

    // Step 3: Poll for refund confirmation (up to 60 seconds)
    for (let i = 0; i < 12; i++) {
      await new Promise(resolve => setTimeout(resolve, 5000));

      const pollResponse = await fetch(`${CBRIDGE_GATEWAY}/getTransferStatus`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transfer_id: transferId }),
      });

      const pollData = await pollResponse.json();

      if (pollData.status === 9) {
        // TRANSFER_REFUNDED - success
        const refundTxHash = pollData.src_block_tx_link
          ? pollData.src_block_tx_link.split('/tx/').pop()
          : transferId;
        console.log(`Refund confirmed for transfer ${transferId}: ${refundTxHash}`);
        return { success: true, refundTxHash };
      }
    }

    // Refund initiated but not yet confirmed - return partial success
    // The scheduler will check again later
    console.log(`Refund initiated but not yet confirmed for transfer ${transferId}`);
    return { success: false };
  } catch (error) {
    console.error('cBridge refund error:', error);
    return { success: false };
  }
}
