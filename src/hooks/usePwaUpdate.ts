import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useRegisterSW } from 'virtual:pwa-register/react';

export function usePwaUpdate() {
  const [dismissed, setDismissed] = useState(false);
  const isNative = Capacitor.isNativePlatform();

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      if (!isNative) {
        console.warn('PWA Service Worker 注册异常:', error);
      }
    },
  });

  useEffect(() => {
    if (needRefresh) {
      setDismissed(false);
    }
  }, [needRefresh]);

  const applyUpdate = () => {
    void updateServiceWorker(true);
  };

  const dismissUpdate = () => {
    setDismissed(true);
    setNeedRefresh(false);
  };

  return {
    hasUpdate: !isNative && needRefresh && !dismissed,
    applyUpdate,
    dismissUpdate,
  };
}
