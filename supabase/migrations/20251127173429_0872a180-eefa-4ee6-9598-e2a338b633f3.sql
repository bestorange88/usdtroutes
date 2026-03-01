-- Set REPLICA IDENTITY to FULL for complete row data in updates
ALTER TABLE public.orders REPLICA IDENTITY FULL;
ALTER TABLE public.order_steps REPLICA IDENTITY FULL;