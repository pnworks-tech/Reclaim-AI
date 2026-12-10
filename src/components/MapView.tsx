import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { DEFAULT_CAMPUS_CENTER, type ItemRecord } from '../types/reclaim';

interface MapViewProps {
  mode: 'picker' | 'explorer';
  items?: ItemRecord[];
  selectedPosition?: [number, number];
  onSelectPosition?: (lat: number, lng: number) => void;
  onSelectItem?: (item: ItemRecord) => void;
  radiusCenter?: [number, number] | null;
  radiusKm?: number;
  heightClass?: string;
}

function createPinIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    className: 'reclaim-custom-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:2.5px solid #111111;box-shadow:2px 2px 0px #111111;">
      <span style="transform:rotate(45deg);font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:12px;color:#111111;">${label}</span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -28],
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const MapView: React.FC<MapViewProps> = ({
  mode,
  items = [],
  selectedPosition,
  onSelectPosition,
  onSelectItem,
  radiusCenter,
  radiusKm = 0,
  heightClass = 'h-80',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const onSelectItemRef = useRef(onSelectItem);
  const onSelectPositionRef = useRef(onSelectPosition);

  onSelectItemRef.current = onSelectItem;
  onSelectPositionRef.current = onSelectPosition;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter = selectedPosition || radiusCenter || DEFAULT_CAMPUS_CENTER;
    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 15,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (onSelectPositionRef.current) {
        onSelectPositionRef.current(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      pickerMarkerRef.current = null;
    };
  }, []);

  // Update picker pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode !== 'picker' || !selectedPosition) return;

    if (!pickerMarkerRef.current) {
      pickerMarkerRef.current = L.marker(selectedPosition, {
        icon: createPinIcon('#FFD91A', '★'),
      }).addTo(map);
    } else {
      pickerMarkerRef.current.setLatLng(selectedPosition);
    }
    map.panTo(selectedPosition, { animate: true });
  }, [mode, selectedPosition]);

  // Update explorer markers + optional radius filter circle
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || mode !== 'explorer') return;

    group.clearLayers();

    if (radiusCenter && radiusKm > 0) {
      L.circle(radiusCenter, {
        radius: radiusKm * 1000,
        color: '#8056F5',
        weight: 2.5,
        fillColor: '#8056F5',
        fillOpacity: 0.12,
      }).addTo(group);

      L.marker(radiusCenter, {
        icon: createPinIcon('#FFD91A', '◎'),
      })
        .bindPopup('<strong>Search Center</strong><br/>Click anywhere on map to move')
        .addTo(group);
    }

    items.forEach((item) => {
      const isLost = item.reportType === 'lost';
      const marker = L.marker([item.latitude, item.longitude], {
        icon: createPinIcon(isLost ? '#FF4D91' : '#55CC42', isLost ? 'L' : 'F'),
      });

      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '210px';
      popupEl.innerHTML = `
        <div style="font-family:'Manrope',sans-serif;">
          ${
            item.imageUrl
              ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.itemName)}" loading="lazy" style="width:100%;height:96px;object-fit:cover;border-radius:8px;border:2px solid #111111;margin-bottom:8px;" />`
              : ''
          }
          <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:${isLost ? '#FF4D91' : '#2d8a1e'};">
            ${isLost ? 'Lost Item' : 'Found Item'} · ${escapeHtml(item.category)}
          </div>
          <div style="font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:14px;color:#111111;margin:2px 0;">
            ${escapeHtml(item.itemName)}
          </div>
          <div style="font-size:12px;color:#444;margin-bottom:4px;">${escapeHtml(item.location)}</div>
          <div style="font-size:11px;color:#555;margin-bottom:8px;">Date: ${escapeHtml(item.date)}</div>
          <button type="button" data-view-item="${escapeHtml(item.id)}" style="width:100%;padding:6px 10px;background:#FFD91A;color:#111111;border:2px solid #111111;border-radius:8px;font-weight:800;font-size:12px;cursor:pointer;">
            View Details
          </button>
        </div>
      `;

      const btn = popupEl.querySelector('[data-view-item]');
      if (btn) {
        btn.addEventListener('click', () => {
          if (onSelectItemRef.current) {
            onSelectItemRef.current(item);
          }
        });
      }

      marker.bindPopup(popupEl);
      marker.addTo(group);
    });
  }, [mode, items, radiusCenter, radiusKm]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={
        mode === 'picker'
          ? 'Interactive campus location picker map'
          : 'Interactive lost and found items map'
      }
      className={`w-full ${heightClass} rounded-2xl border-[2.5px] border-[#111111] overflow-hidden bg-[#f4f1e8]`}
    />
  );
};
