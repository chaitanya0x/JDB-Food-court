import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation, Search } from 'lucide-react';
import type { BusinessSettings } from '../types.ts';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

interface StoreMapProps {
  settings: BusinessSettings;
  mode?: 'storefront' | 'picker';
  deliveryCoords?: { lat: number; lng: number } | null;
  onSelectDeliveryCoords?: (coords: { lat: number; lng: number; address?: string }) => void;
  heightClass?: string;
}

interface PlacesSuggestion {
  placePrediction?: {
    placeId?: string;
    text: { text: string };
    toPlace: () => {
      fetchFields: (opts: { fields: string[] }) => Promise<void>;
      location?: { lat: (() => number) | number; lng: (() => number) | number };
      formattedAddress?: string;
      displayName?: string;
    };
  };
}

function PlaceSearchInput({
  onSelectPlace,
  shopLat,
  shopLng,
}: {
  onSelectPlace: (coords: { lat: number; lng: number; address: string }) => void;
  shopLat: number;
  shopLng: number;
}) {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlacesSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const sessionTokenRef = useRef<unknown>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!placesLib) return;
    const trimmed = query.trim();
    if (!trimmed) {
      lastFetchedKeyRef.current = null;
      setSuggestions([]);
      setSearchError(null);
      setLoading(false);
      return;
    }

    const requestKey = `${trimmed}::${shopLat},${shopLng}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      }
      setLoading(true);
      setSearchError(null);
      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        includedRegionCodes: ['in'],
        locationBias: { center: { lat: shopLat, lng: shopLng }, radius: 15000 },
        sessionToken: sessionTokenRef.current as never,
      })
        .then((res: { suggestions?: PlacesSuggestion[] }) => {
          if (cancelled) return;
          setSuggestions(res.suggestions || []);
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setSuggestions([]);
          setLoading(false);
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          setSearchError('Address suggestions unavailable. Tap the map or enter address below.');
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, query, shopLat, shopLng]);

  const handlePick = useCallback(
    async (suggestion: PlacesSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();
      try {
        await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] });
        const loc = place.location;
        if (loc) {
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          const addr = place.formattedAddress || place.displayName || suggestion.placePrediction.text.text;
          onSelectPlace({ lat, lng, address: addr });
          setQuery(addr);
          setSuggestions([]);
          sessionTokenRef.current = null;
        }
      } catch (err) {
        console.error('Place detail fetch failed:', err);
        setSearchError('Could not load coordinates for that place. Try tapping the map.');
      }
    },
    [placesLib, onSelectPlace],
  );

  return (
    <div className="relative mb-3">
      <div className="relative">
        <Search className="w-4 h-4 text-[#4B1F0F]/50 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Eluru area or street (e.g. Powerpet, RR Pet)..."
          className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#4B1F0F]/20 rounded-xl focus:outline-none focus:border-[#4B1F0F]"
        />
      </div>
      {loading && <p className="text-xs text-[#4B1F0F]/60 mt-1">Searching places in Eluru...</p>}
      {searchError && <p className="text-xs text-amber-800 mt-1">{searchError}</p>}
      {suggestions.length > 0 && (
        <ul className="absolute z-30 left-0 right-0 mt-1 bg-white border border-[#4B1F0F]/15 rounded-xl shadow-lg max-h-48 overflow-y-auto divide-y divide-[#4B1F0F]/10">
          {suggestions.map((s) => {
            const pred = s.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => void handlePick(s)}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-[#FFF8EC] text-[#4B1F0F] transition-colors cursor-pointer"
                >
                  {pred.text.text}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export const StoreMap: React.FC<StoreMapProps> = ({
  settings,
  mode = 'storefront',
  deliveryCoords,
  onSelectDeliveryCoords,
  heightClass = 'h-[360px]',
}) => {
  const [showInfo, setShowInfo] = useState(true);
  const shopPos = { lat: settings.shopLat, lng: settings.shopLng };

  if (!MAPS_API_KEY) {
    return (
      <div className="rounded-2xl border border-[#4B1F0F]/15 bg-[#F3E6D2]/60 p-6 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#4B1F0F] font-semibold mb-2">
            <MapPin className="w-5 h-5 text-[#4B1F0F]" />
            <span>{settings.shopName}</span>
          </div>
          <p className="text-sm text-[#4B1F0F]/80">{settings.shopAddress}</p>
          <p className="text-xs text-[#4B1F0F]/65 mt-1">{settings.nearbyLandmarks}</p>
        </div>
        <a
          href={settings.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#4B1F0F] text-[#FFF8EC] text-sm font-medium hover:bg-[#3A170B] transition-colors w-fit"
        >
          <Navigation className="w-4 h-4" />
          <span>Open in Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
      {mode === 'picker' && onSelectDeliveryCoords && (
        <PlaceSearchInput
          onSelectPlace={onSelectDeliveryCoords}
          shopLat={settings.shopLat}
          shopLng={settings.shopLng}
        />
      )}
      <div className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-[#4B1F0F]/15 relative`}>
        <GoogleMap
          defaultCenter={shopPos}
          defaultZoom={14}
          mapId="DEMO_MAP_ID"
          gestureHandling="greedy"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
          onClick={(ev) => {
            if (mode === 'picker' && onSelectDeliveryCoords && ev.detail.latLng) {
              onSelectDeliveryCoords({
                lat: ev.detail.latLng.lat,
                lng: ev.detail.latLng.lng,
              });
            }
          }}
        >
          <AdvancedMarker
            position={shopPos}
            onClick={() => setShowInfo((v) => !v)}
            title={settings.shopName}
          >
            <Pin background="#4B1F0F" glyphColor="#F5B82E" borderColor="#F5B82E" />
          </AdvancedMarker>

          {showInfo && mode === 'storefront' && (
            <InfoWindow position={shopPos} onCloseClick={() => setShowInfo(false)}>
              <div className="p-1 max-w-[220px] text-[#4B1F0F]">
                <p className="font-semibold text-sm">{settings.shopName}</p>
                <p className="text-xs text-[#4B1F0F]/75 mt-0.5">{settings.shopAddress}</p>
                <p className="text-[11px] text-[#4B1F0F]/65 mt-1">{settings.openingHours}</p>
                <a
                  href={settings.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#4B1F0F] underline mt-1.5"
                >
                  <span>Get Directions</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </InfoWindow>
          )}

          {deliveryCoords && (
            <AdvancedMarker position={deliveryCoords} title="Delivery Location">
              <Pin background="#F5B82E" glyphColor="#4B1F0F" borderColor="#4B1F0F" />
            </AdvancedMarker>
          )}
        </GoogleMap>
      </div>
    </APIProvider>
  );
};
