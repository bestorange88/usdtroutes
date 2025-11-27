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
      };
      contract: () => any;
      toSun: (amount: number) => number;
      fromSun: (amount: number) => number;
    };
    tronLink?: {
      ready: boolean;
      request: (args: { method: string }) => Promise<any>;
    };
  }
}

interface TronWalletState {
  isInstalled: boolean;
  isConnected: boolean;
  address: string | null;
  balance: string | null;
  isConnecting: boolean;
  error: string | null;
}

export const useTronLink = () => {
  const [state, setState] = useState<TronWalletState>({
    isInstalled: false,
    isConnected: false,
    address: null,
    balance: null,
    isConnecting: false,
    error: null,
  });

  // Check if TronLink is installed
  const checkTronLink = useCallback(() => {
    const tronLinkInstalled = !!(window.tronLink || window.tronWeb);
    setState(prev => ({ ...prev, isInstalled: tronLinkInstalled }));
    return tronLinkInstalled;
  }, []);

  // Check current connection status
  const checkConnection = useCallback(async () => {
    if (!window.tronWeb) return false;
    
    try {
      if (window.tronWeb.ready && window.tronWeb.defaultAddress?.base58) {
        const address = window.tronWeb.defaultAddress.base58;
        const balanceInSun = await window.tronWeb.trx.getBalance(address);
        const balance = (balanceInSun / 1_000_000).toFixed(2);
        
        setState(prev => ({
          ...prev,
          isConnected: true,
          address,
          balance,
          error: null,
        }));
        return true;
      }
    } catch (error) {
      console.error('Error checking TronLink connection:', error);
    }
    return false;
  }, []);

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
    }));
  }, []);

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
  };
};
