# Disk IO — controle

## Nulmeting
Live Query Performance: volledige emails UPDATE 307.013 calls, 18.099.387,79 ms totaal, 58,95 ms gemiddeld. process_mail_reminders 13.492 calls, 9.585.273,15 ms totaal, 710,44 ms gemiddeld. realtime.list_changes 383.643 calls, 2.228.775,15 ms totaal, 5,81 ms gemiddeld.

## Uitgevoerd
Inhoud insert-only met conflict-ignore; lees/ster alleen bij verschil, gebundeld en beschermd tegen concurrerende acties. IMAP gebruikt UIDVALIDITY/UID-map, alleen nieuwe bodies en FLAGS/CHANGEDSINCE. Outlook gebruikt kleine delta-pagina's en laadt alleen onbekende berichtinhoud; checkpoints volgen succesvolle opslag onder server-only lease.
Gerichte indexes voor snooze, opvolging, Spam en dagelijkse classificatietelling. Herinneringen stoppen direct als niets vervallen is. De bestaande vijfminutencron is uniek. Classificatie-RPC levert maximaal 25 mails, maximaal 2.000 tekens body_text en geen HTML. emails stond al buiten supabase_realtime; bestaande eigenaarfilters en verversing na sync zijn behouden. Cronhistorie ouder dan zeven dagen verwijderd, dagelijkse opruiming om 02:34 UTC. VACUUM (ANALYZE) public.emails uitgevoerd.

## Controle
35 Bun synctests en 3 Deno-classificatietests geslaagd; volledige Deno-check van beide edge functions geslaagd. SQL-tests met rollback bevestigen snooze, 2/3/7 dagen opvolging en annulering bij antwoord. Twintig lege herinneringscontroles samen 20,291 ms inclusief eenmalige voorbereiding (ongeveer 1,01 ms per call); één koude call 22,711 ms, geen belofte dat elke call onder 20 ms blijft.
Echte sync 19:05:48 UTC: vier actieve mailboxen succesvol, nul inserts en nul mailupdates. Eerdere IMAP-ronde importeerde één nieuw bericht en corrigeerde 43 bestaande vlaggen; volgende IMAP-rondes nul updates. Geen echte ingelogde UI-/lees-/ster-/archiefactieproef: Lovable kan geen sessie minten voor deze externe Supabase. Geen UI of marketing, financiële of Stripe-code veranderd. De 14 vooraf bestaande beveiligingsmeldingen blijven ongewijzigd.

## Nameting
Query Performance reset bevestigd op **2026-12-10 19:06:57.042292 UTC**. Meet de nieuwe top vijf pas na **21:06:57 UTC** via supabase.slow_queries en de herinneringen/Realtimetellingen via read_query. Controleer sync-emails/sync-all-connections logs en cronstatus. Er loopt een eerste begrensde achtergrondwacht, daarna moet een tweede wacht de resterende tijd overbruggen. Rapporteer het daadwerkelijk verstreken meetvenster en geen voorspelde besparing. Geen AI-modellen wijzigen: de eerdere modelvraag werd gesloten zonder goedkeuring. Niet publiceren.

## Resultaat nameting (2 uur)
Top: external_id-lookup 62 calls 3.143 ms; ongelezen-lijst 53 calls 1.135 ms; spam-move 3 calls 992 ms; insert 2 calls 671 ms. Herinneringen 24 runs, sync 8 runs, 0 fouten.
