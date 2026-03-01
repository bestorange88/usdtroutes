import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-internal-signature, x-internal-timestamp',
};

// Validation helpers
function isValidUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

function isValidOrderStatus(status: string): boolean {
  return ['pending', 'deposited', 'bridging', 'swapping', 'completed', 'failed', 'refunded'].includes(status);
}

function isValidStepStatus(status: string): boolean {
  return ['pending', 'processing', 'completed', 'failed'].includes(status);
}

function isValidTxHash(hash: string): boolean {
  if (/^0x[a-fA-F0-9]{64}$/.test(hash)) return true;
  if (/^[a-fA-F0-9]{64}$/.test(hash)) return true;
  return false;
}

function sanitizeString(str: string, maxLength: number = 500): string {
  if (typeof str !== 'string') return '';
  return str.slice(0, maxLength).trim();
}

// Authentication - verify internal service calls
function verifyInternalRequest(req: Request): boolean {
  const signature = req.headers.get('x-internal-signature');
  const timestamp = req.headers.get('x-internal-timestamp');
  const expectedSecret = Deno.env.get('INTERNAL_API_SECRET');
  
  // If no secret configured, block all requests
  if (!expectedSecret) {
    console.warn('INTERNAL_API_SECRET not configured - blocking request');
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
  
  // Signature verification
  const expectedSignature = `${expectedSecret}-${timestamp}`;
  return signature === expectedSignature;
}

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

  // SECURITY: Verify this is an authorized internal request
  if (!verifyInternalRequest(req)) {
    console.warn('Unauthorized update-order-status request blocked');
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body: UpdateOrderRequest = await req.json();
    const { orderId, status, stepName, stepStatus, txHash, actualOutput, errorMessage } = body;

    // Validate orderId (required)
    if (!orderId || !isValidUUID(orderId)) {
      return new Response(
        JSON.stringify({ error: 'Valid orderId (UUID) is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate status if provided
    if (status && !isValidOrderStatus(status)) {
      return new Response(
        JSON.stringify({ error: 'Invalid order status' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate stepStatus if provided
    if (stepStatus && !isValidStepStatus(stepStatus)) {
      return new Response(
        JSON.stringify({ error: 'Invalid step status' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate txHash if provided
    if (txHash && !isValidTxHash(txHash)) {
      return new Response(
        JSON.stringify({ error: 'Invalid transaction hash format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate actualOutput if provided
    if (actualOutput !== undefined && (typeof actualOutput !== 'number' || actualOutput < 0)) {
      return new Response(
        JSON.stringify({ error: 'actualOutput must be a non-negative number' }),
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
        updateData.error_message = sanitizeString(errorMessage, 1000);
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
      const sanitizedStepName = sanitizeString(stepName, 100);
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
        stepUpdate.error_message = sanitizeString(errorMessage, 1000);
      }

      const { error: stepError } = await supabase
        .from('order_steps')
        .update(stepUpdate)
        .eq('order_id', orderId)
        .eq('step_name', sanitizedStepName);

      if (stepError) throw stepError;
      console.log(`Order ${orderId} step "${sanitizedStepName}" updated to: ${stepStatus}`);
    }

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in update-order-status:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
