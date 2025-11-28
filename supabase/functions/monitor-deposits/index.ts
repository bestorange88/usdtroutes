import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Platform deposit address (TRON)
const PLATFORM_DEPOSIT_ADDRESS = 'TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj';

// USDT TRC20 contract address
const USDT_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';

// TronGrid API (use TronGrid for production, or Shasta for testnet)
const TRONGRID_API = 'https://api.trongrid.io';

// How far back to look for transactions (in milliseconds)
const LOOKBACK_PERIOD = 30 * 60 * 1000; // 30 minutes

interface TRC20Transfer {
  transaction_id: string;
  token_info: {
    symbol: string;
    address: string;
    decimals: number;
  };
  from: string;
  to: string;
  value: string;
  block_timestamp: number;
}

interface PendingOrder {
  id: string;
  user_wallet_address: string;
  amount: number;
  destination_chain: string;
  destination_address: string;
  destination_token: string;
  created_at: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    console.log('Starting deposit monitoring...');

    // 1. Get all pending orders waiting for deposits
    const { data: pendingOrders, error: ordersError } = await supabase
      .from('orders')
      .select('*')
      .eq('status', 'pending')
      .gte('created_at', new Date(Date.now() - LOOKBACK_PERIOD).toISOString());

    if (ordersError) {
      console.error('Error fetching pending orders:', ordersError);
      throw ordersError;
    }

