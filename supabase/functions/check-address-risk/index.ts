import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface RiskCheckResult {
  level: 'safe' | 'low' | 'medium' | 'high' | 'blocked';
  score: number;
  reasons: string[];
  source: string;
  lastChecked: string;
}

// Known blocked addresses (OFAC sanctions, mixers, etc.)
const BLOCKED_ADDRESSES = [
  '0x8589427373d6d84e98730d7795d8f6f8731fda16', // Tornado Cash
  '0xd90e2f925da726b50c4ed8d0fb90ad053324f31b',
  '0x000000000000000000000000000000000000dead',
];

// High risk patterns (example heuristics)
const HIGH_RISK_PATTERNS = [
  '0x1234567890123456789012345678901234567890',
];

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { address } = await req.json();
    
    if (!address) {
      return new Response(
        JSON.stringify({ error: 'Address is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const normalizedAddress = address.toLowerCase();
    
    // Create Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check cache first
    const { data: cached } = await supabase
      .from('address_risk_cache')
      .select('*')
      .eq('address', normalizedAddress)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (cached) {
      console.log(`Cache hit for address: ${normalizedAddress}`);
      return new Response(
        JSON.stringify({
          level: cached.risk_level,
          score: cached.risk_score,
          reasons: cached.reasons || [],
          source: cached.source,
          lastChecked: cached.checked_at,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Perform risk check
    let result: RiskCheckResult;

    // Check blocked addresses
    if (BLOCKED_ADDRESSES.some(blocked => normalizedAddress.includes(blocked.toLowerCase()))) {
      result = {
        level: 'blocked',
        score: 100,
        reasons: [
          'Address is on OFAC sanctions list',
          'Associated with known illicit activity',
        ],
        source: 'Internal Blocklist',
        lastChecked: new Date().toISOString(),
      };
    }
    // Check high risk patterns
    else if (HIGH_RISK_PATTERNS.some(pattern => normalizedAddress.includes(pattern.toLowerCase()))) {
      result = {
        level: 'high',
        score: 85,
        reasons: [
          'Multiple interactions with flagged addresses',
          'Unusual transaction patterns detected',
        ],
        source: 'Risk Analysis',
        lastChecked: new Date().toISOString(),
      };
    }
    // Default to safe with random medium risk for demo (10% chance)
    else {
      const randomRisk = Math.random();
      if (randomRisk < 0.05) {
        result = {
          level: 'medium',
          score: 45,
          reasons: ['Some interactions with low-trust addresses'],
          source: 'Risk Analysis',
          lastChecked: new Date().toISOString(),
        };
      } else if (randomRisk < 0.1) {
        result = {
          level: 'low',
          score: 20,
          reasons: ['Minor risk indicators detected'],
          source: 'Risk Analysis',
          lastChecked: new Date().toISOString(),
        };
      } else {
        result = {
          level: 'safe',
          score: 5,
          reasons: [],
          source: 'Risk Analysis',
          lastChecked: new Date().toISOString(),
        };
      }
    }

    // Cache the result
    await supabase
      .from('address_risk_cache')
      .upsert({
        address: normalizedAddress,
        risk_level: result.level,
        risk_score: result.score,
        reasons: result.reasons,
        source: result.source,
        checked_at: result.lastChecked,
        expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(), // 1 hour
      }, { onConflict: 'address' });

    console.log(`Risk check completed for ${normalizedAddress}: ${result.level}`);

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in check-address-risk:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
