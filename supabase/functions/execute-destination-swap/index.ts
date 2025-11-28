import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createWalletClient, http, parseUnits, formatUnits, createPublicClient } from "https://esm.sh/viem@2.40.3";
import { mainnet, bsc } from "https://esm.sh/viem@2.40.3/chains";
import { privateKeyToAccount } from "https://esm.sh/viem@2.40.3/accounts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-internal-signature, x-internal-timestamp',
};

// Contract addresses
const CONTRACT_ADDRESSES = {
  ethereum: {
    ethRouter: '0x3ef6404dbf6f536329ea500b7d0ef5524e390027' as `0x${string}`,
    usdc: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' as `0x${string}`,
  },
  bsc: {
    bscRouter: '0x3ef6404dbf6f536329ea500b7d0ef5524e390027' as `0x${string}`,
    usdt: '0x55d398326f99059fF775485246999027B3197955' as `0x${string}`,
  },
};

// EthRouter ABI (swapUsdcToEthAndSend)
const ETH_ROUTER_ABI = [
  {
    inputs: [
      { name: 'recipient', type: 'address' },
      { name: 'amountIn', type: 'uint256' },
      { name: 'amountOutMin', type: 'uint256' },
      { name: 'poolFee', type: 'uint24' },
    ],
    name: 'swapUsdcToEthAndSend',
    outputs: [{ name: 'ethOut', type: 'uint256' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

// BscRouter ABI (swapUsdtToBnbAndSend)
const BSC_ROUTER_ABI = [
  {
    inputs: [
      { name: 'recipient', type: 'address' },
      { name: 'amountIn', type: 'uint256' },
      { name: 'amountOutMin', type: 'uint256' },
    ],
    name: 'swapUsdtToBnbAndSend',
    outputs: [{ name: 'bnbOut', type: 'uint256' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

// ERC20 ABI for approve and balanceOf
const ERC20_ABI = [
  {
    inputs: [{ name: 'owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'approve',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

// Verify internal request
function verifyInternalRequest(req: Request): boolean {
  const signature = req.headers.get('x-internal-signature');
  const timestamp = req.headers.get('x-internal-timestamp');
  const expectedSecret = Deno.env.get('INTERNAL_API_SECRET');
  
  if (!expectedSecret) {
    console.warn('INTERNAL_API_SECRET not configured');
    return false;
  }
  
  if (!signature || !timestamp) return false;
  
  const timestampNum = parseInt(timestamp);
  const now = Date.now();
  if (isNaN(timestampNum) || Math.abs(now - timestampNum) > 5 * 60 * 1000) {
    return false;
  }
  
  return signature === `${expectedSecret}-${timestamp}`;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Verify internal request
  if (!verifyInternalRequest(req)) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const relayerPrivateKey = Deno.env.get('RELAYER_PRIVATE_KEY');
  const supabase = createClient(supabaseUrl, supabaseKey);

  if (!relayerPrivateKey) {
    console.error('RELAYER_PRIVATE_KEY not configured');
    return new Response(
      JSON.stringify({ error: 'Relayer not configured' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = await req.json();
    const { orderId, chain, amount, recipient, slippage = 0.005 } = body;

    console.log(`Executing destination swap for order ${orderId}`);
    console.log(`Chain: ${chain}, Amount: ${amount}, Recipient: ${recipient}`);

    // Validate inputs
    if (!orderId || !chain || !amount || !recipient) {
      return new Response(
        JSON.stringify({ error: 'Missing required parameters' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get order from database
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

    // Update order status to swapping
    await supabase
      .from('orders')
      .update({ status: 'swapping' })
      .eq('id', orderId);

    let txHash: string;
    let outputAmount: string;

    if (chain === 'ethereum') {
      const result = await executeEthereumSwap(
        relayerPrivateKey,
        recipient as `0x${string}`,
        amount,
        slippage
      );
      txHash = result.txHash;
      outputAmount = result.outputAmount;
    } else if (chain === 'bsc') {
      const result = await executeBscSwap(
        relayerPrivateKey,
        recipient as `0x${string}`,
        amount,
        slippage
      );
      txHash = result.txHash;
      outputAmount = result.outputAmount;
    } else {
      throw new Error(`Unsupported chain: ${chain}`);
    }

    // Update order with swap tx hash and completed status
    await supabase
      .from('orders')
      .update({
        status: 'completed',
        swap_tx_hash: txHash,
        final_tx_hash: txHash,
        actual_output: parseFloat(outputAmount),
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId);

    // Update order step
    await supabase
      .from('order_steps')
      .update({
        status: 'completed',
        tx_hash: txHash,
        completed_at: new Date().toISOString(),
      })
      .eq('order_id', orderId)
      .ilike('step_name', '%swap%');

    console.log(`Swap completed for order ${orderId}: ${txHash}`);

    return new Response(
      JSON.stringify({
        success: true,
        orderId,
        txHash,
        outputAmount,
        chain,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Swap execution error:', error);
    
    // Update order status to failed
    try {
      const body = await req.json().catch(() => ({}));
      if (body.orderId) {
        await supabase
          .from('orders')
          .update({
            status: 'failed',
            error_message: error instanceof Error ? error.message : 'Swap execution failed',
            updated_at: new Date().toISOString(),
          })
          .eq('id', body.orderId);
      }
    } catch (e) {
      console.error('Failed to update order status:', e);
    }

    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Swap execution failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

/**
 * Execute USDC → ETH swap on Ethereum via EthRouter
 */
async function executeEthereumSwap(
  privateKey: string,
  recipient: `0x${string}`,
  amountUsdc: string,
  slippage: number
): Promise<{ txHash: string; outputAmount: string }> {
  console.log(`Executing Ethereum swap: ${amountUsdc} USDC to ETH for ${recipient}`);

  const account = privateKeyToAccount(privateKey as `0x${string}`);
  
  const publicClient = createPublicClient({
    chain: mainnet,
    transport: http('https://eth.llamarpc.com'),
  });

  const walletClient = createWalletClient({
    account,
    chain: mainnet,
    transport: http('https://eth.llamarpc.com'),
  });

  // Convert amount to wei (USDC has 6 decimals)
  const amountIn = parseUnits(amountUsdc, 6);
  
  // Calculate minimum output with slippage (rough estimate)
  // In production, get price from oracle or DEX quote
  const ethPrice = 3500; // Example ETH price, should fetch from oracle
  const expectedEthOut = parseFloat(amountUsdc) / ethPrice;
  const amountOutMin = parseUnits((expectedEthOut * (1 - slippage)).toFixed(18), 18);

  // Pool fee: 0.3% = 3000
  const poolFee = 3000;

  // Check router contract has enough USDC
  const routerUsdcBalance = await publicClient.readContract({
    address: CONTRACT_ADDRESSES.ethereum.usdc,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [CONTRACT_ADDRESSES.ethereum.ethRouter],
  });

  console.log(`Router USDC balance: ${formatUnits(routerUsdcBalance, 6)}`);

  if (routerUsdcBalance < amountIn) {
    throw new Error(`Insufficient USDC in router: ${formatUnits(routerUsdcBalance, 6)} < ${amountUsdc}`);
  }

  // Execute swap
  const txHash = await walletClient.writeContract({
    address: CONTRACT_ADDRESSES.ethereum.ethRouter,
    abi: ETH_ROUTER_ABI,
    functionName: 'swapUsdcToEthAndSend',
    args: [recipient, amountIn, amountOutMin, poolFee],
  });

  console.log(`Ethereum swap tx submitted: ${txHash}`);

  // Wait for confirmation
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  
  if (receipt.status !== 'success') {
    throw new Error('Ethereum swap transaction failed');
  }

  console.log(`Ethereum swap confirmed in block ${receipt.blockNumber}`);

  return {
    txHash,
    outputAmount: expectedEthOut.toFixed(8),
  };
}

/**
 * Execute USDT → BNB swap on BSC via BscRouter
 */
async function executeBscSwap(
  privateKey: string,
  recipient: `0x${string}`,
  amountUsdt: string,
  slippage: number
): Promise<{ txHash: string; outputAmount: string }> {
  console.log(`Executing BSC swap: ${amountUsdt} USDT to BNB for ${recipient}`);

  const account = privateKeyToAccount(privateKey as `0x${string}`);
  
  const publicClient = createPublicClient({
    chain: bsc,
    transport: http('https://bsc-dataseed1.binance.org'),
  });

  const walletClient = createWalletClient({
    account,
    chain: bsc,
    transport: http('https://bsc-dataseed1.binance.org'),
  });

  // Convert amount to wei (BSC USDT has 18 decimals)
  const amountIn = parseUnits(amountUsdt, 18);
  
  // Calculate minimum output with slippage
  const bnbPrice = 600; // Example BNB price, should fetch from oracle
  const expectedBnbOut = parseFloat(amountUsdt) / bnbPrice;
  const amountOutMin = parseUnits((expectedBnbOut * (1 - slippage)).toFixed(18), 18);

  // Check router contract has enough USDT
  const routerUsdtBalance = await publicClient.readContract({
    address: CONTRACT_ADDRESSES.bsc.usdt,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [CONTRACT_ADDRESSES.bsc.bscRouter],
  });

  console.log(`Router USDT balance: ${formatUnits(routerUsdtBalance, 18)}`);

  if (routerUsdtBalance < amountIn) {
    throw new Error(`Insufficient USDT in router: ${formatUnits(routerUsdtBalance, 18)} < ${amountUsdt}`);
  }

  // Execute swap
  const txHash = await walletClient.writeContract({
    address: CONTRACT_ADDRESSES.bsc.bscRouter,
    abi: BSC_ROUTER_ABI,
    functionName: 'swapUsdtToBnbAndSend',
    args: [recipient, amountIn, amountOutMin],
  });

  console.log(`BSC swap tx submitted: ${txHash}`);

  // Wait for confirmation
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  
  if (receipt.status !== 'success') {
    throw new Error('BSC swap transaction failed');
  }

  console.log(`BSC swap confirmed in block ${receipt.blockNumber}`);

  return {
    txHash,
    outputAmount: expectedBnbOut.toFixed(8),
  };
}
