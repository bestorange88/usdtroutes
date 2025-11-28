import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Private RPC providers (placeholders - replace with actual endpoints in production)
const PRIVATE_RPC_PROVIDERS = {
  auto: 'https://rpc.flashbots.net',
  flashbots: 'https://rpc.flashbots.net',
  mev_blocker: 'https://rpc.mevblocker.io',
};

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

      // In production, this would:
      // 1. Get the relayer wallet
      // 2. Construct the transaction
      // 3. Send via private RPC if enabled
      // For now, we simulate the process

      // Simulate sending (in production, this would use actual RPC)
      const simulatedTxHash = `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`;

      // Update status to sent
      await supabase
        .from('privacy_eth_transfers')
        .update({
          status: 'sent',
          tx_hash: simulatedTxHash,
        })
        .eq('id', transfer.id);

      return new Response(
        JSON.stringify({
          success: true,
          transfer: {
            id: transfer.id,
            recipient,
            amountEth: amount.toString(),
            txHash: simulatedTxHash,
            status: 'sent',
            viaPrivateRelay: usePrivateRelay,
            provider: usePrivateRelay ? provider : null,
          },
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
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
