import { useState, useCallback } from 'react';
import { 
  useAccount, 
  useChainId, 
  useSwitchChain,
  useWriteContract,
  useReadContract,
} from 'wagmi';
import { parseUnits, formatUnits, encodePacked, keccak256 } from 'viem';
import { 
  CONTRACT_ADDRESSES, 
  ERC20_ABI,
  CHAIN_IDS,
  TOKEN_DECIMALS,
} from '@/lib/contracts';

type SwapChain = 'ethereum' | 'bsc';

interface SwapParams {
  chain: SwapChain;
  amount: string;
  minAmountOut: string;
  recipient?: string;
}

interface SwapResult {
  txHash: string;
  amountOut: string;
}

export function useFlashSwapContract() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const { writeContractAsync, isPending: isWritePending } = useWriteContract();
  
  const [isSwapping, setIsSwapping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  // Check if on correct chain
  const isCorrectChain = useCallback((targetChain: SwapChain): boolean => {
    const targetChainId = CHAIN_IDS[targetChain];
    return chainId === targetChainId;
  }, [chainId]);

  // Switch to correct chain
  const switchToChain = useCallback(async (targetChain: SwapChain) => {
    const targetChainId = CHAIN_IDS[targetChain];
    await switchChain({ chainId: targetChainId });
  }, [switchChain]);

  // Approve token spending
  const approveToken = useCallback(async (
    chain: SwapChain,
    amount: string
  ): Promise<string> => {
    const tokenAddress = chain === 'ethereum' 
      ? CONTRACT_ADDRESSES.ethereum.usdc 
      : CONTRACT_ADDRESSES.bsc.usdt;
    
    const routerAddress = chain === 'ethereum'
      ? CONTRACT_ADDRESSES.ethereum.uniswapRouter
      : CONTRACT_ADDRESSES.bsc.pancakeRouter;

    const decimals = chain === 'ethereum' ? TOKEN_DECIMALS.USDC : TOKEN_DECIMALS.USDT;
    const amountWei = parseUnits(amount, decimals);

    // @ts-ignore - wagmi types are too strict
    const hash = await writeContractAsync({
      address: tokenAddress as `0x${string}`,
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [routerAddress as `0x${string}`, amountWei],
    });

    return hash;
  }, [writeContractAsync]);

  // Execute DEX swap via router
  const executeSwap = useCallback(async (params: SwapParams): Promise<SwapResult> => {
    const { chain, amount, minAmountOut, recipient } = params;
    
    if (!address) {
      throw new Error('Wallet not connected');
    }

    setIsSwapping(true);
    setError(null);

    try {
      // Check chain
      if (!isCorrectChain(chain)) {
        await switchToChain(chain);
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      const isEthereum = chain === 'ethereum';
      const tokenIn = isEthereum 
        ? CONTRACT_ADDRESSES.ethereum.usdc 
        : CONTRACT_ADDRESSES.bsc.usdt;
      const tokenOut = isEthereum 
        ? CONTRACT_ADDRESSES.ethereum.weth 
        : CONTRACT_ADDRESSES.bsc.wbnb;
      const routerAddress = isEthereum
        ? CONTRACT_ADDRESSES.ethereum.uniswapRouter
        : CONTRACT_ADDRESSES.bsc.pancakeRouter;

      const decimalsIn = isEthereum ? TOKEN_DECIMALS.USDC : TOKEN_DECIMALS.USDT;

      const amountIn = parseUnits(amount, decimalsIn);
      const amountOutMin = parseUnits(minAmountOut, 18);

      // Step 1: Approve token
      console.log('Approving token spend...');
      const approvalHash = await approveToken(chain, amount);
      console.log('Approval tx:', approvalHash);
      setTxHash(approvalHash);

      // Wait for approval confirmation
      await new Promise(resolve => setTimeout(resolve, 5000));

      // Step 2: Execute swap via Uniswap/PancakeSwap Router
      console.log('Executing swap...');
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 300);

      // Uniswap V3 exactInputSingle ABI
      const swapAbi = [{
        inputs: [{
          components: [
            { name: 'tokenIn', type: 'address' },
            { name: 'tokenOut', type: 'address' },
            { name: 'fee', type: 'uint24' },
            { name: 'recipient', type: 'address' },
            { name: 'deadline', type: 'uint256' },
            { name: 'amountIn', type: 'uint256' },
            { name: 'amountOutMinimum', type: 'uint256' },
            { name: 'sqrtPriceLimitX96', type: 'uint160' },
          ],
          name: 'params',
          type: 'tuple',
        }],
        name: 'exactInputSingle',
        outputs: [{ name: 'amountOut', type: 'uint256' }],
        stateMutability: 'payable',
        type: 'function',
      }] as const;

      const swapParams = {
        tokenIn: tokenIn as `0x${string}`,
        tokenOut: tokenOut as `0x${string}`,
        fee: 500, // 0.05% pool
        recipient: (recipient || address) as `0x${string}`,
        deadline,
        amountIn,
        amountOutMinimum: amountOutMin,
        sqrtPriceLimitX96: BigInt(0),
      };

      // @ts-ignore - wagmi types are too strict
      const swapHash = await writeContractAsync({
        address: routerAddress as `0x${string}`,
        abi: swapAbi,
        functionName: 'exactInputSingle',
        args: [swapParams],
      });

      console.log('Swap tx:', swapHash);
      setTxHash(swapHash);

      return {
        txHash: swapHash,
        amountOut: minAmountOut,
      };

    } catch (err) {
      console.error('Swap error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Swap failed';
      setError(errorMessage);
      throw err;
    } finally {
      setIsSwapping(false);
    }
  }, [address, isCorrectChain, switchToChain, approveToken, writeContractAsync]);

  // Generate order ID
  const generateOrderId = useCallback((): string => {
    const timestamp = Date.now().toString();
    const random = Math.random().toString(36).substring(7);
    return keccak256(encodePacked(['string', 'string'], [timestamp, random]));
  }, []);

  return {
    isConnected,
    address,
    chainId,
    isSwapping: isSwapping || isWritePending,
    error,
    txHash,
    executeSwap,
    approveToken,
    switchToChain,
    isCorrectChain,
    generateOrderId,
  };
}

// Hook for reading token balance
export function useTokenBalance(chain: SwapChain) {
  const { address } = useAccount();
  
  const tokenAddress = chain === 'ethereum' 
    ? CONTRACT_ADDRESSES.ethereum.usdc 
    : CONTRACT_ADDRESSES.bsc.usdt;
  
  const { data: balance, refetch } = useReadContract({
    address: tokenAddress as `0x${string}`,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });

  const decimals = chain === 'ethereum' ? TOKEN_DECIMALS.USDC : TOKEN_DECIMALS.USDT;
  const formattedBalance = balance ? formatUnits(balance, decimals) : '0';

  return {
    balance: formattedBalance,
    rawBalance: balance,
    refetch,
  };
}

// Hook for checking allowance
export function useTokenAllowance(chain: SwapChain) {
  const { address } = useAccount();
  
  const tokenAddress = chain === 'ethereum' 
    ? CONTRACT_ADDRESSES.ethereum.usdc 
    : CONTRACT_ADDRESSES.bsc.usdt;
  
  const spenderAddress = chain === 'ethereum'
    ? CONTRACT_ADDRESSES.ethereum.uniswapRouter
    : CONTRACT_ADDRESSES.bsc.pancakeRouter;
  
  const { data: allowance, refetch } = useReadContract({
    address: tokenAddress as `0x${string}`,
    abi: ERC20_ABI,
    functionName: 'allowance',
    args: address ? [address, spenderAddress as `0x${string}`] : undefined,
    query: {
      enabled: !!address,
    },
  });

  const decimals = chain === 'ethereum' ? TOKEN_DECIMALS.USDC : TOKEN_DECIMALS.USDT;
  const formattedAllowance = allowance ? formatUnits(allowance, decimals) : '0';

  return {
    allowance: formattedAllowance,
    rawAllowance: allowance,
    refetch,
  };
}
