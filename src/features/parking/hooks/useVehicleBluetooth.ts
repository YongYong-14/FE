import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth';
import { isNativeDeviceMode, nativeBluetooth } from '@/services/device/bluetooth';
import { locationPermission } from '@/services/device/location';

/**
 * 연결 해제를 주차로 받아들이기 전에 기다리는 시간.
 * 기기를 연결하는 순간 잠깐 끊겼다가 다시 붙는 경우를 주차로 처리하지 않는다.
 */
const DISCONNECT_GRACE_MS = 2000;

/** OS 이벤트는 Android 저장소에 보관하며, 앱 복귀 후 최신 이벤트만 소비한다. */
export function useVehicleBluetooth({
  ready,
  onDisconnect,
  onReconnect,
}: {
  ready: boolean;
  onDisconnect: (at: string, lastConnectedAt?: number) => Promise<void>;
  onReconnect: (at: string, stateOnly?: boolean) => Promise<void>;
}) {
  const { snapshot, isLoading, loadError, updateDevice } = useSession();
  const current = useRef(snapshot);
  const handlers = useRef({ onDisconnect, onReconnect });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    current.current = snapshot;
    handlers.current = { onDisconnect, onReconnect };
  });
  const userId = snapshot.user?.id;
  const vehicleId = snapshot.vehicle?.id;
  const address = snapshot.vehicle?.bluetoothAddress?.toUpperCase();
  const enabled = Boolean(userId && vehicleId && address && snapshot.onboardingCompleted);

  useEffect(() => {
    if (!isNativeDeviceMode || isLoading || loadError || !ready) return;
    let active = true;
    let queue = Promise.resolve();
    let subscription: { remove(): void } | undefined;
    let graceTimer: ReturnType<typeof setTimeout> | undefined;
    const sync = () => {
      queue = queue
        .then(async () => {
          if (!active || AppState.currentState !== 'active') return;
          const [bluetoothPermission, location] = await Promise.all([
            nativeBluetooth.permission(),
            locationPermission(),
          ]);
          if (!active) return;
          const status =
            bluetoothPermission === 'granted'
              ? await nativeBluetooth.refresh()
              : await nativeBluetooth.snapshot();
          if (!active) return;
          const before = current.current.device;
          const event =
            enabled && bluetoothPermission === 'granted' && status.event?.address === address
              ? status.event
              : null;
          const graceLeft =
            event && !event.connected ? DISCONNECT_GRACE_MS - (Date.now() - event.at) : 0;
          const waiting = graceLeft > 0;
          const patch = {
            bluetoothPermission,
            locationPermission: location,
            bluetoothEnabled: status.enabled,
            // 대기 중에는 화면의 연결 상태도 바꾸지 않는다.
            vehicleConnected: waiting ? before.vehicleConnected : status.connected === true,
            vehicleConnectionKnown: waiting
              ? before.vehicleConnectionKnown
              : status.connected !== null,
          };
          if (
            Object.entries(patch).some(
              ([key, value]) => before[key as keyof typeof patch] !== value,
            )
          )
            await updateDevice(patch);
          if (!active) return;
          clearTimeout(graceTimer);
          if (event && waiting) {
            // 대기 시간 안에 다시 연결되면 이 해제는 처리되지 않고 연결 이벤트로 바뀐다.
            // 주차 확인을 시작한 적이 없으므로 취소 안내도 뜨지 않는다.
            graceTimer = setTimeout(sync, graceLeft);
          } else if (event) {
            const at = new Date(event.at).toISOString();
            if (event.connected) await handlers.current.onReconnect(at);
            else await handlers.current.onDisconnect(at, event.lastConnectedAt);
            if (active) await nativeBluetooth.acknowledge(event.id);
          } else if (enabled && status.connected === true) {
            // 이미 연결된 기기를 등록하거나 앱을 다시 켠 경우에도 이전 진행을 정리한다.
            await handlers.current.onReconnect(new Date().toISOString(), true);
          }
          if (active) setError(null);
        })
        .catch((cause: unknown) => {
          if (active)
            setError(
              cause instanceof Error ? cause.message : '블루투스 연결 상태를 확인하지 못했어요.',
            );
        });
    };
    void nativeBluetooth
      .track(enabled ? address! : null, enabled ? `${userId}:${vehicleId}` : null)
      .then(() => {
        if (!active) return;
        subscription = nativeBluetooth.subscribe(sync);
        sync();
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : '앱을 다시 빌드해 주세요.');
      });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    const interval = setInterval(sync, 3000);
    return () => {
      active = false;
      subscription?.remove();
      appState.remove();
      clearInterval(interval);
      clearTimeout(graceTimer);
    };
  }, [address, enabled, isLoading, loadError, ready, updateDevice, userId, vehicleId]);
  return error;
}
