"use client";

import { useEffect, useRef, useState } from "react";
import { loadGoogleBusinessMap, onGoogleMapAuthError } from "@/lib/google-business-map";
import { parseBusinessPin, parseBusinessPlace, type BusinessPin, type BusinessPlace } from "@/lib/business-pin";

type Props = { pin: BusinessPin | null; savedPlaceId?: string; initialSearch?:string; onSelect: (pin: BusinessPin, place?: BusinessPlace) => void; onRestorePreview: (pin: BusinessPin, place: BusinessPlace) => void };
const fallback = { lat: 13.7563, lng: 100.5018 };
const toPosition = (pin: BusinessPin) => ({ lat: Number(pin.latitude), lng: Number(pin.longitude) });

export default function BusinessLiveMap({ pin, savedPlaceId, initialSearch, onSelect, onRestorePreview }: Props) {
  const canvas = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const marker = useRef<google.maps.Marker | null>(null);
  const latestPin = useRef(pin);
  const [status, setStatus] = useState<"loading"|"ready"|"unconfigured"|"error">("loading");
  const [searchError, setSearchError] = useState(false);
  const [assistantPlaces,setAssistantPlaces]=useState<{label:string;pick:()=>Promise<void>}[]>([]);
  useEffect(() => { latestPin.current = pin; }, [pin]);

  useEffect(() => {
    let active = true, authFailed = false, selection = 0;
    const listeners: google.maps.MapsEventListener[] = [];
    let autocomplete: google.maps.places.PlaceAutocompleteElement | undefined;
    const authCleanup = onGoogleMapAuthError(() => { authFailed = true; if (active) setStatus("error"); });
    const select = (position?: google.maps.LatLng | null, place?: BusinessPlace) => {
      if (!active || !position) return;
      const next = parseBusinessPin(position.lat().toFixed(6), position.lng().toFixed(6));
      if (next) onSelect(next, place);
    };
    const init = async () => {
      try {
        const response = await fetch("/api/admin/business-map-config", { cache: "no-store" });
        if (!response.ok) throw new Error("map config unavailable");
        const { browserKey } = await response.json() as { browserKey: string | null };
        if (!active) return;
        if (!browserKey) { setStatus("unconfigured"); return; }
        const maps = await loadGoogleBusinessMap(browserKey);
        const [{ Map }, { Marker }, { PlaceAutocompleteElement, Place, AutocompleteSuggestion, AutocompleteSessionToken }] = await Promise.all([
          maps.importLibrary("maps") as Promise<google.maps.MapsLibrary>,
          maps.importLibrary("marker") as Promise<google.maps.MarkerLibrary>,
          maps.importLibrary("places") as Promise<google.maps.PlacesLibrary>,
        ]);
        if (!active || authFailed || !canvas.current || !search.current) return;
        const initial = latestPin.current;
        const instance = new Map(canvas.current, {
          center: initial ? toPosition(initial) : fallback, zoom: initial ? 16 : 11,
          mapTypeControl: false, streetViewControl: false, fullscreenControl: false,
          gestureHandling: "cooperative",
        });
        map.current = instance;
        const placed = new Marker({ map: initial ? instance : null, position: initial ? toPosition(initial) : undefined, draggable: true, title: "ตำแหน่งธุรกิจ" });
        marker.current = placed;
        listeners.push(instance.addListener("click", (event: google.maps.MapMouseEvent) => {
          selection++;
          const placeId = (event as google.maps.IconMouseEvent).placeId;
          if (placeId) { (event as google.maps.IconMouseEvent).stop(); const place = parseBusinessPlace(placeId); if (place) select(event.latLng, place); }
          else select(event.latLng);
        }), placed.addListener("dragend", (event: google.maps.MapMouseEvent) => {
          selection++; select(event.latLng);
        }));
        autocomplete = new PlaceAutocompleteElement({ includedRegionCodes: ["th"] });
        autocomplete.setAttribute("aria-label", "ค้นหาชื่อสถานที่หรือที่อยู่");
        autocomplete.addEventListener("gmp-select", async (event: google.maps.places.PlacePredictionSelectEvent) => {
          const request = ++selection;
          setSearchError(false);
          try {
            const place = event.placePrediction.toPlace();
            const identity = parseBusinessPlace(event.placePrediction.placeId);
            if (!identity) throw new Error("missing Place ID");
            // Location only: do not request Pro/Enterprise fields or photo/review data.
            await place.fetchFields({ fields: ["location"] });
            if (active && request === selection && place.location) {
              select(place.location, identity);
              instance.setZoom(16);
            }
          } catch { if (active && request === selection) setSearchError(true); }
        });
        autocomplete.addEventListener("gmp-error", () => { if (active) setSearchError(true); });
        search.current.replaceChildren(autocomplete);
        if (active && !authFailed) setStatus("ready");
        if(initialSearch?.trim()){
          try {
            const {suggestions}=await AutocompleteSuggestion.fetchAutocompleteSuggestions({input:initialSearch.trim().slice(0,200),includedRegionCodes:["th"],sessionToken:new AutocompleteSessionToken()});
            if(active)setAssistantPlaces(suggestions.flatMap(s=>s.placePrediction?[{label:s.placePrediction.text.toString(),pick:async()=>{
              const request=++selection;setSearchError(false);
              try{const place=s.placePrediction!.toPlace(),identity=parseBusinessPlace(s.placePrediction!.placeId);if(!identity)throw Error("missing place");await place.fetchFields({fields:["location"]});if(active&&request===selection&&place.location){select(place.location,identity);instance.setZoom(16);setAssistantPlaces([]);}}catch{if(active)setSearchError(true);}
            }}]:[]).slice(0,5));
          }catch{if(active)setSearchError(true);}
        }
        if (savedPlaceId) {
          const request = ++selection;
          try {
            const saved = new Place({ id: savedPlaceId });
            await saved.fetchFields({ fields: ["location"] });
            const identity = parseBusinessPlace(savedPlaceId);
            if (active && request === selection && saved.location && identity && !latestPin.current) { const preview = parseBusinessPin(saved.location.lat().toFixed(6), saved.location.lng().toFixed(6)); if (preview) onRestorePreview(preview, identity); instance.setZoom(16); }
          } catch { if (active && request === selection) setSearchError(true); }
        }
      } catch { if (active) setStatus("error"); }
    };
    void init();
    return () => {
      active = false;
      authCleanup();
      for (const listener of listeners) listener.remove();
      autocomplete?.remove();
      marker.current?.setMap(null);
      marker.current = null;
      map.current = null;
    };
  }, [onSelect, savedPlaceId, onRestorePreview,initialSearch]);

  useEffect(() => {
    if (status !== "ready" || !map.current || !marker.current) return;
    if (status === "ready") google.maps.event?.trigger(map.current, "resize");
    if (pin) {
      const position = toPosition(pin);
      marker.current.setPosition(position);
      marker.current.setMap(map.current);
      map.current.panTo(position);
    } else marker.current.setMap(null);
  }, [pin?.latitude, pin?.longitude, status]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div className="pin-map-placeholder">
    <div className="pin-search">
      <span>ค้นหาชื่อสถานที่หรือที่อยู่</span>
      <div ref={search} className="pin-live-search" hidden={status !== "ready"} />
      {status !== "ready" && <input type="search" aria-label="ค้นหาชื่อสถานที่หรือที่อยู่" disabled placeholder={status === "loading" ? "กำลังโหลดแผนที่…" : "ค้นหาไม่ได้ชั่วคราว"} />}
    </div>
    {assistantPlaces.length>0&&<div className="pin-search" aria-label="ผลค้นหาจาก AI ผู้ช่วย"><strong>เลือกสถานที่ที่ยืนยันได้</strong>{assistantPlaces.map((p,i)=><button key={i} type="button" className="pin-secondary" onClick={()=>void p.pick()}>{p.label}</button>)}</div>}
    <div ref={canvas} className="pin-live-map" hidden={status !== "ready"} aria-label="แผนที่เลือกตำแหน่งธุรกิจ" />
    {status === "ready" ? <p className="pin-map-hint">แตะตำแหน่งบนแผนที่หรือเลื่อนหมุดเพื่อปรับพิกัด</p> :
      <div className="pin-map-empty" role="status">
        <span className="pin-map-marker" aria-hidden="true">⌖</span>
        <strong>{status === "loading" ? "กำลังโหลด Google Maps" : status === "unconfigured" ? "แผนที่ยังไม่ได้ตั้งค่า" : "เชื่อมต่อ Google Maps ไม่สำเร็จ"}</strong>
        <p>สามารถระบุพิกัดเองได้โดยไม่ต้องใช้แผนที่</p>
        <a href="https://www.google.com/maps" target="_blank" rel="noopener noreferrer">เปิด Google Maps เพื่อหาพิกัด ↗</a>
      </div>}
    {searchError && <p className="pin-error" role="status">ค้นหาสถานที่ไม่สำเร็จ กรุณาลองใหม่หรือแตะหมุดเอง</p>}
  </div>;
}
