import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  PermissionsAndroid,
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
      setError(
        'Bluetooth nu este disponibil în Expo Go. Folosește un Development Build sau un simulator.',
      );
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
                  ? 'Funcția Bluetooth necesită un build nativ.'
                  : 'Nu am găsit nicio motocicletă.'}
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
  selectedDevice: null as { id: string; name: string } | null,
};

const s = StyleSheet.create({
  connectText: { color: Colors.blue, fontSize: 12, fontWeight: '600' },
  container: { backgroundColor: Colors.surface, flex: 1, padding: Spacing.xl },
  deviceIcon: {
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    height: 44,
    justifyContent: 'center',
    marginRight: 14,
    width: 44,
  },
  deviceId: { color: Colors.textMuted, fontSize: 10, marginTop: 2 },
  deviceInfo: { flex: 1 },

  deviceItem: {
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    borderWidth: 0.5,
    flexDirection: 'row',
    marginBottom: 10,
    padding: 14,
  },
  deviceName: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 16,
    textAlign: 'center',
  },
  errorBox: {
    alignItems: 'center',
    backgroundColor: '#3a1f1f',
    borderRadius: Radius.md,
    marginBottom: 20,
    padding: 16,
  },
  errorText: { color: Colors.urgent, fontSize: 13, marginBottom: 12, textAlign: 'center' },
  handle: {
    alignSelf: 'center',
    backgroundColor: Colors.border,
    borderRadius: 2,
    height: 4,
    marginBottom: Spacing.xl,
    width: 36,
  },

  header: { marginBottom: Spacing.xl },
  list: { paddingBottom: 20 },
  rescanBtn: {
    alignItems: 'center',
    backgroundColor: Colors.blue,
    borderRadius: Radius.sm,
    marginTop: 10,
    padding: 15,
  },
  rescanBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  retryBtn: { padding: 8 },
  retryText: { color: '#fff', fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },

  subtitle: { color: Colors.textSecondary, fontSize: 13 },
  title: { ...Typography.h2, marginBottom: 4 },
});
