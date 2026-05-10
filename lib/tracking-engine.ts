import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { BleManager } from 'react-native-ble-plx';
import haversine from 'haversine-distance';
import { supabase } from './supabase';
import { useStore } from './store';
import Constants, { ExecutionEnvironment } from 'expo-constants';

const LOCATION_TASK_NAME = 'MOTORCYCLE_RIDE_TRACKER';

// Verificăm dacă suntem în Expo Go (unde BLE nu este suportat nativ)
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const manager = isExpoGo ? null : new BleManager();

let lastLocation: { latitude: number; longitude: number } | null = null;
let currentRideDistance = 0;
let isTracking = false;
let targetBluetoothId: string | null = null;
let currentVehicleId: string | null = null;

// Define the background location task
TaskManager.defineTask(LOCATION_TASK_NAME, ({ data, error }: any) => {
  if (error) {
    console.error('Location task error:', error);
    return;
  }
  if (data) {
    const { locations } = data;
    if (locations && locations.length > 0) {
      const newLoc = locations[locations.length - 1].coords;

      if (lastLocation) {
        const distance = haversine(
          { lat: lastLocation.latitude, lon: lastLocation.longitude },
          { lat: newLoc.latitude, lon: newLoc.longitude }
        );

        // Filter out GPS jitter (only count if moved > 5 meters)
        if (distance > 5) {
          currentRideDistance += distance;
          console.log(`Added ${distance.toFixed(1)}m. Total ride: ${(currentRideDistance / 1000).toFixed(2)}km`);
        }
      }
      lastLocation = { latitude: newLoc.latitude, longitude: newLoc.longitude };
    }
  }
});

export const TrackingEngine = {
  async init(vehicleId: string, bluetoothId: string | null) {
    currentVehicleId = vehicleId;
    targetBluetoothId = bluetoothId;

    if (bluetoothId) {
      console.log(`Tracking Engine initialized for vehicle ${vehicleId} with BT ${bluetoothId}`);
      this.startBluetoothMonitor();
    }
  },

  startBluetoothMonitor() {
    // Dacă suntem în Expo Go, oprim monitorizarea pentru a evita crash-ul
    if (!manager) {
      console.log('Bluetooth monitoring disabled: Not supported in Expo Go');
      return;
    }

    // Monitor connection status
    setInterval(async () => {
      if (!targetBluetoothId || !manager) return;

      try {
        const isConnected = await manager.isDeviceConnected(targetBluetoothId);

        if (isConnected && !isTracking) {
          this.startRide();
        } else if (!isConnected && isTracking) {
          this.stopRide();
        }
      } catch (e) {
        // Device might not be in range or Bluetooth is off
      }
    }, 30000);
  },

  async startRide() {
    if (isTracking) return;

    const { status } = await Location.requestBackgroundPermissionsAsync();
    if (status !== 'granted') {
      console.error('Background location permission not granted');
      return;
    }

    isTracking = true;
    currentRideDistance = 0;
    lastLocation = null;

    await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
      accuracy: Location.Accuracy.High,
      distanceInterval: 10, // Update every 10 meters
      deferredUpdatesInterval: 5000, // Or every 5 seconds
      foregroundService: {
        notificationTitle: 'MotoServ: Călătorie activă',
        notificationBody: 'Se înregistrează kilometrii parcurși...',
        notificationColor: '#007AFF',
      },
    });

    console.log('Ride tracking started');
  },

  async stopRide() {
    if (!isTracking) return;

    isTracking = false;
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);

    const kmAdded = Math.round(currentRideDistance / 1000);
    if (kmAdded > 0 && currentVehicleId) {
      await this.saveKmUpdate(currentVehicleId, kmAdded);
    }

    console.log(`Ride tracking stopped. Added ${kmAdded}km`);
  },

  async saveKmUpdate(vehicleId: string, kmAdded: number) {
    try {
      const { data: vehicle } = await supabase
        .from('vehicles')
        .select('current_km')
        .eq('id', vehicleId)
        .single();

      if (!vehicle) return;

      const newKm = vehicle.current_km + kmAdded;

      await supabase
        .from('vehicles')
        .update({ current_km: newKm, km_updated_at: new Date().toISOString() })
        .eq('id', vehicleId);

      await supabase.from('km_updates').insert({
        vehicle_id: vehicleId,
        km: newKm,
      });
    } catch (e) {
      console.error('Error saving automated KM update:', e);
    }
  }
};