import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// cBridge API endpoints
const CBRIDGE_GATEWAY = 'https://cbridge-prod2.celer.app/v2';

// Chain configurations
const CHAIN_CONFIG = {
  tron: {
    chainId: 728126428,
    cBridgeChainId: null, // Not supported by cBridge directly
    name: 'TRON',
    usdtAddress: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    supportedByCBridge: false,
  },
  ethereum: {
    chainId: 1,
    cBridgeChainId: 1,
    name: 'Ethereum',
    usdtAddress: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    usdcAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    supportedByCBridge: true,
  },
  bsc: {
    chainId: 56,
    cBridgeChainId: 56,
    name: 'BSC',
    usdtAddress: '0x55d398326f99059fF775485246999027B3197955',
    supportedByCBridge: true,
  },
};

// Platform configuration
const PLATFORM_FEE_RATE = 0.03; // 3%
const PLATFORM_FEE_ADDRESS = 'TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj';

// Intermediary chain for TRON routes (BSC has lowest fees)
const INTERMEDIARY_CHAIN = 'bsc';

// Route definitions for multi-hop bridging
interface RouteHop {
  type: 'deposit' | 'cbridge' | 'swap' | 'transfer';
  fromChain: string;
  toChain: string;
  fromToken: string;
  toToken: string;
  description: string;
}

interface BridgeRoute {
  hops: RouteHop[];
  estimatedTime: number; // minutes
  additionalFees: number; // percentage
}

// Define supported routes
function getRouteConfig(srcChain: string, dstChain: string): BridgeRoute {
  // TRON → Ethereum (via BSC intermediary)
  if (srcChain === 'tron' && dstChain === 'ethereum') {
    return {
      hops: [
        {
          type: 'deposit',
          fromChain: 'tron',
          toChain: 'bsc',
          fromToken: 'USDT',
          toToken: 'USDT',
          description: 'Deposit TRC20 USDT to platform',
        },
        {
          type: 'cbridge',
          fromChain: 'bsc',
          toChain: 'ethereum',
          fromToken: 'USDT',
          toToken: 'USDT',
          description: 'Bridge USDT from BSC to Ethereum via cBridge',
        },
        {
          type: 'swap',
          fromChain: 'ethereum',
          toChain: 'ethereum',
          fromToken: 'USDT',
          toToken: 'USDC',
          description: 'Swap USDT to USDC on Uniswap V3',
        },
      ],
      estimatedTime: 8,
      additionalFees: 0.002, // Extra 0.2% for multi-hop
    };
  }

  // TRON → BSC (direct platform transfer)
  if (srcChain === 'tron' && dstChain === 'bsc') {
    return {
      hops: [
        {
          type: 'deposit',
          fromChain: 'tron',
          toChain: 'bsc',
          fromToken: 'USDT',
          toToken: 'USDT',
          description: 'Deposit TRC20 USDT to platform',
        },
        {
          type: 'transfer',
          fromChain: 'bsc',
          toChain: 'bsc',
          fromToken: 'USDT',
          toToken: 'USDT',
          description: 'Transfer BEP20 USDT to destination',
        },
      ],
      estimatedTime: 3,
      additionalFees: 0,
    };
  }

  // BSC → Ethereum (direct cBridge)
  if (srcChain === 'bsc' && dstChain === 'ethereum') {
    return {
      hops: [
        {
          type: 'cbridge',
          fromChain: 'bsc',
          toChain: 'ethereum',
          fromToken: 'USDT',
          toToken: 'USDT',
          description: 'Bridge USDT from BSC to Ethereum via cBridge',
        },
        {
          type: 'swap',
          fromChain: 'ethereum',
          toChain: 'ethereum',
          fromToken: 'USDT',
          toToken: 'USDC',
          description: 'Swap USDT to USDC on Uniswap V3',
        },
      ],
      estimatedTime: 5,
      additionalFees: 0,
    };
  }

  // Default fallback
  return {
    hops: [],
    estimatedTime: 10,
    additionalFees: 0.005,
  };
}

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

