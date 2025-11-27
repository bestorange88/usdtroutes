import { useState, useEffect, useCallback } from 'react';
import { api, Order, OrderStep } from '@/lib/api';

interface UseOrderTrackingOptions {
  pollInterval?: number;
  enabled?: boolean;
}

export const useOrderTracking = (orderId: string | null, options: UseOrderTrackingOptions = {}) => {
  const { pollInterval = 5000, enabled = true } = options;
  const [order, setOrder] = useState<Order | null>(null);
  const [steps, setSteps] = useState<OrderStep[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    if (!orderId) return;
    
    setIsLoading(true);
    setError(null);
    
    const result = await api.getOrderStatus(orderId);
    
    if (result.error) {
      setError(result.error);
    } else {
      setOrder(result.order || null);
      setSteps(result.steps || []);
    }
    
    setIsLoading(false);
  }, [orderId]);

  useEffect(() => {
    if (!orderId || !enabled) return;

    fetchStatus();

    // Only poll if order is not in final state
    const shouldPoll = order?.status && !['completed', 'failed', 'refunded'].includes(order.status);
    
    if (shouldPoll) {
      const interval = setInterval(fetchStatus, pollInterval);
      return () => clearInterval(interval);
    }
  }, [orderId, enabled, pollInterval, fetchStatus, order?.status]);

  return {
    order,
    steps,
    isLoading,
    error,
    refetch: fetchStatus,
  };
};

export const useWalletOrders = (walletAddress: string | null, options: UseOrderTrackingOptions = {}) => {
  const { pollInterval = 30000, enabled = true } = options;
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    if (!walletAddress) return;
    
    setIsLoading(true);
    setError(null);
    
    const result = await api.getOrdersByWallet(walletAddress);
    
    if (result.error) {
      setError(result.error);
    } else {
      setOrders(result.orders || []);
    }
    
    setIsLoading(false);
  }, [walletAddress]);

  useEffect(() => {
    if (!walletAddress || !enabled) return;

    fetchOrders();

    const interval = setInterval(fetchOrders, pollInterval);
    return () => clearInterval(interval);
  }, [walletAddress, enabled, pollInterval, fetchOrders]);

  return {
    orders,
    isLoading,
    error,
    refetch: fetchOrders,
  };
};
