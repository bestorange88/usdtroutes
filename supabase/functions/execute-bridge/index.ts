import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// cBridge API endpoints
const CBRIDGE_API_BASE = 'https://cbridge-prod2.celer.app';
const CBRIDGE_GATEWAY = 'https://cbridge-prod2.celer.app/v2';

// Chain configurations
const CHAIN_CONFIG = {
  tron: {
    chainId: 728126428, // TRON chain ID in cBridge
    name: 'TRON',
    usdtAddress: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', // TRC20 USDT
  },
  ethereum: {
    chainId: 1,
    name: 'Ethereum',
    usdtAddress: '0xdAC17F958D2ee523a2206206994597C13D831ec7', // ERC20 USDT
    usdcAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // USDC
  },
  bsc: {
    chainId: 56,
    name: 'BSC',
    usdtAddress: '0x55d398326f99059fF775485246999027B3197955', // BEP20 USDT
  },
};

// Platform fee configuration
const PLATFORM_FEE_RATE = 0.03; // 3%
const PLATFORM_FEE_ADDRESS = 'TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj';

interface TransferEstimate {
  srcChainId: number;
  dstChainId: number;
  tokenSymbol: string;
  amount: string;
  slippageTolerance: number;
}

interface BridgeTransferRequest {
  orderId: string;
  srcChainId: number;
  dstChainId: number;
  srcToken: string;
  dstToken: string;
  amount: string;
  receiver: string;
  sender: string;
  slippageTolerance: number;
}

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
      case 'estimate':
        return await handleEstimate(req, supabase);
      case 'transfer-configs':
        return await handleTransferConfigs();
      case 'initiate':
        return await handleInitiateTransfer(req, supabase);
      case 'status':
        return await handleTransferStatus(req, supabase);
      default:
        return new Response(
          JSON.stringify({ error: 'Unknown action' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
  } catch (error) {
    console.error('Error in execute-bridge:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

/**
 * Get transfer estimate - uses local calculation for TRON routes (cBridge doesn't support TRON)
 * and cBridge API for EVM-to-EVM routes
 */
async function handleEstimate(req: Request, supabase: any) {
  const body: TransferEstimate = await req.json();
  const { srcChainId, dstChainId, tokenSymbol, amount, slippageTolerance } = body;

  console.log(`Estimating transfer: ${amount} ${tokenSymbol} from chain ${srcChainId} to ${dstChainId}`);

  const amountNum = parseFloat(amount) / 1e6; // Convert from smallest unit
  
  // Check if this is a TRON route (cBridge doesn't support TRON directly)
  const isTronRoute = srcChainId === 728126428 || dstChainId === 728126428;
  
  let bridgeFee = 0;
  let percFee = 0;
  let maxSlippage = slippageTolerance * 10000;
  let bridgeRate = '1.0';
  
  if (!isTronRoute) {
    // Try cBridge API for EVM-to-EVM routes
    try {
      const estimateUrl = new URL(`${CBRIDGE_GATEWAY}/estimateAmt`);
      estimateUrl.searchParams.set('src_chain_id', srcChainId.toString());
      estimateUrl.searchParams.set('dst_chain_id', dstChainId.toString());
      estimateUrl.searchParams.set('token_symbol', tokenSymbol);
      estimateUrl.searchParams.set('amt', amount);
      estimateUrl.searchParams.set('usr_addr', '0x0000000000000000000000000000000000000000');
      estimateUrl.searchParams.set('slippage_tolerance', (slippageTolerance * 10000).toString());

      const response = await fetch(estimateUrl.toString());
      const data = await response.json();

      if (!data.err) {
        bridgeFee = data.base_fee ? parseFloat(data.base_fee) / 1e6 : 0;
        percFee = data.perc_fee ? parseFloat(data.perc_fee) / 1e6 : 0;
        maxSlippage = data.max_slippage || maxSlippage;
        bridgeRate = data.bridge_rate || bridgeRate;
      } else {
        console.log('cBridge API returned error, using local calculation:', data.err);
      }
    } catch (error) {
      console.log('cBridge API call failed, using local calculation:', error);
    }
  } else {
    // For TRON routes, use estimated bridge fee (typically 0.1% - 0.5%)
    // Using 0.3% as reasonable estimate for cross-chain transfers
    bridgeFee = amountNum * 0.003;
    console.log(`TRON route detected, using local bridge fee calculation: ${bridgeFee}`);
  }

  // Calculate platform fee (3%)
  const platformFee = amountNum * PLATFORM_FEE_RATE;
  
  const totalFee = platformFee + bridgeFee + percFee;
  const estimatedReceived = amountNum - totalFee;

  const result = {
    estimatedReceiveAmt: Math.max(0, estimatedReceived).toFixed(6),
    baseFee: bridgeFee.toFixed(6),
    percFee: percFee.toFixed(6),
    platformFee: platformFee.toFixed(6),
    platformFeeRate: PLATFORM_FEE_RATE,
    platformFeeAddress: PLATFORM_FEE_ADDRESS,
    totalFee: totalFee.toFixed(6),
    maxSlippage,
    bridgeRate,
    srcChainId,
    dstChainId,
  };

  console.log('Estimate result:', result);

  return new Response(
    JSON.stringify(result),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

/**
 * Get supported transfer configurations
 */
async function handleTransferConfigs() {
  // Call cBridge getTransferConfigs API
  const response = await fetch(`${CBRIDGE_GATEWAY}/getTransferConfigs`);
  const data = await response.json();

  if (data.err) {
    console.error('cBridge config error:', data.err);
    return new Response(
      JSON.stringify({ error: 'Failed to get transfer configs' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Filter for supported chains and USDT/USDC
  const supportedChainIds = [728126428, 1, 56]; // TRON, Ethereum, BSC
  const supportedTokens = ['USDT', 'USDC'];

  const filteredChains = data.chains?.filter((c: any) => supportedChainIds.includes(c.id)) || [];
  const filteredTokens = data.chain_token?.filter((ct: any) => 
    supportedChainIds.includes(ct.chain_id) && 
    supportedTokens.includes(ct.token?.symbol)
  ) || [];

  return new Response(
    JSON.stringify({
      chains: filteredChains,
      tokens: filteredTokens,
      platformFee: {
        rate: PLATFORM_FEE_RATE,
        address: PLATFORM_FEE_ADDRESS,
      },
    }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

/**
 * Initiate bridge transfer (called after user signs transaction)
 */
async function handleInitiateTransfer(req: Request, supabase: any) {
  const body: BridgeTransferRequest = await req.json();
  const { orderId, srcChainId, dstChainId, srcToken, dstToken, amount, receiver, sender, slippageTolerance } = body;

  console.log(`Initiating transfer for order ${orderId}`);

  // Verify order exists and is in correct state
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

  if (order.status !== 'deposited') {
    return new Response(
      JSON.stringify({ error: `Invalid order status: ${order.status}` }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Update order status to bridging
  await supabase
    .from('orders')
    .update({ status: 'bridging' })
    .eq('id', orderId);

  // Update order step
  await supabase
    .from('order_steps')
    .update({ status: 'in_progress', started_at: new Date().toISOString() })
    .eq('order_id', orderId)
    .eq('step_name', 'Bridge via cBridge');

  // Generate transfer parameters for cBridge
  // In production, this would interact with the smart contract
  const transferParams = {
    orderId,
    srcChainId,
    dstChainId,
    srcToken,
    dstToken,
    amount,
    receiver,
    sender,
    slippageTolerance,
    platformFee: {
      rate: PLATFORM_FEE_RATE,
      address: PLATFORM_FEE_ADDRESS,
      amount: (parseFloat(amount) * PLATFORM_FEE_RATE).toString(),
    },
    timestamp: Date.now(),
    nonce: Math.floor(Math.random() * 1000000),
  };

  console.log('Transfer params:', transferParams);

  return new Response(
    JSON.stringify({
      success: true,
      transferParams,
      message: 'Transfer initiated, waiting for confirmation',
    }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

/**
 * Check transfer status from cBridge
 */
async function handleTransferStatus(req: Request, supabase: any) {
  const url = new URL(req.url);
  const transferId = url.searchParams.get('transfer_id');

  if (!transferId) {
    return new Response(
      JSON.stringify({ error: 'Transfer ID required' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Call cBridge getTransferStatus API
  const statusUrl = `${CBRIDGE_GATEWAY}/getTransferStatus`;
  const response = await fetch(statusUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transfer_id: transferId }),
  });

  const data = await response.json();

  if (data.err) {
    console.error('cBridge status error:', data.err);
    return new Response(
      JSON.stringify({ error: 'Failed to get transfer status' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  // Map cBridge status to our status
  const statusMap: Record<number, string> = {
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

  const mappedStatus = statusMap[data.status] || 'pending';

  return new Response(
    JSON.stringify({
      transferId,
      status: mappedStatus,
      cBridgeStatus: data.status,
      srcBlockTxLink: data.src_block_tx_link,
      dstBlockTxLink: data.dst_block_tx_link,
      refundReason: data.refund_reason,
    }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}
