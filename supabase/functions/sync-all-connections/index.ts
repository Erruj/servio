// Cron-getriggerde achtergrond-synchronisatie voor ALLE actieve mailboxen.
// Roept sync-emails per connectie aan (parallel in kleine batches) zodat één
// trage mailbox de rest niet blokkeert en de functie niet time-out.
// Auth: vereist CRON_SECRET in de x-cron-secret header (of Authorization: Bearer <CRON_SECRET>).

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { classifyPendingEmails } from "../_shared/classify.ts";
import { isCronAuthorized, recordCronHealth } from "../_shared/security.ts";
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const CRON_SECRET = Deno.env.get("CRON_SECRET")!;

const BATCH_SIZE = 3;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const provided =
    req.headers.get("x-cron-secret") ||
    (req.headers.get("Authorization") || "").replace("Bearer ", "");

  if (!(await isCronAuthorized(provided))) {
    return new Response(JSON.stringify({ error: "Niet geautoriseerd." }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    const { data: connections, error } = await supabase
      .from("email_connections")
      .select("id, email_address, provider, last_sync_at")
      .eq("is_active", true)
      .order("last_sync_at", { ascending: true, nullsFirst: true });

    if (error) throw new Error(`Kon verbindingen niet ophalen: ${error.message}`);

    const list = connections || [];
    console.log(`[sync-all-connections] Start achtergrond-sync voor ${list.length} actieve mailbox(en)`);

    const results: Array<Record<string, unknown>> = [];

    for (let i = 0; i < list.length; i += BATCH_SIZE) {
      const batch = list.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.all(
        batch.map(async (conn: any) => {
          try {
            const response = await fetch(`${SUPABASE_URL}/functions/v1/sync-emails`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-cron-secret": CRON_SECRET,
                apikey: ANON_KEY,
              },
              body: JSON.stringify({ connection_id: conn.id }),
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
              console.error(`[sync-all-connections] Fout voor ${conn.email_address}:`, payload?.error || response.status);
              return { connection_id: conn.id, status: "error", error: payload?.error || `HTTP ${response.status}` };
            }
            const inner = Array.isArray(payload?.results) ? payload.results[0] : null;
            return {
              connection_id: conn.id,
              status: inner?.status || "success",
              inserted_count: inner?.inserted_count ?? 0,
              updated_count: inner?.updated_count ?? 0,
              error: inner?.error,
            };
          } catch (e) {
            const message = e instanceof Error ? e.message : String(e);
            console.error(`[sync-all-connections] Netwerkfout voor ${conn.email_address}:`, message);
            return { connection_id: conn.id, status: "error", error: message };
          }
        })
      );
      results.push(...batchResults);
    }

    // Bewaking: verbindingen die >60 min niet gelukt zijn krijgen een duidelijke sync_error.
    const staleCutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { data: stale } = await supabase
      .from("email_connections")
      .select("id, last_sync_at, sync_error")
      .eq("is_active", true)
      .or(`last_sync_at.is.null,last_sync_at.lt.${staleCutoff}`);
    for (const c of stale || []) {
      if (c.sync_error) continue;
      const since = c.last_sync_at
        ? new Date(c.last_sync_at).toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam" })
        : "het koppelen";
      await supabase.from("email_connections").update({
        sync_error: `Mailbox is sinds ${since} niet meer bijgewerkt. Probeer opnieuw te synchroniseren of koppel de mailbox opnieuw.`,
      }).eq("id", c.id);
    }

    let classification: unknown = null;
    try { classification = await classifyPendingEmails(supabase); console.log("[sync-all-connections] classificatie", classification); }
    catch (e) { console.error("[sync-all-connections] classificatie mislukt:", e instanceof Error ? e.message : e); }

    const succeeded = results.filter((r) => r.status === "success").length;
    const inserted = results.reduce((t, r) => t + (Number(r.inserted_count) || 0), 0);
    const updated = results.reduce((t, r) => t + (Number(r.updated_count) || 0), 0);
    console.log(`[sync-all-connections] Klaar: ${succeeded}/${results.length} geslaagd, ${inserted} nieuwe e-mail(s), ${updated} gewijzigde vlaggen`);

    await recordCronHealth("sync-all-connections", succeeded === results.length ? undefined : `${results.length - succeeded} van ${results.length} mailboxen mislukt`);
    return new Response(
      JSON.stringify({ success: true, total: results.length, succeeded, new_emails: inserted, updated_emails: updated, classification, results }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "Onbekende fout tijdens achtergrond-synchronisatie";
    console.error("[sync-all-connections] Fatale fout:", message);
    await recordCronHealth("sync-all-connections", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
