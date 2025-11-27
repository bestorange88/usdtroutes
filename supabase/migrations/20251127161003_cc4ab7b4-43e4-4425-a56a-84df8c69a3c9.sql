-- Add platform fee columns to orders table
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS platform_fee numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS platform_fee_address text DEFAULT 'TYQ25cuZhn7hY5exeaTgih9fuG6RKC4bxj',
ADD COLUMN IF NOT EXISTS platform_fee_rate numeric DEFAULT 0.03;