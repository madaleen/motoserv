import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Platform, PermissionsAndroid,
} from 'react-native';
import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import { BleManager, Device } from 'react-native-ble-plx';
import { Colors, Spacing, Radius, Typography } from '@/constants/theme';
import Constants, { ExecutionEnvironment } from 'expo-constants';

// Verificăm dacă rulăm în Expo Go standard (care nu suportă BLE nativ)
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

// Instanțiem managerul doar dacă NU suntem în Expo Go
const manager = !isExpoGo ? new BleManager() : null;

export default function BluetoothScanModal() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Dacă suntem în Expo Go, setăm o eroare informativă imediat
    if (isExpoGo) {
      setError("Bluetooth nu este disponibil în Expo Go. Folosește un Development Build sau un simulator.");
      return;
    }

    startScan();
    return () => {
      if (manager) manager.stopDeviceScan();
    };
  }, []);

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      ]);
      return (
        granted['android.permission.ACCESS_FINE_LOCATION'] === 'granted' &&
        granted['android.permission.BLUETOOTH_SCAN'] === 'granted' &&
        granted['android.permission.BLUETOOTH_CONNECT'] === 'granted'
      );
    }
    return true;
  };

  const startScan = async () => {
    if (!manager) return; // Protecție extra

    const hasPermission = await requestPermissions();
    if (!hasPermission) {
      setError('Permisiuni Bluetooth refuzate');
      return;
    }

    setDevices([]);
    setIsScanning(true);
    setError(null);

    manager.startDeviceScan(null, null, (error, device) => {
      if (error) {
        setError(error.message);
        setIsScanning(false);
        return;
      }

      if (device && device.name) {
        setDevices((prev) => {
          if (prev.find((d) => d.id === device.id)) return prev;
          return [...prev, device].sort((a, b) => (a.name! > b.name! ? 1 : -1));
        });
      }
    });

    setTimeout(() => {
      if (manager) manager.stopDeviceScan();
      setIsScanning(false);
    }, 10000);
  };

  const selectDevice = (device: Device) => {
    if (manager) manager.stopDeviceScan();
    DeviceBridge.selectedDevice = { id: device.id, name: device.name! };
    router.back();
  };

  return (
    <View style={s.container}>
      <View style={s.handle} />

      <View style={s.header}>
        <Text style={s.title}>Caută Motocicleta</Text>
        <Text style={s.subtitle}>Asigură-te că contactul este pus.</Text>
      </View>

      {error && (
        <View style={s.errorBox}>
          <Text style={s.errorText}>{error}</Text>
          {!isExpoGo && (
            <TouchableOpacity style={s.retryBtn} onPress={startScan}>
              <Text style={s.retryText}>Reîncearcă</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <FlatList
        data={devices}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.list}
        ListEmptyComponent={() => (
          <View style={s.empty}>
            {isScanning ? (
              <>
                <ActivityIndicator color={Colors.blue} size="large" />
                <Text style={s.emptyText}>Se caută dispozitive...</Text>
              </>
            ) : (
              <Text style={s.emptyText}>
                {isExpoGo
                  ? "Funcția Bluetooth necesită un build nativ."
                  : "Nu am găsit nicio motocicletă."}
              </Text>
            )}
          </View>
        )}
        renderItem={({ item }) => (
          <TouchableOpacity style={s.deviceItem} onPress={() => selectDevice(item)}>
            <View style={s.deviceIcon}>
              <Text style={{ fontSize: 20 }}>🏍️</Text>
            </View>
            <View style={s.deviceInfo}>
              <Text style={s.deviceName}>{item.name}</Text>
              <Text style={s.deviceId}>{item.id}</Text>
            </View>
            <Text style={s.connectText}>Selectează</Text>
          </TouchableOpacity>
        )}
      />

      {!isScanning && !error && !isExpoGo && (
        <TouchableOpacity style={s.rescanBtn} onPress={startScan}>
          <Text style={s.rescanBtnText}>Caută din nou</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export const DeviceBridge = {
  selectedDevice: null as { id: string, name: string } | null,
};

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surface, padding: Spacing.xl },
  handle: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: Colors.border, alignSelf: 'center', marginBottom: Spacing.xl,
  },
  header: { marginBottom: Spacing.xl },
  title: { ...Typography.h2, marginBottom: 4 },
  subtitle: { color: Colors.textSecondary, fontSize: 13 },

  list: { paddingBottom: 20 },
  deviceItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.background,
    padding: 14, borderRadius: Radius.md,
    marginBottom: 10, borderWidth: 0.5, borderColor: Colors.border,
  },
  deviceIcon: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center',
    marginRight: 14,
  },
  deviceInfo: { flex: 1 },
  deviceName: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  deviceId: { color: Colors.textMuted, fontSize: 10, marginTop: 2 },
  connectText: { color: Colors.blue, fontSize: 12, fontWeight: '600' },

  errorBox: {
    backgroundColor: '#3a1f1f', padding: 16, borderRadius: Radius.md,
    marginBottom: 20, alignItems: 'center',
  },
  errorText: { color: Colors.urgent, fontSize: 13, textAlign: 'center', marginBottom: 12 },
  retryBtn: { padding: 8 },
  retryText: { color: '#fff', fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },

  empty: { paddingVertical: 60, alignItems: 'center' },
  emptyText: {
    color: Colors.textMuted, fontSize: 13, textAlign: 'center',
    marginTop: 16, lineHeight: 20,
  },

  rescanBtn: {
    backgroundColor: Colors.blue, borderRadius: Radius.sm,
    padding: 15, alignItems: 'center', marginTop: 10,
  },
  rescanBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});