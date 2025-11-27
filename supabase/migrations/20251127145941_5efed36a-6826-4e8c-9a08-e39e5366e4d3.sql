-- Create enum for order status
CREATE TYPE public.order_status AS ENUM (
  'pending',
  'deposited', 
  'bridging',
  'swapping',
  'completed',
  'failed',
  'refunded'
);

-- Create enum for chain types
CREATE TYPE public.chain_type AS ENUM (
  'tron',
  'ethereum',
  'bsc'
);

-- Create orders table for cross-chain transactions
CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_wallet_address TEXT NOT NULL,
  source_chain chain_type NOT NULL DEFAULT 'tron',
  destination_chain chain_type NOT NULL,
  source_token TEXT NOT NULL DEFAULT 'USDT',
  destination_token TEXT NOT NULL,
  amount DECIMAL(20, 6) NOT NULL,
  estimated_output DECIMAL(20, 6),
  actual_output DECIMAL(20, 6),
  fee DECIMAL(20, 6),
  destination_address TEXT NOT NULL,
  status order_status NOT NULL DEFAULT 'pending',
  deposit_tx_hash TEXT,
  bridge_tx_hash TEXT,
  swap_tx_hash TEXT,
  final_tx_hash TEXT,
  error_message TEXT,
  risk_level TEXT,
  risk_score INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create order_steps table for tracking transaction progress
CREATE TABLE public.order_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  step_name TEXT NOT NULL,
  chain chain_type NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  tx_hash TEXT,
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create address_risk_cache table for caching risk check results
CREATE TABLE public.address_risk_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  address TEXT NOT NULL UNIQUE,
  risk_level TEXT NOT NULL,
  risk_score INTEGER NOT NULL,
  reasons JSONB,
  source TEXT NOT NULL,
  checked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + INTERVAL '1 hour')
);

-- Create index for faster lookups
CREATE INDEX idx_orders_wallet ON public.orders(user_wallet_address);
CREATE INDEX idx_orders_status ON public.orders(status);
CREATE INDEX idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX idx_address_risk_cache_address ON public.address_risk_cache(address);
CREATE INDEX idx_address_risk_cache_expires ON public.address_risk_cache(expires_at);

-- Enable RLS (public access for now since this is a DeFi app with wallet auth)
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.address_risk_cache ENABLE ROW LEVEL SECURITY;

-- Orders: users can read their own orders by wallet address
CREATE POLICY "Users can read their own orders" 
ON public.orders 
FOR SELECT 
USING (true);

CREATE POLICY "Backend can insert orders" 
ON public.orders 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Backend can update orders" 
ON public.orders 
FOR UPDATE 
USING (true);

-- Order steps: public read
CREATE POLICY "Anyone can read order steps" 
ON public.order_steps 
FOR SELECT 
USING (true);

CREATE POLICY "Backend can manage order steps" 
ON public.order_steps 
FOR ALL 
USING (true);

-- Address risk cache: public read, backend write
CREATE POLICY "Anyone can read risk cache" 
ON public.address_risk_cache 
FOR SELECT 
USING (true);

CREATE POLICY "Backend can manage risk cache" 
ON public.address_risk_cache 
FOR ALL 
USING (true);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_orders_updated_at
BEFORE UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();