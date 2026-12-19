-- Optimisation de la pagination des collections.
-- Executer hors transaction.
CREATE INDEX CONCURRENTLY user_cards_user_id_id_idx ON public.user_cards (user_id, id);
