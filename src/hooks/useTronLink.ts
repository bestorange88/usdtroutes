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

// USDT TRC20 Contract Address
const USDT_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';

// Platform fee address
const PLATFORM_FEE_ADDRESS = 'TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj';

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

  // Execute cross-chain transfer via Router contract
  const executeCrossChainTransfer = useCallback(async (
    routerAddress: string,
    amount: number,
    destinationAddress: string,
    destinationChainId: number
  ): Promise<{ platformFeeTxHash: string; bridgeTxHash: string } | null> => {
    if (!window.tronWeb || !state.address) return null;

    try {
      // Step 1: Calculate platform fee (3%)
      const platformFeeRate = 0.03;
      const platformFee = amount * platformFeeRate;
      const amountAfterFee = amount - platformFee;

      // Step 2: Transfer platform fee to platform address
      console.log('Transferring platform fee:', platformFee, 'USDT to', PLATFORM_FEE_ADDRESS);
      const platformFeeTxHash = await transferUsdt(PLATFORM_FEE_ADDRESS, platformFee);
      
      if (!platformFeeTxHash) {
        throw new Error('Failed to transfer platform fee');
      }

      // Step 3: Approve router to spend remaining USDT
      console.log('Approving router to spend:', amountAfterFee, 'USDT');
      await approveUsdt(routerAddress, amountAfterFee);

      // Step 4: Call router contract to initiate bridge
      // Note: In production, this would call the deployed TronRouter contract
      // For now, we return the platform fee tx as proof of concept
      console.log('Initiating bridge transfer for:', amountAfterFee, 'USDT');
      
      // The actual bridge call would be something like:
      // const routerContract = await window.tronWeb.contract(ROUTER_ABI, routerAddress);
      // const bridgeTxHash = await routerContract.crossChainSwap(
      //   USDT_CONTRACT,
      //   amountAfterFee * 1e6,
      //   destinationChainId,
      //   destinationAddress
      // ).send({ feeLimit: 200_000_000 });

      return {
        platformFeeTxHash: platformFeeTxHash,
        bridgeTxHash: platformFeeTxHash, // Placeholder - would be actual bridge tx
      };
    } catch (error: any) {
      console.error('Error executing cross-chain transfer:', error);
      throw new Error(error.message || 'Failed to execute cross-chain transfer');
    }
  }, [state.address, transferUsdt, approveUsdt]);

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