// Helper to get chain name from chainId
function getChainName(chainId: number): string {
  for (const [name, config] of Object.entries(CHAIN_CONFIG)) {
    if (config.chainId === chainId) return name;
  }
  return 'unknown';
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
      case 'route':
        return await handleGetRoute(req);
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
 * Get route configuration for a transfer
 */
async function handleGetRoute(req: Request) {
  const body = await req.json();
  const { srcChainId, dstChainId } = body;

  const srcChain = getChainName(srcChainId);
  const dstChain = getChainName(dstChainId);
  const route = getRouteConfig(srcChain, dstChain);

  return new Response(
    JSON.stringify({
      srcChain,
      dstChain,
      route,
      intermediaryChain: srcChain === 'tron' ? INTERMEDIARY_CHAIN : null,
    }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

/**
 * Get transfer estimate with multi-hop support
 */
async function handleEstimate(req: Request, supabase: any) {
  const body: TransferEstimate = await req.json();
  const { srcChainId, dstChainId, tokenSymbol, amount, slippageTolerance } = body;

  console.log(`Estimating transfer: ${amount} ${tokenSymbol} from chain ${srcChainId} to ${dstChainId}`);

  const amountNum = parseFloat(amount) / 1e6;
  const srcChain = getChainName(srcChainId);
  const dstChain = getChainName(dstChainId);
  const route = getRouteConfig(srcChain, dstChain);

  let totalBridgeFee = 0;
  let totalPercFee = 0;
  let maxSlippage = slippageTolerance * 10000;
  let bridgeRate = '1.0';
  let cBridgeEstimate = null;

  // Check if route involves cBridge hop
  const cBridgeHop = route.hops.find(h => h.type === 'cbridge');
  
  if (cBridgeHop) {
    // Get actual cBridge estimate for the cBridge hop
    const cBridgeSrcChainId = CHAIN_CONFIG[cBridgeHop.fromChain as keyof typeof CHAIN_CONFIG]?.cBridgeChainId;
    const cBridgeDstChainId = CHAIN_CONFIG[cBridgeHop.toChain as keyof typeof CHAIN_CONFIG]?.cBridgeChainId;

    if (cBridgeSrcChainId && cBridgeDstChainId) {
      try {
        // Calculate amount after platform fee for cBridge estimate
        const amountAfterPlatformFee = amountNum * (1 - PLATFORM_FEE_RATE);
        const cBridgeAmount = Math.floor(amountAfterPlatformFee * 1e6).toString();

        const estimateUrl = new URL(`${CBRIDGE_GATEWAY}/estimateAmt`);
        estimateUrl.searchParams.set('src_chain_id', cBridgeSrcChainId.toString());
        estimateUrl.searchParams.set('dst_chain_id', cBridgeDstChainId.toString());
        estimateUrl.searchParams.set('token_symbol', cBridgeHop.fromToken);
        estimateUrl.searchParams.set('amt', cBridgeAmount);
        // Use a real address format for better API response
        estimateUrl.searchParams.set('usr_addr', '0x0000000000000000000000000000000000000001');
        estimateUrl.searchParams.set('slippage_tolerance', Math.floor(slippageTolerance * 10000).toString());

        console.log(`Calling cBridge API: ${estimateUrl.toString()}`);
        const response = await fetch(estimateUrl.toString());
        const data = await response.json();

        if (!data.err && data.estimated_receive_amt) {
          cBridgeEstimate = data;
          totalBridgeFee = data.base_fee ? parseFloat(data.base_fee) / 1e6 : 0;
          totalPercFee = data.perc_fee ? parseFloat(data.perc_fee) / 1e6 : 0;
          maxSlippage = data.max_slippage || maxSlippage;
          bridgeRate = data.bridge_rate || bridgeRate;
          console.log('cBridge estimate received:', { totalBridgeFee, totalPercFee, maxSlippage, bridgeRate });
        } else {
          console.warn('cBridge API returned error or no data:', data.err || 'no estimate');
          // Fallback: Use estimated bridge fee based on typical cBridge rates
          // BSC → ETH typically costs $0.5-2 fixed + 0.04% variable
          totalBridgeFee = Math.max(1, amountNum * 0.001); // Min $1 or 0.1%
        }
      } catch (error) {
        console.error('cBridge API call failed:', error);
        totalBridgeFee = Math.max(1, amountNum * 0.001);
      }
    }
  } else if (srcChain === 'tron') {
    // For direct TRON routes without cBridge (TRON → BSC)
    // Only platform fee applies, no bridge fee for platform-managed liquidity
    totalBridgeFee = 0;
  }

  // Add route-specific additional fees
  const routeAdditionalFee = amountNum * route.additionalFees;

  // Calculate platform fee (3%)
  const platformFee = amountNum * PLATFORM_FEE_RATE;
  
  // Swap fee estimate (for USDT→USDC swaps on destination)
  const hasSwapHop = route.hops.some(h => h.type === 'swap');
  const swapFee = hasSwapHop ? amountNum * 0.003 : 0; // 0.3% Uniswap fee

  const totalFee = platformFee + totalBridgeFee + totalPercFee + routeAdditionalFee + swapFee;
  const estimatedReceived = amountNum - totalFee;

  const result = {
    estimatedReceiveAmt: Math.max(0, estimatedReceived).toFixed(6),
    baseFee: totalBridgeFee.toFixed(6),
    percFee: totalPercFee.toFixed(6),
    platformFee: platformFee.toFixed(6),
    platformFeeRate: PLATFORM_FEE_RATE,
    platformFeeAddress: PLATFORM_FEE_ADDRESS,
    swapFee: swapFee.toFixed(6),
    routeAdditionalFee: routeAdditionalFee.toFixed(6),
    totalFee: totalFee.toFixed(6),
    maxSlippage,
    bridgeRate,
    srcChainId,
    dstChainId,
    route: {
      hops: route.hops,
      estimatedTime: route.estimatedTime,
      intermediaryChain: srcChain === 'tron' ? INTERMEDIARY_CHAIN : null,
    },
    cBridgeEstimate,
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
  try {
    // Call cBridge getTransferConfigs API
    const response = await fetch(`${CBRIDGE_GATEWAY}/getTransferConfigs`);
    const data = await response.json();

    if (data.err) {
      console.error('cBridge config error:', data.err);
    }

    // Filter for BSC and Ethereum (cBridge supported chains)
    const cBridgeSupportedChainIds = [1, 56];
    const supportedTokens = ['USDT', 'USDC'];

    const cBridgeChains = data.chains?.filter((c: any) => cBridgeSupportedChainIds.includes(c.id)) || [];
    const cBridgeTokens = data.chain_token?.filter((ct: any) => 
      cBridgeSupportedChainIds.includes(ct.chain_id) && 
      supportedTokens.includes(ct.token?.symbol)
    ) || [];

    // Add TRON as platform-supported chain (not cBridge)
    const allChains = [
      ...cBridgeChains,
      {
        id: 728126428,
        name: 'TRON',
        icon: 'https://cryptologos.cc/logos/tron-trx-logo.png',
        block_delay: 19,
        gas_token_symbol: 'TRX',
        explore_url: 'https://tronscan.org/',
        contract_addr: '',
        drop_gas_amt: '0',
        drop_gas_cost_amt: '0',
        drop_gas_balance_alert: '0',
        suggested_gas_cost: '0',
        flat_usd_fee: 0,
      },
    ];

    return new Response(
      JSON.stringify({
        chains: allChains,
        cBridgeChains: cBridgeChains,
        tokens: cBridgeTokens,
        platformFee: {
          rate: PLATFORM_FEE_RATE,
          address: PLATFORM_FEE_ADDRESS,
        },
        supportedRoutes: [
          { from: 'tron', to: 'ethereum', token: 'USDT→USDC', method: 'Platform + cBridge + Uniswap' },
          { from: 'tron', to: 'bsc', token: 'USDT→USDT', method: 'Platform Liquidity' },
          { from: 'bsc', to: 'ethereum', token: 'USDT→USDC', method: 'cBridge + Uniswap' },
        ],
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error fetching transfer configs:', error);
    // Return minimal config on error
    return new Response(
      JSON.stringify({
        chains: Object.values(CHAIN_CONFIG).map(c => ({ id: c.chainId, name: c.name })),
        tokens: [],
        platformFee: {
          rate: PLATFORM_FEE_RATE,
          address: PLATFORM_FEE_ADDRESS,
        },
        supportedRoutes: [
          { from: 'tron', to: 'ethereum', token: 'USDT→USDC', method: 'Platform + cBridge + Uniswap' },
          { from: 'tron', to: 'bsc', token: 'USDT→USDT', method: 'Platform Liquidity' },
        ],
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Initiate bridge transfer with multi-hop support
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

  const srcChain = getChainName(srcChainId);
  const dstChain = getChainName(dstChainId);
  const route = getRouteConfig(srcChain, dstChain);

  // Update order status to bridging
  await supabase
    .from('orders')
    .update({ status: 'bridging' })
    .eq('id', orderId);

  // Create order steps based on route
  const steps = route.hops.map((hop, index) => ({
    order_id: orderId,
    step_name: hop.description,
    chain: hop.toChain,
    status: index === 0 ? 'processing' : 'pending',
    started_at: index === 0 ? new Date().toISOString() : null,
  }));

  // Insert all steps
  for (const step of steps) {
    await supabase.from('order_steps').insert(step);
  }

  // Generate transfer parameters
  const amountNum = parseFloat(amount);
  const platformFee = amountNum * PLATFORM_FEE_RATE;
  const amountAfterFee = amountNum - platformFee;

  const transferParams = {
    orderId,
    route: {
      srcChain,
      dstChain,
      hops: route.hops,
      intermediaryChain: srcChain === 'tron' ? INTERMEDIARY_CHAIN : null,
    },
    amounts: {
      original: amountNum,
      platformFee,
      afterPlatformFee: amountAfterFee,
    },
    addresses: {
      sender,
      receiver,
      platformFeeAddress: PLATFORM_FEE_ADDRESS,
    },
    cBridgeParams: route.hops.some(h => h.type === 'cbridge') ? {
      srcChainId: CHAIN_CONFIG[INTERMEDIARY_CHAIN].cBridgeChainId,
      dstChainId: CHAIN_CONFIG[dstChain as keyof typeof CHAIN_CONFIG]?.cBridgeChainId || dstChainId,
      tokenSymbol: srcToken,
      amount: Math.floor(amountAfterFee * 1e6).toString(),
      slippageTolerance,
      nonce: Date.now(),
    } : null,
    timestamp: Date.now(),
  };

  console.log('Transfer params:', transferParams);

  return new Response(
    JSON.stringify({
      success: true,
      transferParams,
      message: 'Transfer initiated, waiting for deposit confirmation',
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
  const orderId = url.searchParams.get('order_id');

  if (orderId) {
    // Get status from our database
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*, order_steps(*)')
      .eq('id', orderId)
      .single();

    if (orderError || !order) {
      return new Response(
        JSON.stringify({ error: 'Order not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        orderId,
        status: order.status,
        steps: order.order_steps,
        depositTxHash: order.deposit_tx_hash,
        bridgeTxHash: order.bridge_tx_hash,
        swapTxHash: order.swap_tx_hash,
        finalTxHash: order.final_tx_hash,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (!transferId) {
    return new Response(
      JSON.stringify({ error: 'Transfer ID or Order ID required' }),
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
    0: 'pending',
    1: 'pending',
    2: 'bridging',
    3: 'bridging',
    4: 'bridging',
    5: 'completed',
    6: 'failed',
    7: 'refunded',
    8: 'refunded',
    9: 'refunded',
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
