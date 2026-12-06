'use client';

import { useEffect, useState } from 'react';
import { MapPin, Navigation, X, RefreshCw } from 'lucide-react';
import { privateApi } from '@/http/api/privateApi';

const LOCATION_PROMPT_KEY = 'roomkhoj-location-prompt-state';
const LOCATION_DISMISS_MS = 24 * 60 * 60 * 1000;
const VIEWER_LOCATION_KEY = 'roomkhoj-viewer-location';

export function AutoLocationUpdate() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [hasSavedLocation, setHasSavedLocation] = useState(false);

  const saveLocation = ({ coords }: GeolocationPosition) => {
    const location = {
      latitude: coords.latitude,
      longitude: coords.longitude,
      updatedAt: Date.now(),
    };
    localStorage.setItem(VIEWER_LOCATION_KEY, JSON.stringify(location));
    privateApi.post('/user/location', {
      latitude: coords.latitude,
      longitude: coords.longitude,
    }).catch(() => undefined);
    localStorage.setItem(LOCATION_PROMPT_KEY, JSON.stringify({ status: 'granted', at: Date.now() }));
    setHasSavedLocation(true);
    setOpen(false);
    setLoading(false);
    setMessage('');
    window.dispatchEvent(new Event('roomkhoj-location-updated'));
    if (!sessionStorage.getItem('roomkhoj-location-feed-refreshed')) {
      sessionStorage.setItem('roomkhoj-location-feed-refreshed', '1');
      window.location.reload();
    }
  };

  const requestLocation = () => {
    if (!('geolocation' in navigator)) {
      setMessage('यो browser मा GPS उपलब्ध छैन। पहिले सेभ भएको location परिवर्तन हुँदैन।');
      return;
    }
    setLoading(true);
    setMessage('');
    navigator.geolocation.getCurrentPosition(saveLocation, (error) => {
      setLoading(false);
      // A denied/failed request must never erase or replace the last saved location.
      if (error.code === error.PERMISSION_DENIED) {
        localStorage.setItem(LOCATION_PROMPT_KEY, JSON.stringify({ status: 'denied', at: Date.now() }));
        setMessage('Permission बन्द छ। तपाईंको पुरानो saved location नै प्रयोग हुन्छ।');
      } else {
        setMessage('अहिले location उपलब्ध भएन। पुरानो saved location नै प्रयोग हुन्छ।');
      }
    }, { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 });
  };

  useEffect(() => {
    try {
      setHasSavedLocation(Boolean(localStorage.getItem(VIEWER_LOCATION_KEY)));
      const raw = localStorage.getItem(LOCATION_PROMPT_KEY);
      const state = raw ? JSON.parse(raw) : null;
      if (state?.status === 'granted') return;
      if (state?.at && Date.now() - Number(state.at) < LOCATION_DISMISS_MS) return;
    } catch {
      // Invalid old state: safely show the website consent card again.
    }
    setOpen(true);
  }, []);

  if (!open && !hasSavedLocation) return null;

  return <>
    {!open && hasSavedLocation && (
      <button
        type="button"
        onClick={() => { setMessage(''); setOpen(true); }}
        className="fixed bottom-24 right-3 z-[80] flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-lg"
        aria-label="Update saved location"
      >
        <MapPin className="h-4 w-4 text-red-600" />
        Update Location
      </button>
    )}
    {open && (
      <div className="fixed inset-0 z-[100] flex items-end bg-black/45 p-4 pb-20 sm:items-center sm:pb-4 sm:justify-center">
        <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
          <button onClick={() => setOpen(false)} className="float-right rounded-full p-1 text-slate-400" aria-label="Close location dialog"><X className="h-5 w-5" /></button>
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600"><MapPin className="h-7 w-7" /></div>
          <h2 className="text-xl font-bold text-slate-900">{hasSavedLocation ? 'Saved location परिवर्तन गर्ने?' : 'तपाईं नजिकका room खोजौँ'}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {hasSavedLocation
              ? 'तपाईंको पुरानो location नै Feed मा प्रयोग भइरहेको छ। नयाँ ठाउँमा गए पनि तपाईंले Update Location थिचेर अनुमति नदिएसम्म यो परिवर्तन हुँदैन।'
              : 'तपाईंको अनुमति दिएपछि location सेभ हुन्छ र नजिकका खाली room देखाउन प्रयोग हुन्छ।'}
            {' '}RoomKhoj ले background मा live tracking गर्दैन।
          </p>
          <button onClick={requestLocation} disabled={loading} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-4 py-3 font-semibold text-white disabled:opacity-60">
            {hasSavedLocation ? <RefreshCw className="h-5 w-5" /> : <Navigation className="h-5 w-5" />}
            {loading ? 'Location खोज्दै...' : hasSavedLocation ? 'Update Location' : 'Enable location'}
          </button>
          <button onClick={() => setOpen(false)} className="mt-3 w-full py-2 text-sm font-medium text-slate-500">
            पुरानै location राख्नुहोस्
          </button>
          {message && <p className="mt-3 text-center text-sm text-amber-700">{message}</p>}
        </section>
      </div>
    )}
  </>;
}
