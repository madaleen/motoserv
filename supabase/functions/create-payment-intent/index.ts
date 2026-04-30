// @ts-nocheck
// Supabase Edge Function: create-payment-intent
// Deploy with: supabase functions deploy create-payment-intent
//
// Requires environment variable: STRIPE_SECRET_KEY
// NOTE: This file runs in the Deno runtime on Supabase servers.
// TypeScript errors from the Node/IDE environment are expected and suppressed.
// Set with: supabase secrets set STRIPE_SECRET_KEY=sk_live_...

import Stripe from 'https://esm.sh/stripe@14.21.0?target=deno';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient(),
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { appointmentId, amount, currency = 'ron', userId } = await req.json();

    if (!appointmentId || !amount || amount <= 0) {
      return new Response(
        JSON.stringify({ error: 'appointmentId and amount are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create PaymentIntent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount), // Already in bani (subunit)
      currency,
      automatic_payment_methods: { enabled: true },
      metadata: {
        appointmentId,
        userId: userId ?? '',
        platform: 'motoserv',
      },
    });

    return new Response(
      JSON.stringify({ clientSecret: paymentIntent.client_secret }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    console.error('create-payment-intent error:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
