import { useState, useCallback } from 'react';
import { api } from './api';
import type { LiveLocationData } from '../../shared/types';

export function useLiveLocation() {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detectLocation = useCallback(async (): Promise<LiveLocationData | null> => {
    setError(null);
    if (!navigator.geolocation) {
      setError('Location detection is not supported in this browser. Enter your address manually.');
      return null;
    }

    setLocating(true);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 30000,
        });
      });

      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const accuracyMeters = Math.round(pos.coords.accuracy);

      const geo = await api.reverseGeocode(lat, lng);
      return {
        lat: geo.lat,
        lng: geo.lng,
        address: geo.address,
        city: geo.city,
        stateRegion: geo.stateRegion,
        postalCode: geo.postalCode,
        country: geo.country,
        accuracyMeters,
        capturedAt: new Date().toISOString(),
      };
    } catch (err) {
      const code = (err as GeolocationPositionError)?.code;
      if (code === 1) {
        setError('Location permission denied. Allow location access or enter your address manually.');
      } else if (code === 2) {
        setError('Could not determine GPS position. Please try again or enter your address manually.');
      } else if (code === 3) {
        setError('Location lookup timed out. Please try again.');
      } else {
        setError('Unable to fetch live location right now.');
      }
      return null;
    } finally {
      setLocating(false);
    }
  }, []);

  return { locating, error, setError, detectLocation };
}
