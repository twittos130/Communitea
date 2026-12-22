// Fonction Edge `stripe` : abonnement à 4,99 €/mois.
//
//   POST /stripe/checkout : (membre connecté) ouvre une page de paiement Stripe Checkout
//   POST /stripe/portal   : (membre connecté) ouvre l'espace Stripe pour gérer ou résilier
//   POST /stripe/webhook  : (Stripe) met à jour l'abonnement dans la base, signature vérifiée
//   GET  /stripe/retour   : page affichée après le paiement, qui invite à revenir dans l'appli
//
// Déployée avec --no-verify-jwt (Stripe n'envoie pas de jeton Supabase) : checkout et portal
// vérifient eux-mêmes le jeton du membre. Secrets à définir (jamais dans le code ni l'appli) :
// STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_ID.
// Aucune donnée sensible ici : ni religion ni orientation.
import { createClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@^22';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '');
const cryptoProvider = Stripe.createSubtleCryptoProvider();

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const RETURN_URL = `${SUPABASE_URL}/functions/v1/stripe/retour`;

function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    const key = parsed.default ?? Object.values(parsed)[0];
    if (key) return key;
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

const db = createClient(SUPABASE_URL, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Le membre connecté, d'après son jeton Supabase. */
async function currentUser(req: Request): Promise<{ id: string; email?: string } | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email };
}

async function customerFor(user: { id: string; email?: string }): Promise<string> {
  const { data: existing } = await db.rpc('stripe_customer_of', { p_user: user.id });
  if (typeof existing === 'string' && existing) return existing;

  const customer = await stripe.customers.create({ email: user.email, metadata: { user_id: user.id } });
  const { error } = await db.rpc('stripe_sync_subscription', {
    p_user: user.id,
    p_customer: customer.id,
    p_subscription: null,
    p_status: null,
    p_period_end: null,
    p_cancel_at_period_end: false,
  });
  if (error) throw new Error('enregistrement du client impossible');
  return customer.id;
}

function periodEnd(sub: Stripe.Subscription): string | null {
  // Selon la version de l'API, la fin de période est sur l'abonnement ou sur sa ligne.
  const item = sub.items?.data?.[0] as unknown as { current_period_end?: number } | undefined;
  const legacy = (sub as unknown as { current_period_end?: number }).current_period_end;
  const end = item?.current_period_end ?? legacy;
  return end ? new Date(end * 1000).toISOString() : null;
}

async function syncSubscription(sub: Stripe.Subscription, userId: string | null) {
  const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const { error } = await db.rpc('stripe_sync_subscription', {
    p_user: userId ?? sub.metadata?.user_id ?? null,
    p_customer: customer,
    p_subscription: sub.id,
    p_status: sub.status,
    p_period_end: periodEnd(sub),
    p_cancel_at_period_end: sub.cancel_at_period_end,
  });
  if (error) throw new Error('mise à jour de l’abonnement impossible');
}

async function handleWebhook(req: Request): Promise<Response> {
  const signature = req.headers.get('Stripe-Signature');
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature ?? '',
      Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '',
      undefined,
      cryptoProvider,
    );
  } catch {
    return new Response('signature invalide', { status: 400 });
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      if (session.mode === 'subscription' && session.subscription) {
        const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription.id;
        const sub = await stripe.subscriptions.retrieve(subId);
        await syncSubscription(sub, session.client_reference_id);
      }
      break;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      await syncSubscription(event.data.object, null);
      break;
  }
  return new Response('ok');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const route = new URL(req.url).pathname.split('/').pop();

  if (req.method === 'GET' && route === 'retour') {
    return new Response(
      'Merci ! Vous pouvez fermer cette page et revenir dans l’appli Akinza.\n',
      { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
    );
  }
  if (req.method !== 'POST') return json({ error: 'méthode non autorisée' }, 405);

  if (route === 'webhook') return handleWebhook(req);

  const user = await currentUser(req);
  if (!user) return json({ error: 'non connecté' }, 401);

  try {
    if (route === 'checkout') {
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer: await customerFor(user),
        client_reference_id: user.id,
        line_items: [{ price: Deno.env.get('STRIPE_PRICE_ID')!, quantity: 1 }],
        subscription_data: { metadata: { user_id: user.id } },
        allow_promotion_codes: true,
        locale: 'fr',
        success_url: `${RETURN_URL}?ok=1`,
        cancel_url: RETURN_URL,
      });
      return json({ url: session.url });
    }

    if (route === 'portal') {
      const portal = await stripe.billingPortal.sessions.create({
        customer: await customerFor(user),
        return_url: RETURN_URL,
        locale: 'fr',
      });
      return json({ url: portal.url });
    }
  } catch (e) {
    console.error('stripe', route, (e as Error).message);
    return json({ error: 'paiement indisponible' }, 502);
  }

  return json({ error: 'route inconnue' }, 404);
});
