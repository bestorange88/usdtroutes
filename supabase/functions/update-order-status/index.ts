import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface UpdateOrderRequest {
  orderId: string;
  status?: string;
  stepName?: string;
  stepStatus?: string;
  txHash?: string;
  actualOutput?: number;
  errorMessage?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: UpdateOrderRequest = await req.json();
    const { orderId, status, stepName, stepStatus, txHash, actualOutput, errorMessage } = body;

    if (!orderId) {
      return new Response(
        JSON.stringify({ error: 'orderId is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Update order status if provided
    if (status) {
      const updateData: Record<string, any> = { status };
      
      if (actualOutput !== undefined) {
        updateData.actual_output = actualOutput;
      }
      if (errorMessage) {
        updateData.error_message = errorMessage;
      }

      // Set tx hashes based on status
      if (status === 'deposited' && txHash) {
        updateData.deposit_tx_hash = txHash;
      } else if (status === 'bridging' && txHash) {
        updateData.bridge_tx_hash = txHash;
      } else if (status === 'swapping' && txHash) {
        updateData.swap_tx_hash = txHash;
      } else if (status === 'completed' && txHash) {
        updateData.final_tx_hash = txHash;
      }

      const { error: orderError } = await supabase
        .from('orders')
        .update(updateData)
        .eq('id', orderId);

      if (orderError) throw orderError;
      console.log(`Order ${orderId} status updated to: ${status}`);
    }

    // Update step status if provided
    if (stepName && stepStatus) {
      const stepUpdate: Record<string, any> = { status: stepStatus };
      
      if (stepStatus === 'processing') {
        stepUpdate.started_at = new Date().toISOString();
      } else if (stepStatus === 'completed') {
        stepUpdate.completed_at = new Date().toISOString();
      }
      
      if (txHash) {
        stepUpdate.tx_hash = txHash;
      }
      if (errorMessage) {
        stepUpdate.error_message = errorMessage;
      }

      const { error: stepError } = await supabase
        .from('order_steps')
        .update(stepUpdate)
        .eq('order_id', orderId)
        .eq('step_name', stepName);

      if (stepError) throw stepError;
      console.log(`Order ${orderId} step "${stepName}" updated to: ${stepStatus}`);
    }

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in update-order-status:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