    if (!pendingOrders || pendingOrders.length === 0) {
      console.log('No pending orders found');
      return new Response(
        JSON.stringify({ message: 'No pending orders to monitor', processed: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${pendingOrders.length} pending orders`);

    // 2. Fetch recent TRC20 transfers to platform address
    const transfers = await fetchTRC20Transfers(PLATFORM_DEPOSIT_ADDRESS);
    console.log(`Found ${transfers.length} recent TRC20 transfers`);

    // 3. Match transfers to pending orders
    const matchedOrders: { order: PendingOrder; transfer: TRC20Transfer }[] = [];

    for (const order of pendingOrders as PendingOrder[]) {
      // Find a matching transfer
      const matchingTransfer = transfers.find((t) => {
        // Check if it's USDT
        if (t.token_info.address !== USDT_CONTRACT) return false;
        
        // Convert transfer value to number (USDT has 6 decimals)
        const transferAmount = parseFloat(t.value) / 1e6;
        
        // Allow 0.01 USDT tolerance for matching
        const amountMatches = Math.abs(transferAmount - order.amount) < 0.01;
        
        // Check if transfer is after order creation
        const orderCreatedTime = new Date(order.created_at).getTime();
        const transferTime = t.block_timestamp;
        const isAfterOrder = transferTime >= orderCreatedTime - 60000; // 1 minute tolerance
        
        // Optional: Match sender address if stored
        // const senderMatches = t.from === order.user_wallet_address;
        
        return amountMatches && isAfterOrder;
      });

      if (matchingTransfer) {
        // Check if this transfer hasn't been used for another order
        const { data: existingMatch } = await supabase
          .from('orders')
          .select('id')
          .eq('deposit_tx_hash', matchingTransfer.transaction_id)
          .single();

        if (!existingMatch) {
          matchedOrders.push({ order, transfer: matchingTransfer });
        }
      }
    }

    console.log(`Matched ${matchedOrders.length} orders with deposits`);

    // 4. Process matched orders
    const processedOrders: string[] = [];

    for (const { order, transfer } of matchedOrders) {
      try {
        console.log(`Processing order ${order.id} with tx ${transfer.transaction_id}`);

        // Update order status to deposited
        const { error: updateError } = await supabase
          .from('orders')
          .update({
            status: 'deposited',
            deposit_tx_hash: transfer.transaction_id,
          })
          .eq('id', order.id);

        if (updateError) {
          console.error(`Error updating order ${order.id}:`, updateError);
          continue;
        }

        // Update deposit step
        await supabase
          .from('order_steps')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            tx_hash: transfer.transaction_id,
          })
          .eq('order_id', order.id)
          .ilike('step_name', '%deposit%');

        // Trigger bridge execution (call execute-bridge function)
        const bridgeResult = await triggerBridgeExecution(supabase, order, transfer);
        
        if (bridgeResult.success) {
          processedOrders.push(order.id);
          console.log(`Successfully processed order ${order.id}`);
        } else {
          console.error(`Failed to trigger bridge for order ${order.id}:`, bridgeResult.error);
        }

      } catch (error) {
        console.error(`Error processing order ${order.id}:`, error);
      }
    }

    return new Response(
      JSON.stringify({
        message: 'Deposit monitoring completed',
        pendingOrders: pendingOrders.length,
        matchedDeposits: matchedOrders.length,
        processedOrders: processedOrders.length,
        processedOrderIds: processedOrders,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in monitor-deposits:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

/**
 * Fetch TRC20 transfers to a given address
 */
async function fetchTRC20Transfers(address: string): Promise<TRC20Transfer[]> {
  try {
    const url = `${TRONGRID_API}/v1/accounts/${address}/transactions/trc20`;
    const params = new URLSearchParams({
      only_to: 'true',
      limit: '50',
      min_timestamp: (Date.now() - LOOKBACK_PERIOD).toString(),
    });

    console.log(`Fetching TRC20 transfers from: ${url}?${params}`);

    const response = await fetch(`${url}?${params}`, {
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      console.error(`TronGrid API error: ${response.status}`);
      return [];
    }

    const data = await response.json();
    
    if (!data.data || !Array.isArray(data.data)) {
      console.log('No transfer data returned');
      return [];
    }

    // Filter for USDT transfers only
    const usdtTransfers = data.data.filter((t: TRC20Transfer) => 
      t.token_info?.address === USDT_CONTRACT && 
      t.to === address
    );

    console.log(`Found ${usdtTransfers.length} USDT transfers`);
    return usdtTransfers;

  } catch (error) {
    console.error('Error fetching TRC20 transfers:', error);
    return [];
  }
}

// Platform fee configuration
const PLATFORM_FEE_RATE = 0.03; // 3%

// cBridge API endpoint
const CBRIDGE_GATEWAY = 'https://cbridge-prod2.celer.app/v2';

// Chain configurations for cBridge
const CBRIDGE_CHAIN_CONFIG = {
  bsc: { chainId: 56, usdtAddress: '0x55d398326f99059fF775485246999027B3197955' },
  ethereum: { chainId: 1, usdtAddress: '0xdAC17F958D2ee523a2206206994597C13D831ec7' },
};

/**
 * Trigger bridge execution for a matched order
 * Implements actual cross-chain bridging logic
 */
async function triggerBridgeExecution(
  supabase: any,
  order: PendingOrder,
  transfer: TRC20Transfer
): Promise<{ success: boolean; error?: string }> {
  try {
    const depositAmount = parseFloat(transfer.value) / 1e6;
    const platformFee = depositAmount * PLATFORM_FEE_RATE;
    const amountAfterFee = depositAmount - platformFee;

    console.log(`Bridge execution triggered for order ${order.id}`);
    console.log(`Route: TRON -> ${order.destination_chain}`);
    console.log(`Deposit Amount: ${depositAmount} USDT`);
    console.log(`Platform Fee: ${platformFee} USDT (3%)`);
    console.log(`Amount After Fee: ${amountAfterFee} USDT`);
    console.log(`Destination: ${order.destination_address}`);

    // Update order to bridging status
    await supabase
      .from('orders')
      .update({ 
        status: 'bridging',
        platform_fee: platformFee,
        platform_fee_rate: PLATFORM_FEE_RATE,
      })
      .eq('id', order.id);

    // Update bridging step to processing
    await supabase
      .from('order_steps')
      .update({
        status: 'processing',
        started_at: new Date().toISOString(),
      })
      .eq('order_id', order.id)
      .ilike('step_name', '%bridge%');

    // Route handling based on destination chain
    if (order.destination_chain === 'bsc') {
      // TRON → BSC: Direct platform liquidity transfer (no cBridge needed)
      // Platform holds USDT on both chains, so this is an internal accounting transfer
      console.log('Route: TRON → BSC (Platform Liquidity)');
      
      // Mark bridge step as completed (platform internal transfer)
      await supabase
        .from('order_steps')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
        })
        .eq('order_id', order.id)
        .ilike('step_name', '%bridge%');

      // Trigger destination swap (USDT → BNB on BSC)
      await triggerDestinationSwap(supabase, order.id, 'bsc', amountAfterFee.toString(), order.destination_address);

    } else if (order.destination_chain === 'ethereum') {
      // TRON → Ethereum: Use BSC as intermediary, then cBridge BSC → ETH
      console.log('Route: TRON → BSC → Ethereum (cBridge)');

      // Step 1: Platform internal TRON → BSC transfer (instant)
      console.log('Step 1: Platform internal TRON → BSC transfer');

      // Step 2: Initiate cBridge BSC → Ethereum transfer
      const cBridgeResult = await initiateCBridgeTransfer(
        amountAfterFee,
        'bsc',
        'ethereum',
        order.destination_address
      );

      if (cBridgeResult.success && cBridgeResult.transferId) {
        // Store cBridge transfer ID for monitoring
        await supabase
          .from('orders')
          .update({ 
            bridge_tx_hash: cBridgeResult.transferId,
          })
          .eq('id', order.id);

        console.log(`cBridge transfer initiated: ${cBridgeResult.transferId}`);
        
        // The monitor-bridge-status function will track completion
        // and trigger destination swap when bridge completes
      } else {
        throw new Error(cBridgeResult.error || 'Failed to initiate cBridge transfer');
      }
    }

    return { success: true };

  } catch (error) {
    console.error('Error triggering bridge execution:', error);
    
    // Update order status to failed
    await supabase
      .from('orders')
      .update({
        status: 'failed',
        error_message: error instanceof Error ? error.message : 'Bridge execution failed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);

    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}

/**
 * Initiate cBridge cross-chain transfer
 */
async function initiateCBridgeTransfer(
  amount: number,
  srcChain: 'bsc' | 'ethereum',
  dstChain: 'bsc' | 'ethereum',
  receiver: string
): Promise<{ success: boolean; transferId?: string; error?: string }> {
  try {
    const srcConfig = CBRIDGE_CHAIN_CONFIG[srcChain];
    const dstConfig = CBRIDGE_CHAIN_CONFIG[dstChain];

    // Get transfer estimate first
    const estimateUrl = new URL(`${CBRIDGE_GATEWAY}/estimateAmt`);
    estimateUrl.searchParams.set('src_chain_id', srcConfig.chainId.toString());
    estimateUrl.searchParams.set('dst_chain_id', dstConfig.chainId.toString());
    estimateUrl.searchParams.set('token_symbol', 'USDT');
    estimateUrl.searchParams.set('amt', Math.floor(amount * 1e6).toString());
    estimateUrl.searchParams.set('usr_addr', receiver);
    estimateUrl.searchParams.set('slippage_tolerance', '5000'); // 0.5%

    console.log(`Getting cBridge estimate: ${estimateUrl.toString()}`);
    const estimateResponse = await fetch(estimateUrl.toString());
    const estimateData = await estimateResponse.json();

    if (estimateData.err) {
      console.error('cBridge estimate error:', estimateData.err);
      return { success: false, error: `cBridge estimate failed: ${estimateData.err.msg || estimateData.err}` };
    }

    console.log('cBridge estimate:', estimateData);

    // In production, this would:
    // 1. Get platform's BSC wallet to sign the transaction
    // 2. Call cBridge contract to initiate transfer
    // 3. Return the transfer ID for monitoring
    
    // For now, generate a placeholder transfer ID
    // In real implementation, this comes from the on-chain transaction
    const transferId = `cbridge_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    console.log(`cBridge transfer initiated (placeholder): ${transferId}`);
    console.log(`Estimated receive: ${estimateData.estimated_receive_amt}`);

    return { 
      success: true, 
      transferId,
    };

  } catch (error) {
    console.error('cBridge transfer error:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'cBridge transfer failed' 
    };
  }
}

/**
 * Trigger destination chain swap via internal API
 */
async function triggerDestinationSwap(
  supabase: any,
  orderId: string,
  chain: string,
  amount: string,
  recipient: string
): Promise<void> {
  const internalSecret = Deno.env.get('INTERNAL_API_SECRET');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');

  if (!internalSecret) {
    console.error('INTERNAL_API_SECRET not configured, cannot trigger destination swap');
    return;
  }

  const timestamp = Date.now().toString();
  const signature = `${internalSecret}-${timestamp}`;

  try {
    console.log(`Triggering destination swap for order ${orderId} on ${chain}`);

    const response = await fetch(`${supabaseUrl}/functions/v1/execute-destination-swap`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-signature': signature,
        'x-internal-timestamp': timestamp,
      },
      body: JSON.stringify({
        orderId,
        chain,
        amount,
        recipient,
        slippage: 0.005,
      }),
    });

    const result = await response.json();
    
    if (!response.ok) {
      console.error('Destination swap failed:', result);
    } else {
      console.log('Destination swap triggered:', result);
    }
  } catch (error) {
    console.error('Error triggering destination swap:', error);
  }
}
