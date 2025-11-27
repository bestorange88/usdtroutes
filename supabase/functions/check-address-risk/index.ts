import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Validation helpers
function isValidWalletAddress(address: string): boolean {
  // ETH/BSC address
  if (/^0x[a-fA-F0-9]{40}$/.test(address)) return true;
  // TRON address
  if (/^T[a-zA-Z0-9]{33}$/.test(address)) return true;
  return false;
}

interface RiskCheckResult {
  level: 'safe' | 'low' | 'medium' | 'high' | 'blocked';
  score: number;
  reasons: string[];
  source: string;
  lastChecked: string;
}

// Known OFAC sanctioned addresses (Tornado Cash and related)
const OFAC_BLOCKED_ADDRESSES = [
  '0x8589427373d6d84e98730d7795d8f6f8731fda16',
  '0xd90e2f925da726b50c4ed8d0fb90ad053324f31b',
  '0x722122df12d4e14e13ac3b6895a86e84145b6967',
  '0xdd4c48c0b24039969fc16d1cdf626eab821d3384',
  '0xd4b88df4d29f5cedd6857912842cff3b20c8cfa3',
  '0x910cbd523d972eb0a6f4cae4618ad62622b39dbf',
  '0xa160cdab225685da1d56aa342ad8841c3b53f291',
  '0xfd8610d20aa15b7b2e3be39b396a1bc3516c7144',
  '0xf60dd140cff0706bae9cd734ac3ae76ad9ebc32a',
  '0x22aaa7720ddd5388a3c0a3333430953c68f1849b',
  '0xba214c1c1928a32bffe790263e38b4af9bfcd659',
  '0xb1c8094b234dce6e03f10a5b673c1d8c69739a00',
  '0x527653ea119f3e6a1f5bd18fbf4714081d7b31ce',
  '0x58e8dcc13be9780fc42e8723d8ead4cf46943df2',
  '0xd691f27f38b395864ea86cfc7253969b409c362d',
  '0xaeaac358560e11f52454d997aaff2c5731b6f8a6',
  '0x1356c899d8c9467c7f71c195612f8a395abf2f0a',
  '0xa60c772958a3ed56c1f15dd055ba37ac8e523a0d',
  '0x169ad27a470d064dede56a2d3ff727986b15d52b',
  '0x0836222f2b2b24a3f36f98668ed8f0b38d1a872f',
  '0x178169b423a011fff22b9e3f3abea13414ddd0f1',
  '0x610b717796ad172b316836ac95a2ffad065ceab4',
  '0xbb93e510bbcd0b7beb5a853875f9ec60275cf498',
];

