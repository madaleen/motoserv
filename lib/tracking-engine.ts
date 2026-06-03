import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { BleManager } from 'react-native-ble-plx';
import haversine from 'haversine-distance';
import { supabase } from './supabase';
import { useStore } from './store';
import Constants, { ExecutionEnvironment } from 'expo-constants';

const LOCATION_TASK_NAME = 'MOTORCYCLE_RIDE_TRACKER';

// ─── Configuration ────────────────────────────────────────────────────────────
const SCAN_INTERVAL_MS = 30_000; // How often to scan for the BLE device
const SCAN_DURATION_MS = 8_000; // How long each scan lasts
const MISS_THRESHOLD = 3; // Consecutive missed scans before stopping ride

// Verificăm dacă suntem în Expo Go (unde BLE nu este suportat nativ)
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const manager = isExpoGo ? null : new BleManager();

// ─── Module state ─────────────────────────────────────────────────────────────
let lastLocation: { latitude: number; longitude: number } | null = null;
let currentRideDistance = 0;
let isTracking = false;
let targetBluetoothId: string | null = null;
let currentVehicleId: string | null = null;
let scanIntervalId: ReturnType<typeof setInterval> | null = null;
let consecutiveMisses = 0;

// ─── Background location task ────────────────────────────────────────────────
TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }: any) => {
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
          { lat: newLoc.latitude, lon: newLoc.longitude },
        );

        // Filter out GPS jitter (only count if moved > 5 meters)
        if (distance > 5) {
          currentRideDistance += distance;

          // Update store with live distance
          const distKm = Math.round((currentRideDistance / 1000) * 100) / 100;
          useStore.getState().setRideDistance(distKm);

          console.log(`Added ${distance.toFixed(1)}m. Total ride: ${distKm.toFixed(2)}km`);
        }
      }
      lastLocation = { latitude: newLoc.latitude, longitude: newLoc.longitude };
    }
  }
});

export const TrackingEngine = {
  /**
   * Initializează engine-ul cu vehiculul curent.
   * Dacă vehiculul are un bluetooth_id setat, pornește monitorizarea BLE.
   */
  async init(vehicleId: string, bluetoothId: string | null) {
    // Oprește monitorizarea anterioară dacă exista
    this.destroy();

    currentVehicleId = vehicleId;
    targetBluetoothId = bluetoothId;

    if (bluetoothId) {
      console.log(`TrackingEngine: init for vehicle ${vehicleId}, BT target: ${bluetoothId}`);
      this.startBluetoothMonitor();
    } else {
      console.log(`TrackingEngine: init for vehicle ${vehicleId}, no BT configured`);
    }
  },

  /**
   * Pornește monitorizarea periodică BLE.
   * La fiecare SCAN_INTERVAL_MS, face un scan de SCAN_DURATION_MS.
   * Dacă găsește dispozitivul target → pornește ride.
   * Dacă nu-l găsește de MISS_THRESHOLD ori → oprește ride.
   */
  startBluetoothMonitor() {
    if (!manager) {
      console.log('TrackingEngine: BLE not available (Expo Go)');
      return;
    }

    console.log('TrackingEngine: Starting BLE monitor');
    consecutiveMisses = 0;

    // Run first scan immediately
    this.runBleScan();

    // Then repeat at interval
    scanIntervalId = setInterval(() => {
      this.runBleScan();
    }, SCAN_INTERVAL_MS);
  },

  /**
   * Execută un singur scan BLE de SCAN_DURATION_MS.
   * Verifică dacă dispozitivul target e în rază.
   */
  runBleScan() {
    if (!manager || !targetBluetoothId) return;

    let found = false;

    manager.startDeviceScan(null, null, (error, device) => {
      if (error) {
        console.error('TrackingEngine: BLE scan error:', error.message);
        return;
      }

      if (device && device.id === targetBluetoothId) {
        found = true;
        manager.stopDeviceScan();
        this.onDeviceFound();
      }
    });

    // Stop scan after duration and evaluate
    setTimeout(() => {
      manager.stopDeviceScan();
      if (!found) {
        this.onDeviceMissed();
      }
    }, SCAN_DURATION_MS);
  },

  /**
   * Dispozitivul target a fost detectat în rază.
   */
  onDeviceFound() {
    consecutiveMisses = 0;
    useStore.getState().setBluetoothConnected(true);

    if (!isTracking) {
      console.log('TrackingEngine: Device found → starting ride');
      this.startRide();
    }
  },

  /**
   * Un scan s-a terminat fără să găsească dispozitivul.
   * Oprește ride-ul doar după MISS_THRESHOLD miss-uri consecutive.
   */
  onDeviceMissed() {
    consecutiveMisses++;
    console.log(`TrackingEngine: Device not found (${consecutiveMisses}/${MISS_THRESHOLD})`);

    if (consecutiveMisses >= MISS_THRESHOLD) {
      useStore.getState().setBluetoothConnected(false);

      if (isTracking) {
        console.log('TrackingEngine: Device lost → stopping ride');
        this.stopRide();
      }
    }
  },

  /**
   * Pornește înregistrarea călătoriei (GPS background tracking).
   */
  async startRide() {
    if (isTracking) return;

    const { status } = await Location.requestBackgroundPermissionsAsync();
    if (status !== 'granted') {
      console.error('TrackingEngine: Background location permission not granted');
      return;
    }

    isTracking = true;
    currentRideDistance = 0;
    lastLocation = null;

    // Update store
    useStore.getState().setRideActive(true);
    useStore.getState().setRideDistance(0);

    await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
      accuracy: Location.Accuracy.High,
      distanceInterval: 10, // Update every 10 meters
      deferredUpdatesInterval: 5000, // Or every 5 seconds
      foregroundService: {
        notificationTitle: 'MotoServ: Călătorie activă',
        notificationBody: 'Se înregistrează kilometrii parcurși...',
        notificationColor: '#1c69d4',
      },
    });

    console.log('TrackingEngine: Ride tracking started');
  },

  /**
   * Oprește călătoria și salvează km în Supabase.
   */
  async stopRide() {
    if (!isTracking) return;

    isTracking = false;
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);

    const kmAdded = Math.round(currentRideDistance / 1000);

    // Update store
    useStore.getState().setRideActive(false);

    if (kmAdded > 0 && currentVehicleId) {
      await this.saveKmUpdate(currentVehicleId, kmAdded);

      // Update currentKm in store
      const currentKm = useStore.getState().currentKm;
      useStore.getState().setCurrentKm(currentKm + kmAdded);
    }

    console.log(`TrackingEngine: Ride stopped. Added ${kmAdded}km`);
  },

  /**
   * Forțează oprirea călătoriei (apelat manual din UI).
   */
  async forceStop() {
    console.log('TrackingEngine: Force stop requested');
    await this.stopRide();
  },

  /**
   * Salvează km în Supabase (update vehicle + insert km_updates).
   */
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

      console.log(`TrackingEngine: Saved ${kmAdded}km → total ${newKm}km`);
    } catch (e) {
      console.error('TrackingEngine: Error saving KM update:', e);
    }
  },

  /**
   * Oprește totul — interval, scan, ride.
   * Apelat la cleanup din _layout.tsx sau la schimbarea vehiculului.
   */
  destroy() {
    if (scanIntervalId) {
      clearInterval(scanIntervalId);
      scanIntervalId = null;
    }

    if (manager) {
      manager.stopDeviceScan();
    }

    if (isTracking) {
      this.stopRide();
    }

    targetBluetoothId = null;
    currentVehicleId = null;
    consecutiveMisses = 0;

    console.log('TrackingEngine: Destroyed');
  },
};
