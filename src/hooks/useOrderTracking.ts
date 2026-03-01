import { useState, useEffect, useCallback } from 'react';
import { api, Order, OrderStep } from '@/lib/api';
import { supabase } from '@/integrations/supabase/client';

interface UseOrderTrackingOptions {
  pollInterval?: number;
  enabled?: boolean;
}

export const useOrderTracking = (orderId: string | null, options: UseOrderTrackingOptions = {}) => {
  const { enabled = true } = options;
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

    // Subscribe to realtime updates for this order
    const orderChannel = supabase
      .channel(`order-${orderId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${orderId}`,
        },
        (payload) => {
          console.log('Order update received:', payload);
          if (payload.eventType === 'UPDATE') {
            const newData = payload.new as any;
            setOrder(prev => prev ? {
              ...prev,
              status: newData.status,
              depositTxHash: newData.deposit_tx_hash || prev.depositTxHash,
              bridgeTxHash: newData.bridge_tx_hash || prev.bridgeTxHash,
              swapTxHash: newData.swap_tx_hash || prev.swapTxHash,
              finalTxHash: newData.final_tx_hash || prev.finalTxHash,
              actualOutput: newData.actual_output ? Number(newData.actual_output) : prev.actualOutput,
              errorMessage: newData.error_message || prev.errorMessage,
              updatedAt: newData.updated_at,
            } : null);
          }
        }
      )
      .subscribe();

    // Subscribe to order step updates
    const stepsChannel = supabase
      .channel(`order-steps-${orderId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'order_steps',
          filter: `order_id=eq.${orderId}`,
        },
        (payload) => {
          console.log('Step update received:', payload);
          if (payload.eventType === 'UPDATE') {
            const updatedStep = payload.new as any;
            setSteps(prev => prev.map(step =>
              step.id === updatedStep.id
                ? {
                    ...step,
                    status: updatedStep.status,
                    txHash: updatedStep.tx_hash || step.txHash,
                    startedAt: updatedStep.started_at || step.startedAt,
                    completedAt: updatedStep.completed_at || step.completedAt,
                    errorMessage: updatedStep.error_message || step.errorMessage,
                  }
                : step
            ));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(orderChannel);
      supabase.removeChannel(stepsChannel);
    };
  }, [orderId, enabled, fetchStatus]);

  return {
    order,
    steps,
    isLoading,
    error,
    refetch: fetchStatus,
  };
};

export const useWalletOrders = (walletAddress: string | null, options: UseOrderTrackingOptions = {}) => {
  const { enabled = true } = options;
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

    // Subscribe to realtime updates for wallet orders
    const channel = supabase
      .channel(`wallet-orders-${walletAddress}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `user_wallet_address=eq.${walletAddress}`,
        },
        (payload) => {
          console.log('Wallet order update received:', payload);
          
          if (payload.eventType === 'INSERT') {
            // Add new order to the list
            const newOrder = payload.new as any;
            const order: Order = {
              id: newOrder.id,
              status: newOrder.status,
              amount: Number(newOrder.amount),
              estimatedOutput: newOrder.estimated_output ? Number(newOrder.estimated_output) : 0,
              fee: newOrder.fee ? Number(newOrder.fee) : 0,
              sourceChain: newOrder.source_chain,
              destinationChain: newOrder.destination_chain,
              sourceToken: newOrder.source_token,
              destinationToken: newOrder.destination_token,
              destinationAddress: newOrder.destination_address,
              createdAt: newOrder.created_at,
              updatedAt: newOrder.updated_at,
            };
            setOrders(prev => [order, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            // Update existing order
            const updatedOrder = payload.new as any;
            setOrders(prev => prev.map(order =>
              order.id === updatedOrder.id
                ? {
                    ...order,
                    status: updatedOrder.status,
                    depositTxHash: updatedOrder.deposit_tx_hash || order.depositTxHash,
                    bridgeTxHash: updatedOrder.bridge_tx_hash || order.bridgeTxHash,
                    finalTxHash: updatedOrder.final_tx_hash || order.finalTxHash,
                    errorMessage: updatedOrder.error_message || order.errorMessage,
                    updatedAt: updatedOrder.updated_at,
                  }
                : order
            ));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [walletAddress, enabled, fetchOrders]);

  return {
    orders,
    isLoading,
    error,
    refetch: fetchOrders,
  };
};
