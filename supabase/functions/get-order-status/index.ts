import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Validation helpers
function isValidUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

function isValidWalletAddress(address: string): boolean {
  // ETH/BSC address
  if (/^0x[a-fA-F0-9]{40}$/.test(address)) return true;
  // TRON address
  if (/^T[a-zA-Z0-9]{33}$/.test(address)) return true;
  return false;
}

function sanitizeString(str: string, maxLength: number = 100): string {
  if (typeof str !== 'string') return '';
  return str.slice(0, maxLength).trim();
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const orderId = url.searchParams.get('orderId');
    const walletAddress = url.searchParams.get('walletAddress');

    if (!orderId && !walletAddress) {
      return new Response(
        JSON.stringify({ error: 'Either orderId or walletAddress is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate orderId if provided
    if (orderId && !isValidUUID(orderId)) {
      return new Response(
        JSON.stringify({ error: 'Invalid orderId format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate walletAddress if provided
    if (walletAddress && !isValidWalletAddress(walletAddress)) {
      return new Response(
        JSON.stringify({ error: 'Invalid wallet address format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    if (orderId) {
      // Get single order with steps
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .maybeSingle();

      if (orderError) throw orderError;

      if (!order) {
        return new Response(
          JSON.stringify({ error: 'Order not found' }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data: steps } = await supabase
        .from('order_steps')
        .select('*')
        .eq('order_id', orderId)
        .order('created_at', { ascending: true });

      return new Response(
        JSON.stringify({
          order: {
            id: order.id,
            status: order.status,
            amount: order.amount,
            estimatedOutput: order.estimated_output,
            actualOutput: order.actual_output,
            fee: order.fee,
            sourceChain: order.source_chain,
            destinationChain: order.destination_chain,
            sourceToken: order.source_token,
            destinationToken: order.destination_token,
            destinationAddress: order.destination_address,
            depositTxHash: order.deposit_tx_hash,
            bridgeTxHash: order.bridge_tx_hash,
            swapTxHash: order.swap_tx_hash,
            finalTxHash: order.final_tx_hash,
            errorMessage: order.error_message,
            riskLevel: order.risk_level,
            createdAt: order.created_at,
            updatedAt: order.updated_at,
          },
          steps: steps?.map(step => ({
            id: step.id,
            stepName: step.step_name,
            chain: step.chain,
            status: step.status,
            txHash: step.tx_hash,
            startedAt: step.started_at,
            completedAt: step.completed_at,
            errorMessage: step.error_message,
          })) || [],
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get orders by wallet address
    const sanitizedWallet = sanitizeString(walletAddress!, 100);
    const { data: orders, error: ordersError } = await supabase
      .from('orders')
      .select('*')
      .eq('user_wallet_address', sanitizedWallet)
      .order('created_at', { ascending: false })
      .limit(50);

    if (ordersError) throw ordersError;

    return new Response(
      JSON.stringify({
        orders: orders?.map(order => ({
          id: order.id,
          status: order.status,
          amount: order.amount,
          estimatedOutput: order.estimated_output,
          actualOutput: order.actual_output,
          fee: order.fee,
          sourceChain: order.source_chain,
          destinationChain: order.destination_chain,
          sourceToken: order.source_token,
          destinationToken: order.destination_token,
          destinationAddress: order.destination_address,
          riskLevel: order.risk_level,
          createdAt: order.created_at,
          updatedAt: order.updated_at,
        })) || [],
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in get-order-status:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
