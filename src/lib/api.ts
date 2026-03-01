const API_BASE = import.meta.env.VITE_SUPABASE_URL;

export interface Order {
  id: string;
  status: string;
  amount: number;
  estimatedOutput: number;
  actualOutput?: number;
  fee: number;
  sourceChain: string;
  destinationChain: string;
  sourceToken: string;
  destinationToken: string;
  destinationAddress: string;
  depositTxHash?: string;
  bridgeTxHash?: string;
  swapTxHash?: string;
  finalTxHash?: string;
  errorMessage?: string;
  riskLevel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderStep {
  id: string;
  stepName: string;
  chain: string;
  status: string;
  txHash?: string;
  startedAt?: string;
  completedAt?: string;
  errorMessage?: string;
}

export interface CreateOrderParams {
  userWalletAddress: string;
  destinationChain: 'ethereum' | 'bsc';
  destinationAddress: string;
  amount: number;
  destinationToken: string;
}

export const api = {
  async createOrder(params: CreateOrderParams): Promise<{ success: boolean; order?: Order; error?: string }> {
    try {
      const response = await fetch(`${API_BASE}/functions/v1/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(params),
      });

      const data = await response.json();
      
      if (!response.ok) {
        return { success: false, error: data.error || 'Failed to create order' };
      }

      return { success: true, order: data.order };
    } catch (error) {
      console.error('Create order error:', error);
      return { success: false, error: 'Network error' };
    }
  },

  async getOrderStatus(orderId: string): Promise<{ order?: Order; steps?: OrderStep[]; error?: string }> {
    try {
      const response = await fetch(
        `${API_BASE}/functions/v1/get-order-status?orderId=${orderId}`,
        { method: 'GET' }
      );

      const data = await response.json();
      
      if (!response.ok) {
        return { error: data.error || 'Failed to get order status' };
      }

      return { order: data.order, steps: data.steps };
    } catch (error) {
      console.error('Get order status error:', error);
      return { error: 'Network error' };
    }
  },

  async getOrdersByWallet(walletAddress: string): Promise<{ orders?: Order[]; error?: string }> {
    try {
      const response = await fetch(
        `${API_BASE}/functions/v1/get-order-status?walletAddress=${encodeURIComponent(walletAddress)}`,
        { method: 'GET' }
      );

      const data = await response.json();
      
      if (!response.ok) {
        return { error: data.error || 'Failed to get orders' };
      }

      return { orders: data.orders };
    } catch (error) {
      console.error('Get orders error:', error);
      return { error: 'Network error' };
    }
  },

  async checkAddressRisk(address: string): Promise<{
    level: string;
    score: number;
    reasons: string[];
    source: string;
    lastChecked: string;
  }> {
    try {
      const response = await fetch(`${API_BASE}/functions/v1/check-address-risk`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ address }),
      });

      if (!response.ok) {
        throw new Error('Failed to check address risk');
      }

      return await response.json();
    } catch (error) {
      console.error('Risk check error:', error);
      // On API failure, return unknown risk to prevent unsafe transactions
      // Do NOT silently return 'safe' - this could allow sanctioned addresses through
      return {
        level: 'unknown',
        score: -1,
        reasons: ['Risk check service unavailable - please retry'],
        source: 'Error',
        lastChecked: new Date().toISOString(),
      };
    }
  },
};
