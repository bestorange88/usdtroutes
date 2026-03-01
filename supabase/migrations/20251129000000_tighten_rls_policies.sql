-- Tighten RLS policies: restrict write access to service_role only
-- Read access remains public for DeFi wallet-based auth pattern

-- Orders: drop overly permissive policies
DROP POLICY IF EXISTS "Backend can insert orders" ON public.orders;
DROP POLICY IF EXISTS "Backend can update orders" ON public.orders;

-- Orders: only service_role can insert/update
CREATE POLICY "Service role can insert orders"
ON public.orders FOR INSERT
WITH CHECK (current_setting('request.jwt.claim.role', true) = 'service_role');

CREATE POLICY "Service role can update orders"
ON public.orders FOR UPDATE
USING (current_setting('request.jwt.claim.role', true) = 'service_role');

-- Order steps: drop overly permissive policy
DROP POLICY IF EXISTS "Backend can manage order steps" ON public.order_steps;

CREATE POLICY "Service role can manage order steps"
ON public.order_steps FOR ALL
USING (current_setting('request.jwt.claim.role', true) = 'service_role');

-- Address risk cache: drop overly permissive policy
DROP POLICY IF EXISTS "Backend can manage risk cache" ON public.address_risk_cache;

CREATE POLICY "Service role can manage risk cache"
ON public.address_risk_cache FOR ALL
USING (current_setting('request.jwt.claim.role', true) = 'service_role');

-- Privacy settings: drop overly permissive policy
DROP POLICY IF EXISTS "Backend can manage privacy settings" ON public.privacy_settings;

CREATE POLICY "Service role can manage privacy settings"
ON public.privacy_settings FOR ALL
USING (current_setting('request.jwt.claim.role', true) = 'service_role');

-- Privacy ETH transfers: drop overly permissive policy
DROP POLICY IF EXISTS "Backend can manage privacy transfers" ON public.privacy_eth_transfers;

CREATE POLICY "Service role can manage privacy transfers"
ON public.privacy_eth_transfers FOR ALL
USING (current_setting('request.jwt.claim.role', true) = 'service_role');
