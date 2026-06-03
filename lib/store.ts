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

  // Bluetooth ride tracking
  isRideActive: boolean;
  rideDistanceKm: number;
  bluetoothConnected: boolean;
  setRideActive: (active: boolean) => void;
  setRideDistance: (km: number) => void;
  setBluetoothConnected: (connected: boolean) => void;

  // Appointments cache
  appointments: Appointment[];
  setAppointments: (appointments: Appointment[]) => void;

  // Language configuration
  language: string;
  setLanguage: (lang: string) => void;

  // Theme configuration
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
};

export const useStore = create<Store>((set) => ({
  session: null,
  user: null,
  setSession: (session) => set({ session, user: session?.user ?? null }),

  workshop: null,
  vehicle: null,
  setWorkshop: (workshop) => set({ workshop }),
  setVehicle: (vehicle) => set({ vehicle, currentKm: vehicle?.current_km ?? 0 }),

  currentKm: 0,
  setCurrentKm: (km) => set({ currentKm: km }),

  isRideActive: false,
  rideDistanceKm: 0,
  bluetoothConnected: false,
  setRideActive: (active) => set({ isRideActive: active }),
  setRideDistance: (km) => set({ rideDistanceKm: km }),
  setBluetoothConnected: (connected) => set({ bluetoothConnected: connected }),

  appointments: [],
  setAppointments: (appointments) => set({ appointments }),

  language: 'ro',
  setLanguage: (lang) => {
    set({ language: lang });
    import('@react-native-async-storage/async-storage').then(({ default: AsyncStorage }) => {
      AsyncStorage.setItem('motoserv_language', lang).catch((err) =>
        console.error('Failed to save language settings', err)
      );
    });
  },

  theme: 'dark',
  setTheme: (theme) => {
    set({ theme });
    import('@react-native-async-storage/async-storage').then(({ default: AsyncStorage }) => {
      AsyncStorage.setItem('motoserv_theme', theme).catch((err) =>
        console.error('Failed to save theme settings', err)
      );
    });
  },
}));
