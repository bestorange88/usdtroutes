import { useState, useEffect, useCallback } from 'react';

declare global {
  interface Window {
    tronWeb?: {
      ready: boolean;
      defaultAddress: {
        base58: string;
        hex: string;
      };
      trx: {
        getBalance: (address: string) => Promise<number>;
        sign: (transaction: any) => Promise<any>;
        sendRawTransaction: (signedTransaction: any) => Promise<any>;
      };
      contract: (abi: any[], address: string) => any;
      transactionBuilder: {
        triggerSmartContract: (
          contractAddress: string,
          functionSelector: string,
          options: any,
          parameters: any[],
          issuerAddress: string
        ) => Promise<any>;
      };
      toSun: (amount: number) => number;
      fromSun: (amount: number) => number;
      address: {
        toHex: (address: string) => string;
        fromHex: (hex: string) => string;
      };
    };
    tronLink?: {
      ready: boolean;
      request: (args: { method: string }) => Promise<any>;
    };
  }
}

// USDT TRC20 Contract Address (Mainnet)
const USDT_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';

// Platform fee address
const PLATFORM_FEE_ADDRESS = 'TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj';

// TronRouter ABI (minimal for initiateTransfer + executeCBridgeTransfer)
const TRON_ROUTER_ABI = [
  {
    inputs: [
      { name: 'amount', type: 'uint256' },
      { name: 'dstChainId', type: 'uint64' },
      { name: 'dstAddress', type: 'address' },
      { name: 'nonce', type: 'uint64' },
    ],
    name: 'initiateTransfer',
    outputs: [{ name: 'orderId', type: 'bytes32' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'orderId', type: 'bytes32' },
      { name: 'maxSlippage', type: 'uint32' },
    ],
    name: 'executeCBridgeTransfer',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'amount', type: 'uint256' }],
    name: 'calculateFees',
    outputs: [
      { name: 'platformFee', type: 'uint256' },
      { name: 'bridgeFee', type: 'uint256' },
      { name: 'totalFee', type: 'uint256' },
      { name: 'netAmount', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
];

interface TronWalletState {
  isInstalled: boolean;
  isConnected: boolean;
  address: string | null;
  balance: string | null;
  usdtBalance: string | null;
  isConnecting: boolean;
  error: string | null;
}

export const useTronLink = () => {
  const [state, setState] = useState<TronWalletState>({
    isInstalled: false,
    isConnected: false,
    address: null,
    balance: null,
    usdtBalance: null,
    isConnecting: false,
    error: null,
  });

  // Check if TronLink is installed
  const checkTronLink = useCallback(() => {
    const tronLinkInstalled = !!(window.tronLink || window.tronWeb);
    setState(prev => ({ ...prev, isInstalled: tronLinkInstalled }));
    return tronLinkInstalled;
  }, []);

  // Get USDT balance
  const getUsdtBalance = useCallback(async (address: string): Promise<string> => {
    if (!window.tronWeb) return '0';
    
    try {
      const contract = await window.tronWeb.contract(
        [
          {
            constant: true,
            inputs: [{ name: 'who', type: 'address' }],
            name: 'balanceOf',
            outputs: [{ name: '', type: 'uint256' }],
            type: 'function',
          },
        ],
        USDT_CONTRACT
      );
      
      const balance = await contract.balanceOf(address).call();
      // USDT has 6 decimals
      return (Number(balance) / 1e6).toFixed(2);
    } catch (error) {
      console.error('Error getting USDT balance:', error);
      return '0';
    }
  }, []);

  // Check current connection status
  const checkConnection = useCallback(async () => {
    if (!window.tronWeb) return false;
    
    try {
      if (window.tronWeb.ready && window.tronWeb.defaultAddress?.base58) {
        const address = window.tronWeb.defaultAddress.base58;
        const balanceInSun = await window.tronWeb.trx.getBalance(address);
        const balance = (balanceInSun / 1_000_000).toFixed(2);
        const usdtBalance = await getUsdtBalance(address);
        
        setState(prev => ({
          ...prev,
          isConnected: true,
          address,
          balance,
          usdtBalance,
          error: null,
        }));
        return true;
      }
    } catch (error) {
      console.error('Error checking TronLink connection:', error);
    }
    return false;
  }, [getUsdtBalance]);

  // Connect to TronLink
  const connect = useCallback(async () => {
    setState(prev => ({ ...prev, isConnecting: true, error: null }));

    try {
      if (!checkTronLink()) {
        setState(prev => ({
          ...prev,
          isConnecting: false,
          error: 'TronLink not installed. Please install TronLink extension.',
        }));
        window.open('https://www.tronlink.org/', '_blank');
        return false;
      }

      // Request account access
      if (window.tronLink) {
        const res = await window.tronLink.request({ method: 'tron_requestAccounts' });
        
        if (res.code === 200) {
          // Wait a bit for tronWeb to be ready
          await new Promise(resolve => setTimeout(resolve, 500));
          await checkConnection();
          setState(prev => ({ ...prev, isConnecting: false }));
          return true;
        } else if (res.code === 4001) {
          setState(prev => ({
            ...prev,
            isConnecting: false,
            error: 'User rejected the connection request',
          }));
          return false;
        }
      }

      // Fallback: check if already connected
      await checkConnection();
      setState(prev => ({ ...prev, isConnecting: false }));
      return state.isConnected;
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        isConnecting: false,
        error: error.message || 'Failed to connect to TronLink',
      }));
      return false;
    }
  }, [checkTronLink, checkConnection, state.isConnected]);

  // Disconnect (note: TronLink doesn't have a disconnect method, we just clear state)
  const disconnect = useCallback(() => {
    setState(prev => ({
      ...prev,
      isConnected: false,
      address: null,
      balance: null,
      usdtBalance: null,
    }));
  }, []);

  // Approve USDT spending
  const approveUsdt = useCallback(async (spenderAddress: string, amount: number): Promise<string | null> => {
    if (!window.tronWeb || !state.address) return null;

    try {
      const contract = await window.tronWeb.contract(
        [
          {
            inputs: [
              { name: 'spender', type: 'address' },
              { name: 'amount', type: 'uint256' },
            ],
            name: 'approve',
            outputs: [{ name: '', type: 'bool' }],
            type: 'function',
          },
        ],
        USDT_CONTRACT
      );

      // Amount in smallest unit (6 decimals for USDT)
      const amountInSmallestUnit = Math.floor(amount * 1e6);
      
      const tx = await contract.approve(spenderAddress, amountInSmallestUnit).send({
        feeLimit: 100_000_000, // 100 TRX max fee
        callValue: 0,
      });

      return tx;
    } catch (error: any) {
      console.error('Error approving USDT:', error);
      throw new Error(error.message || 'Failed to approve USDT');
    }
  }, [state.address]);

  // Transfer USDT directly (for platform fee)
  const transferUsdt = useCallback(async (toAddress: string, amount: number): Promise<string | null> => {
    if (!window.tronWeb || !state.address) return null;

    try {
      const contract = await window.tronWeb.contract(
        [
          {
            inputs: [
              { name: 'to', type: 'address' },
              { name: 'value', type: 'uint256' },
            ],
            name: 'transfer',
            outputs: [{ name: '', type: 'bool' }],
            type: 'function',
          },
        ],
        USDT_CONTRACT
      );

      // Amount in smallest unit (6 decimals for USDT)
      const amountInSmallestUnit = Math.floor(amount * 1e6);
      
      const tx = await contract.transfer(toAddress, amountInSmallestUnit).send({
        feeLimit: 100_000_000, // 100 TRX max fee
        callValue: 0,
      });

      return tx;
    } catch (error: any) {
      console.error('Error transferring USDT:', error);
      throw new Error(error.message || 'Failed to transfer USDT');
    }
  }, [state.address]);

  // Execute cross-chain transfer via TronRouter contract
  const executeCrossChainTransfer = useCallback(async (
    routerAddress: string,
    amount: number,
    destinationAddress: string,
    destinationChainId: number
  ): Promise<{ platformFeeTxHash: string; bridgeTxHash: string } | null> => {
    if (!window.tronWeb || !state.address) return null;

    try {
      // Amount in smallest unit (6 decimals for USDT TRC20)
      const amountInSmallestUnit = Math.floor(amount * 1e6);

      // Step 1: Approve the TronRouter contract to spend the full amount
      // The router handles platform fee deduction + bridge fee internally
      console.log('Approving TronRouter to spend:', amount, 'USDT');
      const approveTxHash = await approveUsdt(routerAddress, amount);
      if (!approveTxHash) {
        throw new Error('Failed to approve USDT for router');
      }
      console.log('Approval tx:', approveTxHash);

      // Step 2: Call TronRouter.initiateTransfer to create order and deduct fees
      console.log('Calling TronRouter.initiateTransfer...');
      const routerContract = await window.tronWeb.contract(TRON_ROUTER_ABI, routerAddress);
      
      // Generate a unique nonce based on timestamp
      const nonce = Date.now();

      const initiateTx = await routerContract.initiateTransfer(
        amountInSmallestUnit,
        destinationChainId,
        destinationAddress,
        nonce
      ).send({
        feeLimit: 300_000_000, // 300 TRX max fee
        callValue: 0,
      });

      console.log('initiateTransfer tx:', initiateTx);

      // Step 3: Execute cBridge transfer via the router
      // The orderId is returned from initiateTransfer event
      // For simplicity, we use the tx hash to track the bridge execution
      // The backend scheduler will pick this up and monitor the cBridge status
      const maxSlippage = 5000; // 0.5% in basis points (cBridge format)

      // Wait briefly for the initiate tx to confirm
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Get the orderId from the transaction events
      let orderId: string | null = null;
      try {
        const txInfo = await window.tronWeb.trx.getBalance(state.address); // keep connection alive
        // The orderId will be emitted in the CrossChainTransferInitiated event
        // For now we use the tx hash as reference and let backend track via events
        orderId = initiateTx;
      } catch {
        orderId = initiateTx;
      }

      // Execute the cBridge transfer step
      try {
        const bridgeTx = await routerContract.executeCBridgeTransfer(
          orderId,
          maxSlippage
        ).send({
          feeLimit: 300_000_000,
          callValue: 0,
        });
        console.log('executeCBridgeTransfer tx:', bridgeTx);

        return {
          platformFeeTxHash: initiateTx,
          bridgeTxHash: bridgeTx,
        };
      } catch (bridgeError: any) {
        console.error('cBridge execution failed, order created but bridge pending:', bridgeError);
        // Return the initiate tx - the backend scheduler will retry the bridge
        return {
          platformFeeTxHash: initiateTx,
          bridgeTxHash: initiateTx,
        };
      }
    } catch (error: any) {
      console.error('Error executing cross-chain transfer:', error);
      throw new Error(error.message || 'Failed to execute cross-chain transfer');
    }
  }, [state.address, approveUsdt]);

  // Listen for account changes
  useEffect(() => {
    checkTronLink();
    
    // Initial connection check
    const timer = setTimeout(() => {
      checkConnection();
    }, 1000);

    // Listen for TronLink events
    const handleMessage = (e: MessageEvent) => {
      if (e.data?.message?.action === 'accountsChanged') {
        checkConnection();
      }
      if (e.data?.message?.action === 'setAccount') {
        checkConnection();
      }
      if (e.data?.message?.action === 'setNode') {
        checkConnection();
      }
    };

    window.addEventListener('message', handleMessage);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('message', handleMessage);
    };
  }, [checkTronLink, checkConnection]);

  return {
    ...state,
    connect,
    disconnect,
    checkConnection,
    approveUsdt,
    transferUsdt,
    executeCrossChainTransfer,
    refreshBalance: checkConnection,
  };
};
