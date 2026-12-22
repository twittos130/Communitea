# Paiement : abonnement Stripe à 4,99 €/mois

La 1re sortie du premier mois est offerte sans carte. Ensuite, le membre s'abonne
sur une page Stripe Checkout (carte, Apple Pay, Google Pay, codes promo acceptés),
et gère ou résilie depuis l'espace client Stripe.

## Mise en place (une seule fois, en mode test d'abord)

1. Créer un compte sur stripe.com et rester en **mode test**.
2. Catalogue de produits > Ajouter un produit : « Akinza illimité », prix récurrent
   4,99 EUR par mois. Noter l'identifiant du prix (`price_…`).
3. Déployer la fonction depuis la racine du dépôt :
   `npx supabase functions deploy stripe --no-verify-jwt --use-api --project-ref <référence>`
4. Dans Stripe, Développeurs > Webhooks > Ajouter une destination :
   - URL : `https://<référence>.supabase.co/functions/v1/stripe/webhook`
   - Événements : `checkout.session.completed`, `customer.subscription.created`,
     `customer.subscription.updated`, `customer.subscription.deleted`
   - Noter le secret de signature (`whsec_…`).
5. Dans Supabase, Edge Functions > Secrets, ajouter (sans jamais les coller ailleurs) :
   - `STRIPE_SECRET_KEY` : clé secrète Stripe (`sk_test_…`)
   - `STRIPE_WEBHOOK_SECRET` : le `whsec_…` de l'étape 4
   - `STRIPE_PRICE_ID` : le `price_…` de l'étape 2
6. Dans Stripe, Paramètres > Billing > Portail client : activer la résiliation.

Carte de test : 4242 4242 4242 4242, date future, n'importe quel CVC.

## Ce que fait la fonction

- `POST /stripe/checkout` et `POST /stripe/portal` : réservés au membre connecté (jeton vérifié).
- `POST /stripe/webhook` : signature Stripe vérifiée, puis mise à jour de `subscriptions`.
- `GET /stripe/retour` : page « vous pouvez revenir dans l'appli ».

Aucune clé n'est dans l'appli ni dans le dépôt. Aucune donnée sensible ne transite par Stripe.
