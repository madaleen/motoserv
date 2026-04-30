import { create } from 'zustand';
import { Session, User } from '@supabase/supabase-js';
import { Vehicle, Workshop, Appointment } from './supabase';

type Store = {
  // Auth
  session: Session | null;
  user: User | null;
  setSession: (session: Session | null) => void;

  // Workshop & Vehicle
  workshop: Workshop | null;
  vehicle: Vehicle | null;
  setWorkshop: (workshop: Workshop | null) => void;
  setVehicle: (vehicle: Vehicle | null) => void;

  // KM tracking
  currentKm: number;
  setCurrentKm: (km: number) => void;

  // Appointments cache
  appointments: Appointment[];
  setAppointments: (appointments: Appointment[]) => void;
};

export const useStore = create<Store>((set) => ({
  session: null,
  user: null,
  setSession: (session) =>
    set({ session, user: session?.user ?? null }),

  workshop: null,
  vehicle: null,
  setWorkshop: (workshop) => set({ workshop }),
  setVehicle: (vehicle) =>
    set({ vehicle, currentKm: vehicle?.current_km ?? 0 }),

  currentKm: 0,
  setCurrentKm: (km) => set({ currentKm: km }),

  appointments: [],
  setAppointments: (appointments) => set({ appointments }),
}));
