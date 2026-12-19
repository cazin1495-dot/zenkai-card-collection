BEGIN;
SET LOCAL lock_timeout = '5s';

INSERT INTO public.cards (id,name,title,rarity,description,sort_order,series,image_url,voice_audio_url,subtitle_text,popularity,is_transcendance,is_custom_transcendance,active,pack_ids,draw_packs)
VALUES ('sukuna-secret','Ryomen Sukuna','Le Roi des Fleaux','secrete','Carte secrete du Roi des Fleaux.',999999,'Jujutsu Kaisen','/secrets/sukuna/card-static.png','/secrets/sukuna/voice.mp3','Reste a ta place, imbecile.',0,false,false,false,ARRAY[]::text[],ARRAY[]::text[]);

COMMIT;
