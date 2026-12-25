-- Apply manually in Supabase SQL Editor. The application does not run schema changes at boot.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS tour_completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{"spice":"medium","cuisines":[],"allergensConfirmed":false}'::jsonb;

CREATE TABLE IF NOT EXISTS public.regulars (
  user_id text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  dish_id text NOT NULL REFERENCES public.dishes(id) ON DELETE CASCADE,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, dish_id)
);
