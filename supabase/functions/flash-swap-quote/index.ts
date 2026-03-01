import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Token addresses
const TOKENS = {
  ethereum: {
    USDC: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    WETH: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
    ETH: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE',
  },
  bsc: {
    USDT: '0x55d398326f99059fF775485246999027B3197955',
    WBNB: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
    BNB: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE',
  },
};

// Chain IDs
const CHAIN_IDS = {
  ethereum: 1,
  bsc: 56,
};

interface QuoteRequest {
  chain: 'ethereum' | 'bsc';
  fromToken: string;
  toToken: string;
  amount: string; // in wei/smallest unit
}

interface QuoteResponse {
  fromToken: string;
  toToken: string;
  fromAmount: string;
  toAmount: string;
  estimatedGas: string;
  priceImpact: string;
  exchangeRate: string;
  protocols: string[];
}

// Fetch quote from 1inch API
async function get1inchQuote(
  chainId: number,
  fromToken: string,
  toToken: string,
  amount: string
): Promise<QuoteResponse | null> {
  try {
    const apiKey = Deno.env.get('ONEINCH_API_KEY');
    if (!apiKey) {
      console.log('1inch API key not configured (ONEINCH_API_KEY), using fallback');
      return null;
    }

    const url = `https://api.1inch.dev/swap/v6.0/${chainId}/quote?src=${fromToken}&dst=${toToken}&amount=${amount}`;
    
    console.log(`Fetching 1inch quote: ${url}`);
    
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
    });

    if (!response.ok) {
      console.log(`1inch API returned ${response.status}, using fallback`);
      return null;
    }

    const data = await response.json();
    
    return {
      fromToken: data.srcToken?.symbol || fromToken,
      toToken: data.dstToken?.symbol || toToken,
      fromAmount: amount,
      toAmount: data.dstAmount || '0',
      estimatedGas: data.gas?.toString() || '150000',
      priceImpact: '0.5',
      exchangeRate: data.dstAmount ? (parseFloat(data.dstAmount) / parseFloat(amount)).toString() : '0',
      protocols: data.protocols?.flat()?.map((p: any) => p.name) || ['1inch'],
    };
  } catch (error) {
    console.error('1inch API error:', error);
    return null;
  }
}

// Fallback: Get price from CoinGecko
async function getCoinGeckoPrice(fromSymbol: string, toSymbol: string): Promise<number> {
  try {
    const coinIds: Record<string, string> = {
      'USDC': 'usd-coin',
      'USDT': 'tether',
      'ETH': 'ethereum',
      'BNB': 'binancecoin',
      'WETH': 'ethereum',
      'WBNB': 'binancecoin',
    };

    const fromId = coinIds[fromSymbol];
    const toId = coinIds[toSymbol];

    if (!fromId || !toId) {
      console.log(`Unknown token: ${fromSymbol} or ${toSymbol}`);
      return 0;
    }

    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${fromId},${toId}&vs_currencies=usd`;
    console.log(`Fetching CoinGecko price: ${url}`);
    
    const response = await fetch(url);
    
    if (!response.ok) {
      console.log(`CoinGecko API returned ${response.status}`);
      return 0;
    }

    const data = await response.json();
    
    const fromPrice = data[fromId]?.usd || 0;
    const toPrice = data[toId]?.usd || 0;

    if (fromPrice && toPrice) {
      return fromPrice / toPrice;
    }
    
    return 0;
  } catch (error) {
    console.error('CoinGecko API error:', error);
    return 0;
  }
}

// Calculate quote with fallback
async function getQuote(req: QuoteRequest): Promise<QuoteResponse> {
  const chainId = CHAIN_IDS[req.chain];
  
  let fromTokenAddress: string;
  let toTokenAddress: string;
  let fromSymbol: string;
  let toSymbol: string;

  if (req.chain === 'ethereum') {
    fromTokenAddress = TOKENS.ethereum.USDC;
    toTokenAddress = TOKENS.ethereum.WETH;
    fromSymbol = 'USDC';
    toSymbol = 'ETH';
  } else {
    fromTokenAddress = TOKENS.bsc.USDT;
    toTokenAddress = TOKENS.bsc.WBNB;
    fromSymbol = 'USDT';
    toSymbol = 'BNB';
  }

  // Try 1inch first
  const quote1inch = await get1inchQuote(chainId, fromTokenAddress, toTokenAddress, req.amount);
  
  if (quote1inch && quote1inch.toAmount !== '0') {
    return quote1inch;
  }

  // Fallback to CoinGecko price estimation
  console.log('Using CoinGecko fallback for price estimation');
  
  const exchangeRate = await getCoinGeckoPrice(fromSymbol, toSymbol);
  
  // Calculate output amount (accounting for 6 decimal USDC/USDT to 18 decimal ETH/BNB)
  const inputAmount = parseFloat(req.amount);
  let outputAmount: number;
  
  if (req.chain === 'ethereum') {
    // USDC has 6 decimals, ETH has 18 decimals
    const usdcAmount = inputAmount / 1e6;
    const ethAmount = usdcAmount * exchangeRate;
    outputAmount = ethAmount * 1e18;
  } else {
    // USDT (BSC) has 18 decimals, BNB has 18 decimals
    const usdtAmount = inputAmount / 1e18;
    const bnbAmount = usdtAmount * exchangeRate;
    outputAmount = bnbAmount * 1e18;
  }

  // Apply 0.3% DEX fee and 0.5% slippage
  const afterFees = outputAmount * 0.992;

  return {
    fromToken: fromSymbol,
    toToken: toSymbol,
    fromAmount: req.amount,
    toAmount: Math.floor(afterFees).toString(),
    estimatedGas: req.chain === 'ethereum' ? '180000' : '150000',
    priceImpact: '0.5',
    exchangeRate: exchangeRate.toString(),
    protocols: [req.chain === 'ethereum' ? 'Uniswap V3' : 'PancakeSwap'],
  };
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const path = url.pathname.split('/').pop();

    if (req.method === 'GET' && path === 'prices') {
      // Get current ETH and BNB prices
      const ethRate = await getCoinGeckoPrice('USDC', 'ETH');
      const bnbRate = await getCoinGeckoPrice('USDT', 'BNB');

      return new Response(JSON.stringify({
        success: true,
        prices: {
          'USDC/ETH': ethRate,
          'USDT/BNB': bnbRate,
          timestamp: new Date().toISOString(),
        }
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (req.method === 'POST' && path === 'quote') {
      const body: QuoteRequest = await req.json();
      
      // Validate input
      if (!body.chain || !['ethereum', 'bsc'].includes(body.chain)) {
        return new Response(JSON.stringify({ 
          error: 'Invalid chain. Must be "ethereum" or "bsc"' 
        }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (!body.amount || isNaN(parseFloat(body.amount))) {
        return new Response(JSON.stringify({ 
          error: 'Invalid amount' 
        }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const quote = await getQuote(body);

      return new Response(JSON.stringify({
        success: true,
        quote,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Default: return supported pairs
    return new Response(JSON.stringify({
      success: true,
      supportedPairs: [
        { chain: 'ethereum', from: 'USDC', to: 'ETH', dex: 'Uniswap V3' },
        { chain: 'bsc', from: 'USDT', to: 'BNB', dex: 'PancakeSwap' },
      ],
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Flash swap quote error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(JSON.stringify({ 
      error: errorMessage 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
