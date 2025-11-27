import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Order, OrderStep } from '@/lib/api';

interface RealtimeOrderState {
  order: Order | null;
  steps: OrderStep[];
  isLoading: boolean;
  error: string | null;
}

export const useRealtimeOrder = (orderId: string | null) => {
  const [state, setState] = useState<RealtimeOrderState>({
    order: null,
    steps: [],
    isLoading: false,
    error: null,
  });

  // Fetch initial order data
  const fetchOrder = useCallback(async () => {
    if (!orderId) {
      setState({ order: null, steps: [], isLoading: false, error: null });
      return;
    }

    setState(prev => ({ ...prev, isLoading: true }));

    try {
      // Fetch order
      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .maybeSingle();

      if (orderError) throw orderError;

      // Fetch order steps
      const { data: stepsData, error: stepsError } = await supabase
        .from('order_steps')
        .select('*')
        .eq('order_id', orderId)
        .order('created_at', { ascending: true });

      if (stepsError) throw stepsError;

      // Transform to API types
      const order: Order | null = orderData ? {
        id: orderData.id,
        status: orderData.status,
        amount: Number(orderData.amount),
        estimatedOutput: orderData.estimated_output ? Number(orderData.estimated_output) : 0,
        actualOutput: orderData.actual_output ? Number(orderData.actual_output) : undefined,
        fee: orderData.fee ? Number(orderData.fee) : 0,
        sourceChain: orderData.source_chain,
        destinationChain: orderData.destination_chain,
        sourceToken: orderData.source_token,
        destinationToken: orderData.destination_token,
        destinationAddress: orderData.destination_address,
        depositTxHash: orderData.deposit_tx_hash || undefined,
        bridgeTxHash: orderData.bridge_tx_hash || undefined,
        swapTxHash: orderData.swap_tx_hash || undefined,
        finalTxHash: orderData.final_tx_hash || undefined,
        errorMessage: orderData.error_message || undefined,
        riskLevel: orderData.risk_level || undefined,
        createdAt: orderData.created_at,
        updatedAt: orderData.updated_at,
      } : null;

      const steps: OrderStep[] = (stepsData || []).map(step => ({
        id: step.id,
        stepName: step.step_name,
        chain: step.chain,
        status: step.status,
        txHash: step.tx_hash || undefined,
        startedAt: step.started_at || undefined,
        completedAt: step.completed_at || undefined,
        errorMessage: step.error_message || undefined,
      }));

      setState({
        order,
        steps,
        isLoading: false,
        error: null,
      });
    } catch (error: any) {
      console.error('Error fetching order:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error.message || 'Failed to fetch order',
      }));
    }
  }, [orderId]);

  // Set up real-time subscription
  useEffect(() => {
    if (!orderId) return;

    fetchOrder();

    // Subscribe to order changes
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
          
          if (payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') {
            const newData = payload.new as any;
            setState(prev => ({
              ...prev,
              order: prev.order ? {
                ...prev.order,
                status: newData.status,
                depositTxHash: newData.deposit_tx_hash || prev.order.depositTxHash,
                bridgeTxHash: newData.bridge_tx_hash || prev.order.bridgeTxHash,
                swapTxHash: newData.swap_tx_hash || prev.order.swapTxHash,
                finalTxHash: newData.final_tx_hash || prev.order.finalTxHash,
                actualOutput: newData.actual_output ? Number(newData.actual_output) : prev.order.actualOutput,
                errorMessage: newData.error_message || prev.order.errorMessage,
                updatedAt: newData.updated_at,
              } : null,
            }));
          }
        }
      )
      .subscribe();

    // Subscribe to order step changes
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
          console.log('Order step update received:', payload);
          
          if (payload.eventType === 'UPDATE') {
            const updatedStep = payload.new as any;
            setState(prev => ({
              ...prev,
              steps: prev.steps.map(step =>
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
              ),
            }));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(orderChannel);
      supabase.removeChannel(stepsChannel);
    };
  }, [orderId, fetchOrder]);

  return {
    ...state,
    refetch: fetchOrder,
  };
};
