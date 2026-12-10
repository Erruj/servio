# Roadmap
## Disk IO — mailsync en herinneringen
- [x] Alleen nieuwe inhoud opslaan; bestaande lees-/sterwijzigingen vergelijken en bundelen
- [x] IMAP UID/FLAGS/MODSEQ en Outlook delta met veilige checkpoints; echte nul-update-ronde op vier mailboxen
- [x] Herinneringen via gerichte indexes en snelle lege controle; één vijfminutencron, SQL-snooze/opvolgingstests geslaagd
- [x] Realtime: emails al buiten publicatie; eigenaarfilters en refetch na sync behouden. Compacte classificatie/backfill gecontroleerd
- [x] Cronlogs zeven dagen bewaren; VACUUM ANALYZE uitgevoerd, 35 sync- en 3 classificatietests, Deno-check geslaagd
- [x] Twee-uursnameting 19:06:57–21:06:57 UTC: zwaarste query 3,1 s totaal (was 18.099 s); cron 24+8 runs, 0 fouten
- [ ] Echte ingelogde inbox-/actieproef (externe Supabase zonder beschikbare accountsessie); provider-sync wel 4/4 geslaagd
## Inbox leesvenster — compacte kop en Servio-balk
- [x] Compacte kop, metaregel en smalle afbeeldingenmelding zonder overlap
- [x] Relevante Servio-acties, inklapbare samenvatting en gegroepeerd meer-menu
- [x] Eén plakkende antwoordbalk met inline opsteller
- [x] Inklapbare mappenkolom, versleepbare maillijst en mobiele schermscheiding
- [x] Nieuwe teksten in vijf talen; 33 tests en gesimuleerde browsercontrole op 1512/390/375px, licht/donker
- [x] Mailinhoud start op 22,5% bij 1512×794; antwoordbalk 56px; mappeninklapping wint 152px
- [ ] Echte ingelogde accountcontrole (externe Supabase zonder beschikbare accountsessie)
## Aparte ronde — Outlook-verzending
- [x] Graph-acceptatie direct als volledige Verzonden-mail opslaan vóór optionele metadata-opvraag
- [x] Metadata-opvraag begrensd op 10 seconden; fout/timeout veroorzaakt geen herverzending of mislukte status
- [x] 27 verzend-/wachtrijtests geslaagd; send-email en scheduled-mail uitgerold
- [ ] Echte Outlook-ontvangst controleren (externe Supabase: geen beschikbare accountsessie)
## Hertest 49a — mail
- [x] SMTP-acceptatie direct opslaan vóór begrensde Verzonden-kopie; geaccepteerde en onzekere mails nooit opnieuw aanbieden
- [x] Antwoord aan eigen adres en compacte handtekening
- [x] Classificatiebackfill elke 10 minuten (25 mails), eigen/uitgaande mails uitsluiten; live ronde verwerkte 25 mails
- [x] Inkomende verzendstatus leeg, inboxkop met echt totaal, laadknop onderaan, geen klantvoorstel bij eigen afzender
- [x] Gerichte regeltests en gesimuleerde browserproeven op desktop en 375px
- [ ] Live nieuwe mail/antwoord binnen 30 seconden op Sent, echte ontvangst en threading (geen beschikbare accountsessie bij externe Supabase)
- [x] Monitoring: geselecteerde mail als actiedoel behouden
- [x] Monitoring: klantaanmaak niet opnieuw starten bij mailwisseling
- [x] Monitoring: klantdetails na sluiten gesloten houden
- [x] Monitoring: mislukte geplande mail na bewerken opnieuw versturen
- [x] Monitoring: vier geïsoleerde browserproeven en 26 bestaande mailtests geslaagd
- [x] Mail-prompt 13: mail naar gecontroleerd offerteconcept en vooringevulde uren
- [x] Mail-prompt 13: betalingssuggestie bij exacte klant/bedrag en bestaande verkoopfactuur
- [x] Mail-prompt 13: 21 tests, live AI-extractie en gesimuleerde offerte/uren/betalingsproef
- [ ] Mail-prompt 13: echte ingelogde accountcontrole (externe Supabase zonder beschikbare accountsessie)
- [x] Mail-prompt 12: afzender-klantkaart, vooringevuld klantformulier en AI-suggesties
- [x] Mail-prompt 12: bijlagen via bestaande OCR naar Facturen/Bonnetjes, deduplicatie en teruglink
- [x] Mail-prompt 12: 10 regeltests en gesimuleerde klant-/PDF-browsercontrole
- [ ] Mail-prompt 12: echte mailboxdownload en OCR-resultaat (externe Supabase zonder beschikbare accountsessie)
- [x] Mail-prompt 11: browsermeldingen en samengevoegde Mail-instellingen
- [x] Mail-prompt 11: mailboxafzender/handtekening en veilige sync-gestuurde afwezigheidsberichten met audit; Outlook volgt exacte Servio-regels
- [x] Mail-prompt 11: 42 regeltests, tijdelijke Postgres-cooldown/RLS/audittests en gesimuleerde meldingen-/instellingenproef
- [ ] Mail-prompt 11: echte IMAP/Outlook bezorging en native browsermelding (externe Supabase zonder beschikbare browsersessie)
- [x] Mail-prompt 10: full-text RPC, operatoren, suggesties en opgeslagen weergaven
- [x] Mail-prompt 10: gesprekken en geciteerde tekst inklappen; 32 regeltests, tijdelijke Postgres-tests en gesimuleerde browsercontrole
- [ ] Mail-prompt 10: echte ingelogde accountcontrole (externe Supabase; geen beschikbare browsersessie)

