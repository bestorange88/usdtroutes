import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { ethers } from "https://esm.sh/ethers@6.9.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Private RPC providers for MEV protection
const PRIVATE_RPC_PROVIDERS: Record<string, string> = {
  auto: 'https://rpc.flashbots.net',
  flashbots: 'https://rpc.flashbots.net',
  mev_blocker: 'https://rpc.mevblocker.io',
};

// Public RPC for gas estimation (don't use private RPC for read operations)
const PUBLIC_ETH_RPC = 'https://eth.llamarpc.com';

interface PrivacySettings {
  enabled: boolean;
  provider: 'auto' | 'flashbots' | 'mev_blocker';
  maxGasIncreasePercent: number;
}

interface EthTransferRequest {
  walletAddress: string;
  recipient: string;
  amountEth: string;
  note?: string;
}

// Validate ETH address
function isValidEthAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

// Send ETH via private RPC
async function sendPrivateTransaction(
  recipient: string,
  amountEth: string,
  provider: string,
  maxGasIncreasePercent: number
): Promise<{ txHash: string; success: boolean; error?: string }> {
  const relayerPrivateKey = Deno.env.get('RELAYER_PRIVATE_KEY');
  
  if (!relayerPrivateKey) {
    console.error('RELAYER_PRIVATE_KEY not configured');
    return { txHash: '', success: false, error: 'Relayer not configured' };
  }

  try {
    // Use public RPC for gas estimation
    const publicProvider = new ethers.JsonRpcProvider(PUBLIC_ETH_RPC);
    
    // Get private RPC URL
    const privateRpcUrl = PRIVATE_RPC_PROVIDERS[provider] || PRIVATE_RPC_PROVIDERS.auto;
    const privateProvider = new ethers.JsonRpcProvider(privateRpcUrl);
    
    // Create wallet
    const wallet = new ethers.Wallet(relayerPrivateKey);
    const walletWithPublicProvider = wallet.connect(publicProvider);
    const walletWithPrivateProvider = wallet.connect(privateProvider);
    
    console.log(`Sending private transaction from ${wallet.address} to ${recipient}`);
    console.log(`Amount: ${amountEth} ETH, Provider: ${provider}, RPC: ${privateRpcUrl}`);
    
    // Get current gas price from public RPC
    const feeData = await publicProvider.getFeeData();
    const baseGasPrice = feeData.gasPrice || ethers.parseUnits('20', 'gwei');
    
    // Apply max gas increase
    const multiplier = BigInt(100 + maxGasIncreasePercent);
    const adjustedGasPrice = (baseGasPrice * multiplier) / BigInt(100);
    
    console.log(`Base gas price: ${ethers.formatUnits(baseGasPrice, 'gwei')} gwei`);
    console.log(`Adjusted gas price (${maxGasIncreasePercent}% increase): ${ethers.formatUnits(adjustedGasPrice, 'gwei')} gwei`);
    
    // Get nonce
    const nonce = await publicProvider.getTransactionCount(wallet.address);
    
    // Parse amount
    const amountWei = ethers.parseEther(amountEth);
    
    // Check balance
    const balance = await publicProvider.getBalance(wallet.address);
    const estimatedGas = BigInt(21000); // Standard ETH transfer gas
    const totalCost = amountWei + (estimatedGas * adjustedGasPrice);
    
    if (balance < totalCost) {
      console.error(`Insufficient balance. Have: ${ethers.formatEther(balance)} ETH, Need: ${ethers.formatEther(totalCost)} ETH`);
      return { 
        txHash: '', 
        success: false, 
        error: `Insufficient relayer balance. Need ${ethers.formatEther(totalCost)} ETH` 
      };
    }
    
    // Build transaction
    const tx = {
      to: recipient,
      value: amountWei,
      gasLimit: estimatedGas,
      gasPrice: adjustedGasPrice,
      nonce: nonce,
      chainId: 1, // Ethereum mainnet
    };
    
    console.log('Transaction built:', {
      to: tx.to,
      value: ethers.formatEther(tx.value),
      gasLimit: tx.gasLimit.toString(),
      gasPrice: ethers.formatUnits(tx.gasPrice, 'gwei'),
      nonce: tx.nonce,
    });
    
    // Sign and send via private RPC
    const signedTx = await walletWithPublicProvider.signTransaction(tx);
    console.log('Transaction signed, sending via private RPC...');
    
    // Send raw transaction to private RPC
    const txHash = await privateProvider.send('eth_sendRawTransaction', [signedTx]);
    
    console.log(`Transaction sent successfully! Hash: ${txHash}`);
    
    return { txHash, success: true };
    
  } catch (error) {
    console.error('Error sending private transaction:', error);
    return { 
      txHash: '', 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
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
    const pathParts = url.pathname.split('/').filter(Boolean);
    const action = pathParts[pathParts.length - 1];

    // GET /privacy-api/settings?walletAddress=0x...
    if (req.method === 'GET' && action === 'settings') {
      const walletAddress = url.searchParams.get('walletAddress');
      
      if (!walletAddress) {
        return new Response(
          JSON.stringify({ 
            enabled: false, 
            provider: 'auto', 
            maxGasIncreasePercent: 10 
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data, error } = await supabase
        .from('privacy_settings')
        .select('*')
        .eq('wallet_address', walletAddress.toLowerCase())
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        return new Response(
          JSON.stringify({
            enabled: false,
            provider: 'auto',
            maxGasIncreasePercent: 10,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          enabled: data.enabled,
          provider: data.provider,
          maxGasIncreasePercent: data.max_gas_increase_percent,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // POST /privacy-api/settings
    if (req.method === 'POST' && action === 'settings') {
      const body = await req.json();
      const { walletAddress, enabled, provider, maxGasIncreasePercent } = body;

      if (!walletAddress || !isValidEthAddress(walletAddress)) {
        return new Response(
          JSON.stringify({ error: 'Invalid wallet address' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data, error } = await supabase
        .from('privacy_settings')
        .upsert({
          wallet_address: walletAddress.toLowerCase(),
          enabled: enabled ?? false,
          provider: provider ?? 'auto',
          max_gas_increase_percent: maxGasIncreasePercent ?? 10,
        }, { onConflict: 'wallet_address' })
        .select()
        .single();

      if (error) throw error;

      console.log(`Privacy settings updated for ${walletAddress}: enabled=${enabled}, provider=${provider}`);

      return new Response(
        JSON.stringify({
          success: true,
          settings: {
            enabled: data.enabled,
            provider: data.provider,
            maxGasIncreasePercent: data.max_gas_increase_percent,
          },
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // POST /privacy-api/eth-transfer
    if (req.method === 'POST' && action === 'eth-transfer') {
      const body: EthTransferRequest = await req.json();
      const { walletAddress, recipient, amountEth, note } = body;

      // Validate
      if (!walletAddress || !isValidEthAddress(walletAddress)) {
        return new Response(
          JSON.stringify({ error: 'Invalid wallet address' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (!recipient || !isValidEthAddress(recipient)) {
        return new Response(
          JSON.stringify({ error: 'Invalid recipient address' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const amount = parseFloat(amountEth);
      if (isNaN(amount) || amount <= 0) {
        return new Response(
          JSON.stringify({ error: 'Invalid amount' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Get user's privacy settings
      const { data: settings } = await supabase
        .from('privacy_settings')
        .select('*')
        .eq('wallet_address', walletAddress.toLowerCase())
        .maybeSingle();

      const usePrivateRelay = settings?.enabled ?? false;
      const provider = settings?.provider ?? 'auto';
      const maxGasIncreasePercent = settings?.max_gas_increase_percent ?? 10;

      // Create transfer record
      const { data: transfer, error: insertError } = await supabase
        .from('privacy_eth_transfers')
        .insert({
          wallet_address: walletAddress.toLowerCase(),
          recipient: recipient.toLowerCase(),
          amount_eth: amount,
          note: note || null,
          status: 'pending',
          via_private_relay: usePrivateRelay,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      console.log(`Privacy ETH transfer created: ${transfer.id}, amount=${amount} ETH, to=${recipient}, private=${usePrivateRelay}`);

      // Send the transaction
      let txResult: { txHash: string; success: boolean; error?: string };

      if (usePrivateRelay) {
        // Send via private RPC (Flashbots/MEV Blocker)
        console.log('Sending via private relay...');
        txResult = await sendPrivateTransaction(recipient, amountEth, provider, maxGasIncreasePercent);
      } else {
        // Send via public RPC (still from relayer wallet)
        console.log('Sending via public RPC...');
        txResult = await sendPrivateTransaction(recipient, amountEth, 'public', maxGasIncreasePercent);
      }

      // Update transfer status
      if (txResult.success) {
        await supabase
          .from('privacy_eth_transfers')
          .update({
            status: 'sent',
            tx_hash: txResult.txHash,
          })
          .eq('id', transfer.id);

        return new Response(
          JSON.stringify({
            success: true,
            transfer: {
              id: transfer.id,
              recipient,
              amountEth: amount.toString(),
              txHash: txResult.txHash,
              status: 'sent',
              viaPrivateRelay: usePrivateRelay,
              provider: usePrivateRelay ? provider : null,
            },
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } else {
        await supabase
          .from('privacy_eth_transfers')
          .update({
            status: 'failed',
            error_message: txResult.error,
          })
          .eq('id', transfer.id);

        return new Response(
          JSON.stringify({
            success: false,
            error: txResult.error,
            transfer: {
              id: transfer.id,
              status: 'failed',
            },
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // GET /privacy-api/history?walletAddress=0x...
    if (req.method === 'GET' && action === 'history') {
      const walletAddress = url.searchParams.get('walletAddress');
      const page = parseInt(url.searchParams.get('page') || '1');
      const pageSize = parseInt(url.searchParams.get('pageSize') || '20');

      let query = supabase
        .from('privacy_eth_transfers')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      if (walletAddress) {
        query = query.eq('wallet_address', walletAddress.toLowerCase());
      }

      const { data, error, count } = await query;

      if (error) throw error;

      const transfers = (data || []).map(t => ({
        id: t.id,
        createdAt: t.created_at,
        recipient: t.recipient,
        amountEth: t.amount_eth.toString(),
        txHash: t.tx_hash,
        status: t.status,
        viaPrivateRelay: t.via_private_relay,
        note: t.note,
        errorMessage: t.error_message,
      }));

      return new Response(
        JSON.stringify({
          transfers,
          total: count || 0,
          page,
          pageSize,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // GET /privacy-api/providers - List available providers
    if (req.method === 'GET' && action === 'providers') {
      return new Response(
        JSON.stringify({
          providers: [
            { id: 'auto', name: 'Auto Select', description: 'Automatically select the best provider' },
            { id: 'flashbots', name: 'Flashbots Protect', description: 'Flashbots private transaction relay' },
            { id: 'mev_blocker', name: 'MEV Blocker', description: 'MEV Blocker by CoW Protocol' },
          ],
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // GET /privacy-api/relayer-info - Get relayer wallet info (for debugging)
    if (req.method === 'GET' && action === 'relayer-info') {
      const relayerPrivateKey = Deno.env.get('RELAYER_PRIVATE_KEY');
      
      if (!relayerPrivateKey) {
        return new Response(
          JSON.stringify({ configured: false }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      try {
        const wallet = new ethers.Wallet(relayerPrivateKey);
        const provider = new ethers.JsonRpcProvider(PUBLIC_ETH_RPC);
        const balance = await provider.getBalance(wallet.address);
        
        return new Response(
          JSON.stringify({
            configured: true,
            address: wallet.address,
            balance: ethers.formatEther(balance),
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } catch (error) {
        return new Response(
          JSON.stringify({ configured: false, error: 'Invalid private key' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    return new Response(
      JSON.stringify({ error: 'Not found' }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Privacy API error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
