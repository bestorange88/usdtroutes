-- Enable realtime for orders table
ALTER TABLE public.orders REPLICA IDENTITY FULL;

-- Enable realtime for order_steps table  
ALTER TABLE public.order_steps REPLICA IDENTITY FULL;

-- Add orders to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;

-- Add order_steps to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.order_steps;