// GoPlus Security API for real risk detection
async function checkWithGoPlus(address: string): Promise<{ isRisky: boolean; reasons: string[]; score: number }> {
  try {
    // GoPlus address security API - checks multiple chains
    const chains = ['1', '56', '137']; // ETH, BSC, Polygon
    const allReasons: string[] = [];
    let maxScore = 0;

    for (const chainId of chains) {
      const url = `https://api.gopluslabs.io/api/v1/address_security/${address}?chain_id=${chainId}`;
      console.log(`Checking GoPlus API for chain ${chainId}`);
      
      const response = await fetch(url);
      if (!response.ok) {
        console.log(`GoPlus API response not ok for chain ${chainId}: ${response.status}`);
        continue;
      }

      const data = await response.json();

      if (data.result && Object.keys(data.result).length > 0) {
        const result = data.result;
        
        // Check various risk indicators
        if (result.blacklist_doubt === '1') {
          allReasons.push('Address is on blacklist doubt');
          maxScore = Math.max(maxScore, 70);
        }
        if (result.honeypot_related_address === '1') {
          allReasons.push('Associated with honeypot scams');
          maxScore = Math.max(maxScore, 80);
        }
        if (result.phishing_activities === '1') {
          allReasons.push('Involved in phishing activities');
          maxScore = Math.max(maxScore, 90);
        }
        if (result.stealing_attack === '1') {
          allReasons.push('Associated with stealing attacks');
          maxScore = Math.max(maxScore, 95);
        }
        if (result.fake_kyc === '1') {
          allReasons.push('Fake KYC detected');
          maxScore = Math.max(maxScore, 60);
        }
        if (result.malicious_mining_activities === '1') {
          allReasons.push('Malicious mining activities');
          maxScore = Math.max(maxScore, 70);
        }
        if (result.darkweb_transactions === '1') {
          allReasons.push('Darkweb transaction history');
          maxScore = Math.max(maxScore, 85);
        }
        if (result.cybercrime === '1') {
          allReasons.push('Associated with cybercrime');
          maxScore = Math.max(maxScore, 90);
        }
        if (result.money_laundering === '1') {
          allReasons.push('Money laundering indicators');
          maxScore = Math.max(maxScore, 95);
        }
        if (result.financial_crime === '1') {
          allReasons.push('Financial crime indicators');
          maxScore = Math.max(maxScore, 90);
        }
        if (result.blackmail_activities === '1') {
          allReasons.push('Blackmail activities detected');
          maxScore = Math.max(maxScore, 85);
        }
        if (result.sanctioned === '1') {
          allReasons.push('Address is sanctioned');
          maxScore = Math.max(maxScore, 100);
        }
        if (result.mixer === '1') {
          allReasons.push('Mixer/tumbler address');
          maxScore = Math.max(maxScore, 80);
        }
        if (result.number_of_malicious_contracts_created && parseInt(result.number_of_malicious_contracts_created) > 0) {
          allReasons.push(`Created ${result.number_of_malicious_contracts_created} malicious contracts`);
          maxScore = Math.max(maxScore, 75);
        }
      }
    }

    // Remove duplicates
    const uniqueReasons = [...new Set(allReasons)];
    
    return {
      isRisky: maxScore > 0,
      reasons: uniqueReasons,
      score: maxScore
    };
  } catch (error) {
    console.error('GoPlus API error:', error);
    return { isRisky: false, reasons: [], score: 0 };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { address } = await req.json();
    
    // Validate address is provided
    if (!address || typeof address !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Address is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate address format
    if (!isValidWalletAddress(address)) {
      return new Response(
        JSON.stringify({ error: 'Invalid wallet address format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const normalizedAddress = address.toLowerCase();
    console.log(`Checking risk for address: ${normalizedAddress}`);
    
    // Create Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check cache first (valid for 1 hour)
    const { data: cached } = await supabase
      .from('address_risk_cache')
      .select('*')
      .eq('address', normalizedAddress)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (cached) {
      console.log(`Cache hit for address: ${normalizedAddress}, level: ${cached.risk_level}`);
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

    let result: RiskCheckResult;

    // Step 1: Check against OFAC sanctioned addresses
    if (OFAC_BLOCKED_ADDRESSES.some(blocked => normalizedAddress === blocked.toLowerCase())) {
      console.log(`OFAC blocked address detected: ${normalizedAddress}`);
      result = {
        level: 'blocked',
        score: 100,
        reasons: [
          'Address is on OFAC sanctions list',
          'Associated with Tornado Cash or sanctioned entity',
        ],
        source: 'OFAC Sanctions List',
        lastChecked: new Date().toISOString(),
      };
    } else {
      // Step 2: Check with GoPlus Security API
      console.log(`Checking GoPlus API for: ${normalizedAddress}`);
      const goPlusResult = await checkWithGoPlus(normalizedAddress);
      
      if (goPlusResult.isRisky) {
        console.log(`GoPlus detected risk: score=${goPlusResult.score}, reasons=${goPlusResult.reasons.join(', ')}`);
        
        // Determine risk level based on score
        let level: RiskCheckResult['level'];
        if (goPlusResult.score >= 95) {
          level = 'blocked';
        } else if (goPlusResult.score >= 80) {
          level = 'high';
        } else if (goPlusResult.score >= 50) {
          level = 'medium';
        } else {
          level = 'low';
        }

        result = {
          level,
          score: goPlusResult.score,
          reasons: goPlusResult.reasons,
          source: 'GoPlus Security',
          lastChecked: new Date().toISOString(),
        };
      } else {
        // Address is safe
        console.log(`Address ${normalizedAddress} is safe`);
        result = {
          level: 'safe',
          score: 0,
          reasons: [],
          source: 'GoPlus Security',
          lastChecked: new Date().toISOString(),
        };
      }
    }

    // Cache the result (1 hour expiry)
    await supabase
      .from('address_risk_cache')
      .upsert({
        address: normalizedAddress,
        risk_level: result.level,
        risk_score: result.score,
        reasons: result.reasons,
        source: result.source,
        checked_at: result.lastChecked,
        expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      }, { onConflict: 'address' });

    console.log(`Risk check completed for ${normalizedAddress}: ${result.level} (score: ${result.score})`);

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in check-address-risk:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
