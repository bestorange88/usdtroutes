-- Create table for privacy settings (per wallet)
CREATE TABLE public.privacy_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_address TEXT NOT NULL UNIQUE,
  enabled BOOLEAN NOT NULL DEFAULT false,
  provider TEXT NOT NULL DEFAULT 'auto' CHECK (provider IN ('auto', 'flashbots', 'mev_blocker')),
  max_gas_increase_percent INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for privacy ETH transfers
CREATE TABLE public.privacy_eth_transfers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_address TEXT NOT NULL,
  recipient TEXT NOT NULL,
  amount_eth NUMERIC NOT NULL,
  note TEXT,
  tx_hash TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'confirmed', 'failed')),
  via_private_relay BOOLEAN NOT NULL DEFAULT true,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.privacy_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_eth_transfers ENABLE ROW LEVEL SECURITY;

-- RLS policies for privacy_settings
CREATE POLICY "Anyone can read privacy settings"
ON public.privacy_settings FOR SELECT USING (true);

CREATE POLICY "Backend can manage privacy settings"
ON public.privacy_settings FOR ALL USING (true);

-- RLS policies for privacy_eth_transfers
CREATE POLICY "Anyone can read privacy transfers"
ON public.privacy_eth_transfers FOR SELECT USING (true);

CREATE POLICY "Backend can manage privacy transfers"
ON public.privacy_eth_transfers FOR ALL USING (true);

-- Update trigger for updated_at
CREATE TRIGGER update_privacy_settings_updated_at
BEFORE UPDATE ON public.privacy_settings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_privacy_eth_transfers_updated_at
BEFORE UPDATE ON public.privacy_eth_transfers
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();