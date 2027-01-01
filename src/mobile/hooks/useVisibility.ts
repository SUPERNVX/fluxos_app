import { useState, useEffect } from 'react';

/**
 * Track document visibility state. Returns true when the app is in the background.
 */
export function useVisibility(): boolean {
  const [isInBackground, setIsInBackground] = useState(false);

  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsInBackground(document.hidden);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return isInBackground;
}
