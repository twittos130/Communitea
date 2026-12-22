// Fonction Edge `matching` : forme les tables des sorties qui commencent dans moins de 48 h.
//
// Appelée toutes les heures par pg_cron (supabase/cron/matching.sql), en région Paris.
// Le résultat n'est qu'une proposition : un admin la valide dans l'appli.
//
// Données sensibles : les candidats contiennent la religion et la file. Ne jamais
// journaliser une ligne, un candidat ou une table ; seulement les compteurs de `summarize`.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { matchEvent, summarize } from '../_shared/matching.js';

const HOURS_BEFORE_EVENT = 48;

function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    const key = parsed.default ?? Object.values(parsed)[0];
    if (key) return key;
  }
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!legacy) throw new Error('clé secrète absente');
  return legacy;
}

function sameText(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  if (ea.length !== eb.length) return false;
  let diff = 0;
  for (let i = 0; i < ea.length; i++) diff |= ea[i]! ^ eb[i]!;
  return diff === 0;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'méthode non autorisée' }, 405);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Seul pg_cron connaît ce secret (rangé dans Vault).
  const { data: expected, error: secretError } = await db.rpc('matching_cron_secret');
  const given = req.headers.get('x-akinza-cron') ?? '';
  if (secretError || typeof expected !== 'string' || !expected || !sameText(given, expected)) {
    return json({ error: 'non autorisé' }, 401);
  }

  const { data: events, error: dueError } = await db.rpc('events_due_for_matching', { p_hours: HOURS_BEFORE_EVENT });
  if (dueError) {
    console.error('matching: lecture des sorties impossible', dueError.code);
    return json({ error: 'lecture des sorties impossible' }, 500);
  }

  const report: { eventId: string; tables?: number; placed?: number; unplaced?: number; error?: string }[] = [];

  for (const event of (events ?? []) as { id: string }[]) {
    const { data: rows, error: poolError } = await db.rpc('matching_pool', { p_event: event.id });
    if (poolError) {
      report.push({ eventId: event.id, error: 'lecture des réservations impossible' });
      continue;
    }

    const result = matchEvent(rows ?? []);
    const { error: saveError } = await db.rpc('save_matching', { p_event: event.id, p_result: result });
    if (saveError) {
      report.push({ eventId: event.id, error: 'enregistrement refusé' });
      continue;
    }
    report.push({ eventId: event.id, ...summarize(result) });
  }

  console.log('matching', JSON.stringify(report));
  return json({ events: report });
});