- [x] Mail-prompt 9: uitschrijfheaders, veilige uitschrijfactie, accountgebonden blokkeren en Spam-sync
- [x] Mail-prompt 9: regeltests en gesimuleerde browsercontrole
- [ ] Mail-prompt 9: echte Capterra-uitschrijving en volgende-sync Spam-test (externe Supabase zonder beschikbare inlogsessie)

- [x] Mail-prompt 8: snoozen, opvolg-herinneringen, vijfminutencontrole en tests
- [ ] Mail-prompt 8: echte accountcontrole van snooze en opvolging (externe Supabase zonder beschikbare inlogsessie)
- [ ] Mail-prompt 8: echte AI-generatie van herinneringsconcept (generate-reply geeft 401 zonder beschikbare sessie)

- [x] Mail-prompt 7: selectie, bulkacties, sneltoetsen en instelling
- [x] Mail-prompt 7: regeltests en gesimuleerde inboxcontrole
- [ ] Mail-prompt 7: echte IMAP/Outlook bulkactie en herladen (externe Supabase zonder beschikbare inlogsessie)

- [x] Mail-prompt 6: ongedaan maken, wachttijd, later versturen en Gepland
- [x] Mail-prompt 6: regeltests en gesimuleerde browsercontrole
- [ ] Mail-prompt 6: echte geplande IMAP/Outlook bezorging (externe Supabase zonder beschikbare inlogsessie)

- [x] Mail-prompt 5: threading, SMTP/IMAP Verzonden, Outlook verzending, bijlagen en veilige herpogingen
- [ ] Mail-prompt 5: echte IMAP/Outlook ontvangsttest (externe Supabase zonder beschikbare inlogsessie)

- [x] Mail-prompt 4: antwoord/allen/doorstuur/nieuw opstelvenster, opmaak, ontvangers, hulpmiddelen en blijvende concepten
- [ ] Mail-prompt 4: echte accounttest van concepten na herladen (externe Supabase zonder beschikbare inlogsessie)

- [x] Deel 1 security: rechten user_settings/user_roles/usage_tracking, server-side tellers + limieten, TeamManagement via RPC, imap-connect 401
- [x] Deel 2 trial-teksten: voorwaarden §5 (5 talen), banner, verlopen status in DB, prijzenpagina
- [x] Deel 2: prijzen incl. btw (prijzenpagina + voorwaarden 5 talen)
- [x] Deel 4: `/settings` en `/mailbox-setup` volledig vertaald in NL/EN/DE/FR/ES
- [x] Marketing redesign blok 1: basis-onderdelen, nieuwe menubalk, homepage
- [x] Marketing redesign blok 2: features, prijzen, over ons, blog, contact, juridisch + footer
- [x] Marketing redesign eindcontrole: vertaalde voorbeeldschermen, taalkiezer 5 talen, cookiemelding, animaties alleen transform/opacity

- [x] Audit deel 1, punt 1: cron hersteld + bewaking
- [x] Auto-classificatie (eindcontrole deel 2 punt 1)
- [ ] Eindcontrole deel 2 punten 2,3,5–10 ( bijlagen, auto-antwoord, schrijfstijl, threads)

## Software-audit deel 2 (administratie)
- [x] 1. Financieel Overzicht leeg ondanks data
- [ ] 2. Verkoopfacturen (Verkoop/Inkoop, PDF, Resend, offerte→factuur, uren→factuur)
- [ ] 3. BTW-reservering per kwartaal
- [ ] 4. AI-boekhoudassistent (server-side totalen, prompt, streaming, versturen)
- [ ] 5. Categorieën vertalen
- [ ] 6. Team-uitnodigingen (mail, /invite/:token, limieten, rollen)

## Software deel 3 (clean look app)
- [x] 1. Eén app-shell (sidebar w-64 + accountmenu + inklappen, slanke bovenbalk met titel/kruimelpad, ⌘K, notificaties, help; tagline weg)
- [ ] 2. Bouwstenen (kaarten, tabellen, knoppen, lege staat, typografie, animaties, dark mode)
- [ ] 3. Pagina-specifiek (Dashboard, Inbox, Instellingen 2 kolommen, Administratie, Statistieken)
- [ ] Controle 1440/1024/375, licht en donker

## Checkup deel 1 (mail) — open
- [x] Vastgelopen verzending veilig geblokkeerd (2-min lock-timeout → onzeker; geaccepteerde SMTP-mail blijft Verzonden)
- [x] Geen leveranciers-/modelnaam in AI-toast
- [ ] Outlook echte internetMessageId opslaan; thread_id/References bij elk antwoord
- [x] Tijdelijke fouten deactiveren mailbox niet (consecutive_failures, 24u-regel)
- [ ] Mail + banner 'Opnieuw verbinden' bij uitschakeling; uurlijkse herpoging inactieve mailboxen
- [x] Inbox paginering voorbij 200 (Meer laden per 100)
- [x] Echt totaal in inboxkop
- [x] Classificatie: backfill, eigen afzenders en sent/drafts/scheduled overslaan, eenmalig
- [ ] Kleinere punten (send_status inkomend, factuurmelding, generate-reply prompt, handtekening, factuurimport IMAP/Outlook, usage_tracking)
## Checkup deel 2 (administratie) — wacht op deel 1
## Checkup deel 3 — wacht op deel 1 en 2
