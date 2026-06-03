# MotoServ — Motorcycle Service App

React Native + Expo app pentru service-uri moto. Multi-tenant SaaS — fiecare service are propriul cod de acces.

## Stack

| Layer        | Tehnologie                                |
| ------------ | ----------------------------------------- |
| App mobil    | React Native + Expo (iOS & Android)       |
| Routing      | Expo Router (file-based)                  |
| Auth         | Supabase Auth (Google, Apple, Email OTP)  |
| Backend/DB   | Supabase (PostgreSQL + RLS)               |
| State        | Zustand                                   |
| Plăți        | Stripe React Native SDK                   |
| Email        | Resend.com (prin Supabase Edge Functions) |
| PDF chitanțe | Puppeteer (Edge Function)                 |
| Push notif.  | Expo Notifications + FCM/APNs             |
| Deploy app   | EAS Build                                 |

---

## Setup rapid

### 1. Instalează dependențele

```bash
npm install
```

### 2. Configurează variabilele de mediu

```bash
cp .env.example .env
# Editează .env cu valorile tale
```

### 3. Configurează Supabase

1. Creează un proiect nou pe [supabase.com](https://supabase.com)
2. Du-te la **SQL Editor** → **New Query**
3. Copiază conținutul fișierului `supabase-schema.sql` și rulează-l
4. Copiază URL-ul și anon key din **Settings → API** în `.env`

### 4. Configurează Google OAuth

1. Du-te la [console.cloud.google.com](https://console.cloud.google.com)
2. Creează un proiect nou → **APIs & Services → Credentials**
3. **Create OAuth 2.0 Client ID** → Application type: **iOS** + **Android**
4. Adaugă `motoserv://` ca redirect URI autorizat
5. Copiază Client ID în `.env`

### 5. Activează Apple Sign In

```bash
npx expo install expo-apple-authentication
```

În `app.json` este deja configurat `usesAppleSignIn: true`.

### 6. Pornește aplicația

```bash
npx expo start
# Apasă `i` pentru iOS simulator, `a` pentru Android emulator
```

---

## Structura proiectului

```
motoserv/
├── app/
│   ├── _layout.tsx          # Root layout + session listener
│   ├── index.tsx            # Redirect auth/tabs
│   ├── auth.tsx             # Login (Google, Apple, Email OTP, Admin code)
│   ├── tabs/
│   │   ├── _layout.tsx      # Tab bar
│   │   ├── index.tsx        # Home / main feed
│   │   ├── history.tsx      # Istoric appointments
│   │   ├── parts.tsx        # Parts tracker cu km
│   │   └── profile.tsx      # Profil utilizator
│   └── modals/
│       ├── km-update.tsx    # Popup actualizare km (bieweekly)
│       ├── receipt.tsx      # Chitanță digitală + PDF download
│       └── book-appointment.tsx  # Programare service
├── components/
│   └── KmBar.tsx            # Progress bar km cu alertă
├── constants/
│   ├── theme.ts             # Colors, Spacing, Radius, Typography
│   └── parts.ts             # Intervale piese + logică status
├── hooks/
│   └── useKmReminder.ts     # Hook popup la 14 zile
├── lib/
│   ├── supabase.ts          # Client Supabase + tipuri DB
│   └── store.ts             # Zustand global store
├── supabase-schema.sql      # Schema PostgreSQL completă
├── .env.example
├── app.json
├── package.json
└── tsconfig.json
```

---

## Flow autentificare

```
App start
  └── session exists? → Tabs
  └── no session     → Auth screen
        ├── Google OAuth  → Admin code → Tabs
        ├── Apple Sign In → Admin code → Tabs
        └── Email OTP     → Admin code → Tabs
```

---

## Popup km bieweekly

Hook-ul `useKmReminder` verifică la fiecare deschidere a aplicației dacă au trecut 14 zile de la ultima actualizare km. Dacă da, afișează un Alert nativ care duce utilizatorul la modalul de actualizare.

Folosire în `app/tabs/index.tsx`:

```tsx
import { useKmReminder } from '@/hooks/useKmReminder';
// ...
useKmReminder(!!vehicle); // activat doar dacă are vehicul asociat
```

---

## Build pentru App Store / Play Store

```bash
# Instalează EAS CLI
npm install -g eas-cli
eas login

# Configurează proiectul (prima dată)
eas build:configure

# Build iOS (pentru App Store)
eas build --platform ios

# Build Android (pentru Play Store)
eas build --platform android

# Submit direct la store
eas submit --platform ios
eas submit --platform android
```

---

## Variabile de mediu necesare

| Variabilă                            | Unde o găsești                           |
| ------------------------------------ | ---------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`           | Supabase → Settings → API                |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY`      | Supabase → Settings → API                |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe Dashboard → Developers → API keys |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID`       | Google Cloud Console → Credentials       |
| `RESEND_API_KEY`                     | resend.com → API Keys                    |
