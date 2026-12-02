-- Autorisation proprietaire par UUID Lovable Cloud.

BEGIN;

ALTER POLICY "Modification reservee au proprietaire"
ON public.card_rarity_overrides
TO authenticated
USING (
    auth.uid() = '3816fd92-ddc1-48ca-aef7-d5d5d1548151'::uuid
)
WITH CHECK (
    auth.uid() = '3816fd92-ddc1-48ca-aef7-d5d5d1548151'::uuid
);

COMMIT;
