import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-internal-signature, x-internal-timestamp',
};

// cBridge API endpoint
const CBRIDGE_GATEWAY = 'https://cbridge-prod2.celer.app/v2';

// Status mapping from cBridge to our system
const STATUS_MAP: Record<number, string> = {
  0: 'pending',      // TRANSFER_UNKNOWN
  1: 'pending',      // TRANSFER_SUBMITTING
  2: 'bridging',     // TRANSFER_SUBMITTED
  3: 'bridging',     // TRANSFER_WAITING_FOR_SGN_CONFIRMATION
  4: 'bridging',     // TRANSFER_WAITING_FOR_FUND_RELEASE
  5: 'completed',    // TRANSFER_COMPLETED
  6: 'failed',       // TRANSFER_FAILED
  7: 'refunded',     // TRANSFER_TO_BE_REFUNDED
  8: 'refunded',     // TRANSFER_REFUND_TO_BE_CONFIRMED
  9: 'refunded',     // TRANSFER_REFUNDED
};

// Authentication - verify internal service calls
function verifyInternalRequest(req: Request): boolean {
  const signature = req.headers.get('x-internal-signature');
  const timestamp = req.headers.get('x-internal-timestamp');
  const expectedSecret = Deno.env.get('INTERNAL_API_SECRET');
  
  if (!expectedSecret) {
    console.warn('INTERNAL_API_SECRET not configured - blocking request');
    return false;
  }
  
  if (!signature || !timestamp) {
    return false;
  }
  
  const timestampNum = parseInt(timestamp);
  const now = Date.now();
  if (isNaN(timestampNum) || Math.abs(now - timestampNum) > 5 * 60 * 1000) {
    console.warn('Internal request timestamp expired or invalid');
    return false;
  }
  
  const expectedSignature = `${expectedSecret}-${timestamp}`;
  return signature === expectedSignature;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // SECURITY: Verify this is an authorized internal request
  if (!verifyInternalRequest(req)) {
    console.warn('Unauthorized monitor-bridge-status request blocked');
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    console.log('Starting bridge status monitoring...');

    // Get all orders that are in bridging status
    const { data: activeOrders, error: fetchError } = await supabase
      .from('orders')
      .select('*')
      .in('status', ['deposited', 'bridging', 'swapping'])
      .order('created_at', { ascending: true })
      .limit(50);

    if (fetchError) {
      console.error('Error fetching orders:', fetchError);
      throw fetchError;
    }

    console.log(`Found ${activeOrders?.length || 0} active orders to monitor`);

    const results = [];

    for (const order of activeOrders || []) {
      try {
        // If order has a bridge tx hash, check its status
        if (order.bridge_tx_hash) {
          const status = await checkBridgeStatus(order.bridge_tx_hash);
          
          if (status) {
            const newStatus = STATUS_MAP[status.cBridgeStatus] || order.status;
            
            // Update order if status changed
            if (newStatus !== order.status) {
              console.log(`Order ${order.id}: ${order.status} -> ${newStatus}`);
              
              const updateData: Record<string, any> = {
                status: newStatus,
                updated_at: new Date().toISOString(),
              };

              // Add destination tx hash if available
              if (status.dstBlockTxLink) {
                updateData.final_tx_hash = extractTxHash(status.dstBlockTxLink);
              }

              // Add error message if failed
              if (newStatus === 'failed' && status.refundReason) {
                updateData.error_message = status.refundReason.slice(0, 1000); // Limit length
              }

              await supabase
                .from('orders')
                .update(updateData)
                .eq('id', order.id);

              // Update order step
              await updateOrderStep(supabase, order.id, newStatus, status);

              results.push({
                orderId: order.id,
                previousStatus: order.status,
                newStatus,
                updated: true,
              });
            }
          }
        } else {
          // Check if order has been pending too long (> 30 minutes)
          const createdAt = new Date(order.created_at);
          const now = new Date();
          const diffMinutes = (now.getTime() - createdAt.getTime()) / (1000 * 60);

          if (diffMinutes > 30 && order.status === 'pending') {
            console.log(`Order ${order.id} has been pending for ${diffMinutes.toFixed(0)} minutes, marking as failed`);
            
            await supabase
              .from('orders')
              .update({
                status: 'failed',
                error_message: 'Order timed out - no deposit received',
                updated_at: new Date().toISOString(),
              })
              .eq('id', order.id);

            // Update order step
            await supabase
              .from('order_steps')
              .update({
                status: 'failed',
                error_message: 'Timeout - no deposit received',
                completed_at: new Date().toISOString(),
              })
              .eq('order_id', order.id)
              .eq('status', 'pending')
              .limit(1);

            results.push({
              orderId: order.id,
              previousStatus: order.status,
              newStatus: 'failed',
              reason: 'timeout',
            });
          }
        }
      } catch (orderError) {
        console.error(`Error processing order ${order.id}:`, orderError);
        results.push({
          orderId: order.id,
          error: orderError instanceof Error ? orderError.message : 'Unknown error',
        });
      }
    }

    console.log('Monitoring complete:', results);

    return new Response(
      JSON.stringify({
        success: true,
        processed: results.length,
        results,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Monitor error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function checkBridgeStatus(transferId: string): Promise<{
  cBridgeStatus: number;
  srcBlockTxLink?: string;
  dstBlockTxLink?: string;
  refundReason?: string;
} | null> {
  try {
    const response = await fetch(`${CBRIDGE_GATEWAY}/getTransferStatus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transfer_id: transferId }),
    });

    const data = await response.json();

    if (data.err) {
      console.error('cBridge status error:', data.err);
      return null;
    }

    return {
      cBridgeStatus: data.status,
      srcBlockTxLink: data.src_block_tx_link,
      dstBlockTxLink: data.dst_block_tx_link,
      refundReason: data.refund_reason,
    };
  } catch (error) {
    console.error('Error checking bridge status:', error);
    return null;
  }
}

async function updateOrderStep(
  supabase: any,
  orderId: string,
  newStatus: string,
  bridgeStatus: any
) {
  const stepName = newStatus === 'bridging' 
    ? 'Bridge via cBridge'
    : newStatus === 'swapping'
    ? 'Swap on Destination'
    : newStatus === 'completed'
    ? 'Deliver to Wallet'
    : null;

  if (!stepName) return;

  const updateData: Record<string, any> = {
    status: newStatus === 'completed' ? 'completed' : 
            newStatus === 'failed' ? 'failed' : 'in_progress',
  };

  if (newStatus === 'completed' || newStatus === 'failed') {
    updateData.completed_at = new Date().toISOString();
  } else {
    updateData.started_at = new Date().toISOString();
  }

  if (bridgeStatus.dstBlockTxLink) {
    updateData.tx_hash = extractTxHash(bridgeStatus.dstBlockTxLink);
  }

  await supabase
    .from('order_steps')
    .update(updateData)
    .eq('order_id', orderId)
    .eq('step_name', stepName);

  // When bridge completes (status 5), trigger destination swap
  if (bridgeStatus.cBridgeStatus === 5) {
    await triggerDestinationSwapFromBridge(supabase, orderId);
  }
}

/**
 * Trigger destination swap after cBridge completes
 */
async function triggerDestinationSwapFromBridge(supabase: any, orderId: string) {
  try {
    // Get order details
    const { data: order, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (error || !order) {
      console.error('Failed to fetch order for destination swap:', error);
      return;
    }

    // Only trigger if order is in bridging status
    if (order.status !== 'bridging') {
      console.log(`Order ${orderId} is not in bridging status, skipping destination swap`);
      return;
    }

    const internalSecret = Deno.env.get('INTERNAL_API_SECRET');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');

    if (!internalSecret) {
      console.error('INTERNAL_API_SECRET not configured');
      return;
    }

    const timestamp = Date.now().toString();
    const signature = `${internalSecret}-${timestamp}`;

    // Calculate amount after platform fee
    const platformFee = order.amount * 0.03;
    const amountAfterFee = order.amount - platformFee;

    console.log(`Triggering destination swap for order ${orderId}`);
    console.log(`Chain: ${order.destination_chain}, Amount: ${amountAfterFee}`);

    const response = await fetch(`${supabaseUrl}/functions/v1/execute-destination-swap`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-signature': signature,
        'x-internal-timestamp': timestamp,
      },
      body: JSON.stringify({
        orderId,
        chain: order.destination_chain,
        amount: amountAfterFee.toString(),
        recipient: order.destination_address,
        slippage: 0.005,
      }),
    });

    const result = await response.json();
    
    if (!response.ok) {
      console.error('Destination swap trigger failed:', result);
    } else {
      console.log('Destination swap triggered successfully:', result);
    }
  } catch (error) {
    console.error('Error triggering destination swap:', error);
  }
}

function extractTxHash(txLink: string): string {
  // Extract tx hash from explorer link
  const parts = txLink.split('/tx/');
  return parts.length > 1 ? parts[1] : txLink;
}
