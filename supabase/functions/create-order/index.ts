import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Platform fee configuration
const PLATFORM_FEE_RATE = 0.03; // 3%
const PLATFORM_FEE_ADDRESS = 'TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj'; // TRON address

// Validation helpers
function isValidEthAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

function isValidTronAddress(address: string): boolean {
  return /^T[a-zA-Z0-9]{33}$/.test(address);
}

function isValidWalletAddress(address: string): boolean {
  return isValidEthAddress(address) || isValidTronAddress(address);
}

function isValidChain(chain: string): chain is 'ethereum' | 'bsc' {
  return ['ethereum', 'bsc'].includes(chain);
}

function isValidToken(token: string): boolean {
  return ['USDT', 'USDC'].includes(token.toUpperCase());
}

function sanitizeString(str: string, maxLength: number = 500): string {
  if (typeof str !== 'string') return '';
  return str.slice(0, maxLength).trim();
}

interface CreateOrderRequest {
  userWalletAddress: string;
  destinationChain: 'ethereum' | 'bsc';
  destinationAddress: string;
  amount: number;
  destinationToken: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: CreateOrderRequest = await req.json();
    
    const { userWalletAddress, destinationChain, destinationAddress, amount, destinationToken } = body;

    // Validate required fields
    if (!userWalletAddress || !destinationChain || !destinationAddress || !amount || !destinationToken) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate userWalletAddress format
    if (!isValidWalletAddress(userWalletAddress)) {
      return new Response(
        JSON.stringify({ error: 'Invalid user wallet address format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate destinationAddress format
    if (!isValidWalletAddress(destinationAddress)) {
      return new Response(
        JSON.stringify({ error: 'Invalid destination address format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate destination chain
    if (!isValidChain(destinationChain)) {
      return new Response(
        JSON.stringify({ error: 'Invalid destination chain. Must be ethereum or bsc' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate destination token
    if (!isValidToken(destinationToken)) {
      return new Response(
        JSON.stringify({ error: 'Invalid destination token. Must be USDT or USDC' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate amount
    if (typeof amount !== 'number' || isNaN(amount) || amount <= 0) {
      return new Response(
        JSON.stringify({ error: 'Amount must be a positive number' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate amount range (min 10, max 100,000 USDT)
    if (amount < 10 || amount > 100000) {
      return new Response(
        JSON.stringify({ error: 'Amount must be between 10 and 100,000 USDT' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check address risk before creating order
    const normalizedDestAddress = destinationAddress.toLowerCase();
    const { data: riskCache } = await supabase
      .from('address_risk_cache')
      .select('*')
      .eq('address', normalizedDestAddress)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    let riskLevel = 'safe';
    let riskScore = 0;

    if (riskCache) {
      riskLevel = riskCache.risk_level;
      riskScore = riskCache.risk_score;

      // Block high risk and blocked addresses
      if (riskLevel === 'blocked' || riskLevel === 'high') {
        console.log(`Order blocked for address ${normalizedDestAddress}: ${riskLevel}`);
        return new Response(
          JSON.stringify({ 
            error: 'Destination address is flagged and cannot receive transfers',
            riskLevel,
            riskScore,
          }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Calculate fees
    const platformFee = amount * PLATFORM_FEE_RATE; // 3% platform fee
    const bridgeFee = amount * 0.003; // 0.3% bridge/swap fee
    const totalFee = platformFee + bridgeFee;
    const estimatedOutput = amount - totalFee;

    console.log(`Order calculation: amount=${amount}, platformFee=${platformFee}, bridgeFee=${bridgeFee}, output=${estimatedOutput}`);

    // Create the order
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        user_wallet_address: sanitizeString(userWalletAddress, 100),
        source_chain: 'tron',
        destination_chain: destinationChain,
        source_token: 'USDT',
        destination_token: sanitizeString(destinationToken.toUpperCase(), 10),
        amount,
        estimated_output: estimatedOutput,
        fee: bridgeFee,
        platform_fee: platformFee,
        platform_fee_address: PLATFORM_FEE_ADDRESS,
        platform_fee_rate: PLATFORM_FEE_RATE,
        destination_address: sanitizeString(destinationAddress, 100),
        status: 'pending',
        risk_level: riskLevel,
        risk_score: riskScore,
      })
      .select()
      .single();

    if (orderError) {
      console.error('Error creating order:', orderError);
      throw orderError;
    }

    // Create order steps based on destination chain
    // For transfer mode, the first step is "Wait for Deposit"
    const steps = destinationChain === 'ethereum' 
      ? [
          { order_id: order.id, step_name: 'Wait for Deposit', chain: 'tron', status: 'pending' },
          { order_id: order.id, step_name: 'Bridge BSC → ETH via cBridge', chain: 'bsc', status: 'pending' },
          { order_id: order.id, step_name: 'Swap USDT → USDC on Uniswap', chain: 'ethereum', status: 'pending' },
          { order_id: order.id, step_name: 'Transfer to Destination', chain: 'ethereum', status: 'pending' },
        ]
      : [
          { order_id: order.id, step_name: 'Wait for Deposit', chain: 'tron', status: 'pending' },
          { order_id: order.id, step_name: 'Transfer USDT to Destination', chain: 'bsc', status: 'pending' },
        ];

    const { error: stepsError } = await supabase
      .from('order_steps')
      .insert(steps);

    if (stepsError) {
      console.error('Error creating order steps:', stepsError);
    }

    console.log(`Order created: ${order.id} for ${amount} USDT -> ${destinationChain}, platformFee: ${platformFee} to ${PLATFORM_FEE_ADDRESS}`);

    return new Response(
      JSON.stringify({
        success: true,
        order: {
          id: order.id,
          status: order.status,
          amount: order.amount,
          estimatedOutput: order.estimated_output,
          fee: order.fee,
          platformFee: order.platform_fee,
          platformFeeAddress: PLATFORM_FEE_ADDRESS,
          platformFeeRate: PLATFORM_FEE_RATE,
          destinationChain: order.destination_chain,
          destinationAddress: order.destination_address,
          createdAt: order.created_at,
        },
        // Deposit info for transfer mode
        depositInfo: {
          address: PLATFORM_FEE_ADDRESS,
          chain: 'TRON',
          token: 'USDT (TRC20)',
          exactAmount: order.amount,
          instructions: 'Please transfer the exact amount to the address above. Your order will be automatically processed once the deposit is confirmed.',
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in create-order:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
