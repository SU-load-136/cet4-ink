import { useEffect, useState } from 'react';

function checkLandscape(): boolean {
  if (typeof window === 'undefined') return true;
  return window.innerWidth >= 768 && window.innerWidth >= window.innerHeight;
}

export function useIsLandscape(): boolean {
  const [isLandscape, setIsLandscape] = useState<boolean>(checkLandscape);

  useEffect(() => {
    const update = () => setIsLandscape(checkLandscape());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return isLandscape;
}
