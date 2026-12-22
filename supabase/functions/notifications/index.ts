// Fonction Edge `notifications` : envoie la boîte d'envoi (notification_outbox) par le service Expo.
//
// Appelée toutes les 5 minutes par pg_cron (supabase/cron/notifications.sql), avec le même
// secret Vault que le matching. Les textes sont préparés par la base et restent neutres :
// jamais d'activité, de religion ni de contenu de message.
import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const BATCH = 100; // limite du service Expo par requête

function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    const key = parsed.default ?? Object.values(parsed)[0];
    if (key) return key;
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

function sameText(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  if (ea.length !== eb.length) return false;
  let diff = 0;
  for (let i = 0; i < ea.length; i++) diff |= ea[i]! ^ eb[i]!;
  return diff === 0;
}

type Due = { id: number; tokens: string[]; title: string; body: string; data: Record<string, unknown> };
type ExpoMessage = { to: string; title: string; body: string; data: Record<string, unknown>; sound: 'default' };
type Ticket = { status: 'ok' | 'error'; details?: { error?: string } };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'méthode non autorisée' }, 405);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: expected } = await db.rpc('matching_cron_secret');
  if (typeof expected !== 'string' || !expected || !sameText(req.headers.get('x-akinza-cron') ?? '', expected)) {
    return json({ error: 'non autorisé' }, 401);
  }

  const { data, error } = await db.rpc('notifications_due', { p_limit: 500 });
  if (error) {
    console.error('notifications: lecture impossible', error.code);
    return json({ error: 'lecture impossible' }, 500);
  }
  const due = (data ?? []) as Due[];

  const messages: ExpoMessage[] = due.flatMap((n) =>
    n.tokens.map((to) => ({ to, title: n.title, body: n.body, data: n.data, sound: 'default' as const })),
  );

  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const deadTokens: string[] = [];
  let sent = 0;
  for (let i = 0; i < messages.length; i += BATCH) {
    const batch = messages.slice(i, i + BATCH);
    const res = await fetch(EXPO_PUSH_URL, { method: 'POST', headers, body: JSON.stringify(batch) });
    if (!res.ok) {
      // Service indisponible : on ne marque rien, le prochain passage réessaiera.
      console.error('notifications: service Expo', res.status);
      return json({ error: 'service Expo indisponible' }, 502);
    }
    const tickets = ((await res.json()) as { data?: Ticket[] }).data ?? [];
    tickets.forEach((t, j) => {
      if (t.status === 'ok') sent += 1;
      else if (t.details?.error === 'DeviceNotRegistered') deadTokens.push(batch[j]!.to);
    });
  }

  // Les notifications sans appareil sont aussi marquées : le membre les retrouve dans l'appli.
  const { error: markError } = await db.rpc('mark_notifications_sent', {
    p_ids: due.map((n) => n.id),
    p_dead_tokens: deadTokens,
  });
  if (markError) console.error('notifications: marquage impossible', markError.code);

  console.log('notifications', JSON.stringify({ due: due.length, sent, deadTokens: deadTokens.length }));
  return json({ due: due.length, sent });
});
