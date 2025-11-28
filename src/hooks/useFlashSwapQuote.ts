import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useDebounce } from './useDebounce';

interface QuoteResult {
  fromToken: string;
  toToken: string;
  fromAmount: string;
  toAmount: string;
  estimatedGas: string;
  priceImpact: string;
  exchangeRate: string;
  protocols: string[];
}

interface UseFlashSwapQuoteState {
  quote: QuoteResult | null;
  isLoading: boolean;
  error: string | null;
  prices: {
    'USDC/ETH': number;
    'USDT/BNB': number;
  } | null;
}

export function useFlashSwapQuote(
  chain: 'ethereum' | 'bsc',
  amount: string
) {
  const [state, setState] = useState<UseFlashSwapQuoteState>({
    quote: null,
    isLoading: false,
    error: null,
    prices: null,
  });

  const debouncedAmount = useDebounce(amount, 500);

  // Fetch current prices
  const fetchPrices = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke('flash-swap-quote/prices', {
        method: 'GET',
      });

      if (error) throw error;
      
      if (data?.prices) {
        setState(prev => ({ ...prev, prices: data.prices }));
      }
    } catch (err) {
      console.error('Error fetching prices:', err);
    }
  }, []);

  // Fetch quote for specific amount
  const fetchQuote = useCallback(async () => {
    if (!debouncedAmount || parseFloat(debouncedAmount) <= 0) {
      setState(prev => ({ ...prev, quote: null, isLoading: false }));
      return;
    }

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Convert to smallest unit
      let amountInSmallestUnit: string;
      if (chain === 'ethereum') {
        // USDC has 6 decimals
        amountInSmallestUnit = (parseFloat(debouncedAmount) * 1e6).toFixed(0);
      } else {
        // USDT on BSC has 18 decimals
        amountInSmallestUnit = (parseFloat(debouncedAmount) * 1e18).toFixed(0);
      }

      const { data, error } = await supabase.functions.invoke('flash-swap-quote/quote', {
        method: 'POST',
        body: {
          chain,
          amount: amountInSmallestUnit,
        },
      });

      if (error) throw error;

      if (data?.quote) {
        setState(prev => ({
          ...prev,
          quote: data.quote,
          isLoading: false,
        }));
      } else {
        throw new Error('Invalid quote response');
      }
    } catch (err) {
      console.error('Error fetching quote:', err);
      setState(prev => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Failed to fetch quote',
        isLoading: false,
      }));
    }
  }, [chain, debouncedAmount]);

  // Fetch prices on mount
  useEffect(() => {
    fetchPrices();
  }, [fetchPrices]);

  // Fetch quote when amount changes
  useEffect(() => {
    fetchQuote();
  }, [fetchQuote]);

  const refetch = useCallback(() => {
    fetchPrices();
    fetchQuote();
  }, [fetchPrices, fetchQuote]);

  return {
    ...state,
    refetch,
  };
}
