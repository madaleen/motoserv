import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// ─── Database Types ───────────────────────────────────────────────────────────

export type Workshop = {
  id: string;
  name: string;
  admin_code: string;
  address: string;
  phone: string;
  email?: string;
  created_at: string;
};

export type Vehicle = {
  id: string;
  user_id: string;
  workshop_id: string;
  make: string;
  model: string;
  year: number;
  vin: string;
  current_km: number;
  km_updated_at: string;
  bluetooth_id?: string;
  last_calibrated_at?: string;
  last_calibrated_km?: number;
};

export type Appointment = {
  id: string;
  workshop_id: string;
  vehicle_id: string;
  user_id: string;
  service_type: string;
  service_description: string;
  scheduled_at: string;
  km_at_service: number;
  price: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  payment_status: 'unpaid' | 'paid';
  stripe_payment_intent_id?: string;
  receipt_url?: string;
  technician?: string;
  notes?: string;
  created_at: string;
};

export type PartLog = {
  id: string;
  vehicle_id: string;
  part_name: string;
  replaced_at_km: number;
  interval_km: number;
  next_km: number;
  created_at: string;
};

export type KmUpdate = {
  id: string;
  vehicle_id: string;
  km: number;
  recorded_at: string;
};

export type ServiceSlot = {
  id: string;
  workshop_id: string;
  date: string;           // YYYY-MM-DD
  start_time: string;     // HH:MM
  end_time: string;
  is_available: boolean;
  booked_by?: string;
};

// ─── Service type options ─────────────────────────────────────────────────────
export const SERVICE_TYPES = [
  { id: 'revizie', label: 'Revizie generală', icon: '🔧', basePrice: 350 },
  { id: 'ulei', label: 'Schimb ulei & filtru', icon: '🛢️', basePrice: 150 },
  { id: 'itp', label: 'ITP Motocicletă', icon: '📋', basePrice: 120 },
  { id: 'anvelope', label: 'Schimb anvelope', icon: '🏍️', basePrice: 200 },
  { id: 'frane', label: 'Service frâne', icon: '🔩', basePrice: 180 },
  { id: 'lant', label: 'Înlocuire lanț & pinion', icon: '⚙️', basePrice: 250 },
  { id: 'electric', label: 'Probleme electrice', icon: '⚡', basePrice: 0 },
  { id: 'reparatie', label: 'Reparație generală', icon: '🛠️', basePrice: 0 },
  { id: 'alta', label: 'Altă lucrare', icon: '📝', basePrice: 0 },
] as const;
