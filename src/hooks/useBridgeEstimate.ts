import { useState, useEffect, useCallback } from 'react';
import { getTransferEstimate, calculateFees, type ChainType, type TransferEstimate, type RouteHop } from '@/lib/cbridge';
import { useDebounce } from './useDebounce';

interface BridgeEstimateState {
  estimate: TransferEstimate | null;
  isLoading: boolean;
  error: string | null;
  fees: {
    platformFee: number;
    bridgeFee: number;
    swapFee: number;
    totalFee: number;
    netAmount: number;
  };
  route: {
    hops: RouteHop[];
    estimatedTime: number;
    intermediaryChain: string | null;
  } | null;
}

export const useBridgeEstimate = (
  amount: string,
  srcChain: ChainType = 'tron',
  dstChain: ChainType,
  tokenSymbol: string = 'USDT'
) => {
  const [state, setState] = useState<BridgeEstimateState>({
    estimate: null,
    isLoading: false,
    error: null,
    fees: {
      platformFee: 0,
      bridgeFee: 0,
      swapFee: 0,
      totalFee: 0,
      netAmount: 0,
    },
    route: null,
  });

  const debouncedAmount = useDebounce(amount, 500);

  const fetchEstimate = useCallback(async () => {
    const numAmount = parseFloat(debouncedAmount);
    
    if (!debouncedAmount || isNaN(numAmount) || numAmount <= 0) {
      setState(prev => ({
        ...prev,
        estimate: null,
        error: null,
        fees: { ...calculateFees(0), swapFee: 0 },
        route: null,
      }));
      return;
    }

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Calculate local fees first
      const localFees = calculateFees(numAmount);
      
      // Fetch bridge estimate
      const estimate = await getTransferEstimate(
        srcChain,
        dstChain,
        tokenSymbol,
        numAmount
      );

      setState({
        estimate,
        isLoading: false,
        error: null,
        fees: {
          platformFee: parseFloat(estimate.platformFee),
          bridgeFee: parseFloat(estimate.baseFee) + parseFloat(estimate.percFee),
          swapFee: parseFloat(estimate.swapFee || '0'),
          totalFee: parseFloat(estimate.totalFee),
          netAmount: parseFloat(estimate.estimatedReceiveAmt),
        },
        route: estimate.route || null,
      });
    } catch (error: any) {
      console.error('Bridge estimate error:', error);
      // Fall back to local calculation
      const localFees = calculateFees(numAmount);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error.message || 'Failed to get bridge estimate',
        fees: { ...localFees, swapFee: 0 },
        route: null,
      }));
    }
  }, [debouncedAmount, srcChain, dstChain, tokenSymbol]);

  useEffect(() => {
    fetchEstimate();
  }, [fetchEstimate]);

  return {
    ...state,
    refetch: fetchEstimate,
  };
};
