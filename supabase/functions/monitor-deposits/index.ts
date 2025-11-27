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

/**
 * Trigger bridge execution for a matched order
 */
async function triggerBridgeExecution(
  supabase: any,
  order: PendingOrder,
  transfer: TRC20Transfer
): Promise<{ success: boolean; error?: string }> {
  try {
    // Update order to bridging status
    await supabase
      .from('orders')
      .update({ status: 'bridging' })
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

    // In production, this would:
    // 1. Move funds from platform's TRON wallet to platform's BSC wallet (internal transfer)
    // 2. Call cBridge SDK to initiate the BSC -> ETH bridge
    // 3. Monitor the bridge transfer status
    
    // For now, we'll simulate by calling the execute-bridge function
    console.log(`Bridge execution triggered for order ${order.id}`);
    console.log(`Route: TRON -> ${order.destination_chain}`);
    console.log(`Amount: ${order.amount} USDT`);
    console.log(`Destination: ${order.destination_address}`);

    // Log the bridge initiation
    const bridgeLog = {
      orderId: order.id,
      depositTxHash: transfer.transaction_id,
      depositAmount: parseFloat(transfer.value) / 1e6,
      depositFrom: transfer.from,
      destinationChain: order.destination_chain,
      destinationAddress: order.destination_address,
      destinationToken: order.destination_token,
      timestamp: new Date().toISOString(),
    };

    console.log('Bridge initiation details:', JSON.stringify(bridgeLog, null, 2));

    // In production implementation:
    // - Use cBridge SDK to create transfer
    // - Store cBridge transfer ID in order
    // - Set up monitoring for bridge completion

    return { success: true };

  } catch (error) {
    console.error('Error triggering bridge execution:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}
