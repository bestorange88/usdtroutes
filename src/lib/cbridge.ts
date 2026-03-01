import { supabase } from "@/integrations/supabase/client";

// Chain configurations for cBridge
export const CHAIN_CONFIG = {
  tron: {
    chainId: 728126428,
    name: 'TRON',
    usdtAddress: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    explorer: 'https://tronscan.org',
  },
  ethereum: {
    chainId: 1,
    name: 'Ethereum',
    usdtAddress: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    usdcAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    explorer: 'https://etherscan.io',
  },
  bsc: {
    chainId: 56,
    name: 'BSC',
    usdtAddress: '0x55d398326f99059fF775485246999027B3197955',
    explorer: 'https://bscscan.com',
  },
} as const;

export type ChainType = keyof typeof CHAIN_CONFIG;

// Platform fee configuration
export const PLATFORM_FEE = {
  rate: 0.03, // 3%
  address: 'TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj',
};

// TronRouter contract address (deployed on TRON mainnet)
// This contract handles: fee deduction → USDT approval → cBridge cross-chain send
export const TRON_ROUTER_ADDRESS = 'TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj';

// Bridge fee
export const BRIDGE_FEE_RATE = 0.003; // 0.3%

export interface TransferEstimate {
  estimatedReceiveAmt: string;
  baseFee: string;
  percFee: string;
  platformFee: string;
  platformFeeRate: number;
  platformFeeAddress: string;
  swapFee?: string;
  routeAdditionalFee?: string;
  totalFee: string;
  maxSlippage: number;
  bridgeRate: string;
  srcChainId: number;
  dstChainId: number;
  route?: {
    hops: RouteHop[];
    estimatedTime: number;
    intermediaryChain: string | null;
  };
  cBridgeEstimate?: any;
}

export interface RouteHop {
  type: 'deposit' | 'cbridge' | 'swap' | 'transfer';
  fromChain: string;
  toChain: string;
  fromToken: string;
  toToken: string;
  description: string;
}

export interface TransferParams {
  orderId: string;
  srcChainId: number;
  dstChainId: number;
  srcToken: string;
  dstToken: string;
  amount: string;
  receiver: string;
  sender: string;
  slippageTolerance: number;
  platformFee: {
    rate: number;
    address: string;
    amount: string;
  };
  timestamp: number;
  nonce: number;
}

export interface TransferStatus {
  transferId: string;
  status: string;
  cBridgeStatus: number;
  srcBlockTxLink?: string;
  dstBlockTxLink?: string;
  refundReason?: string;
}

/**
 * Get transfer estimate from cBridge
 */
export async function getTransferEstimate(
  srcChain: ChainType,
  dstChain: ChainType,
  tokenSymbol: string,
  amount: number,
  slippageTolerance: number = 0.005 // 0.5% default
): Promise<TransferEstimate> {
  const srcChainId = CHAIN_CONFIG[srcChain].chainId;
  const dstChainId = CHAIN_CONFIG[dstChain].chainId;
  
  // Convert amount to smallest unit (6 decimals for USDT/USDC)
  const amountInSmallestUnit = Math.floor(amount * 1e6).toString();

  const { data, error } = await supabase.functions.invoke('execute-bridge/estimate', {
    body: {
      srcChainId,
      dstChainId,
      tokenSymbol,
      amount: amountInSmallestUnit,
      slippageTolerance,
    },
  });

  if (error) {
    console.error('Transfer estimate error:', error);
    throw new Error(error.message || 'Failed to get transfer estimate');
  }

  return data;
}

/**
 * Get supported transfer configurations
 */
export async function getTransferConfigs() {
  const { data, error } = await supabase.functions.invoke('execute-bridge/transfer-configs');

  if (error) {
    console.error('Transfer configs error:', error);
    throw new Error(error.message || 'Failed to get transfer configs');
  }

  return data;
}

/**
 * Initiate bridge transfer
 */
export async function initiateBridgeTransfer(
  orderId: string,
  srcChain: ChainType,
  dstChain: ChainType,
  srcToken: string,
  dstToken: string,
  amount: number,
  receiver: string,
  sender: string,
  slippageTolerance: number = 0.005
): Promise<{ success: boolean; transferParams: TransferParams }> {
  const srcChainId = CHAIN_CONFIG[srcChain].chainId;
  const dstChainId = CHAIN_CONFIG[dstChain].chainId;
  const amountStr = Math.floor(amount * 1e6).toString();

  const { data, error } = await supabase.functions.invoke('execute-bridge/initiate', {
    body: {
      orderId,
      srcChainId,
      dstChainId,
      srcToken,
      dstToken,
      amount: amountStr,
      receiver,
      sender,
      slippageTolerance,
    },
  });

  if (error) {
    console.error('Initiate transfer error:', error);
    throw new Error(error.message || 'Failed to initiate transfer');
  }

  return data;
}

/**
 * Get transfer status
 */
export async function getTransferStatus(transferId: string): Promise<TransferStatus> {
  const { data, error } = await supabase.functions.invoke('execute-bridge/status', {
    body: {},
    headers: {},
  });

  // Use URL params for GET-like behavior
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/execute-bridge/status?transfer_id=${transferId}`,
    {
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error('Failed to get transfer status');
  }

  return response.json();
}

/**
 * Calculate fees for a given amount
 */
export function calculateFees(amount: number): {
  platformFee: number;
  bridgeFee: number;
  totalFee: number;
  netAmount: number;
} {
  const platformFee = amount * PLATFORM_FEE.rate;
  const bridgeFee = amount * BRIDGE_FEE_RATE;
  const totalFee = platformFee + bridgeFee;
  const netAmount = amount - totalFee;

  return {
    platformFee,
    bridgeFee,
    totalFee,
    netAmount,
  };
}

/**
 * Get explorer link for transaction
 */
export function getExplorerTxLink(chain: ChainType, txHash: string): string {
  const config = CHAIN_CONFIG[chain];
  return `${config.explorer}/tx/${txHash}`;
}

/**
 * Get explorer link for address
 */
export function getExplorerAddressLink(chain: ChainType, address: string): string {
  const config = CHAIN_CONFIG[chain];
  if (chain === 'tron') {
    return `${config.explorer}/#/address/${address}`;
  }
  return `${config.explorer}/address/${address}`;
}
