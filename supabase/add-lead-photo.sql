-- Run once in Supabase > SQL Editor. Lets the admin choose the dish photo that leads a restaurant page.
alter table public.restaurants add column if not exists hero_recipe_id uuid references public.recipes(id) on delete set null;
