"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import OwnerAssistantChat from "@/components/owner-assistant-chat";
import {ownerCapabilities,type OwnerScreen} from "@/lib/owner-capabilities";

type FloatingPosition = { x: number; y: number };
export default function FloatingOwnerAssistant({
  screen,
  initialRoom,
  onClose,
  onNavigate,
}: {
  screen: OwnerScreen;
  initialRoom?:{id:string;label:string}|null;
  onClose: () => void;
  onNavigate?:(path:string)=>boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{ pointer: number; dx: number; dy: number } | null>(null);
  const [position, setPosition] = useState<FloatingPosition | null>(null),
    [minimized, setMinimized] = useState(false), [maximized,setMaximized]=useState(false);
  useEffect(()=>{const open=()=>{setMinimized(false);setMaximized(false)};window.addEventListener("owner-assistant-open-job",open);return()=>window.removeEventListener("owner-assistant-open-job",open)},[]);
  function clamp(x: number, y: number) {
    const bounds = panel.current?.getBoundingClientRect();
    return {
      x: Math.max(
        8,
        Math.min(x, window.innerWidth - (bounds?.width ?? 340) - 8),
      ),
      y: Math.max(
        8,
        Math.min(y, window.innerHeight - (bounds?.height ?? 420) - 8),
      ),
    };
  }
  useEffect(() => {
    const repair = () => {
      const bounds = panel.current?.getBoundingClientRect();
      if (bounds&&!maximized) setPosition((old) => (old ? clamp(old.x, old.y) : null));
    };
    const observer = new ResizeObserver(repair);
    if (panel.current) observer.observe(panel.current);
    window.addEventListener("resize", repair);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", repair);
    };
  }, [maximized]);
  function startDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0||maximized) return;
    const bounds = panel.current?.getBoundingClientRect();
    if (!bounds) return;
    drag.current = {
      pointer: event.pointerId,
      dx: event.clientX - bounds.left,
      dy: event.clientY - bounds.top,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setPosition(clamp(bounds.left, bounds.top));
  }
  function moveDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    if (drag.current?.pointer === event.pointerId)
      setPosition(
        clamp(event.clientX - drag.current.dx, event.clientY - drag.current.dy),
      );
  }
  function stopDrag() {
    drag.current = null;
  }
  function moveKeys(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if(maximized)return;
    const step = event.shiftKey ? 60 : 20;
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (!delta[event.key]) return;
    event.preventDefault();
    const bounds = panel.current?.getBoundingClientRect();
    if (bounds)
      setPosition(
        clamp(
          bounds.left + delta[event.key][0],
          bounds.top + delta[event.key][1],
        ),
      );
  }
  return (
    <aside
      ref={panel}
      className={
        "admin-assistant-panel owner-floating-assistant" +
        (minimized ? " is-minimized" : "")+(maximized?" is-maximized":"")
      }
      aria-label="AI ผู้ช่วย Owner"
      style={
        position&&!maximized
          ? { left: position.x, top: position.y, right: "auto", bottom: "auto" }
          : undefined
      }
    >
      <header className="admin-assistant-header">
        <button
          type="button"
          className="owner-assistant-drag"
          aria-label="ลากย้าย AI ผู้ช่วย (ใช้ปุ่มลูกศรได้)"
          title="ลากเพื่อย้ายตำแหน่ง"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={stopDrag}
          onPointerCancel={stopDrag}
          onLostPointerCapture={stopDrag}
          onKeyDown={moveKeys}
        >
          <span aria-hidden="true" className="owner-assistant-grip">
            ⠿
          </span>
          <span className="owner-assistant-title">✦ AI ผู้ช่วย: {screen==="webchat"?ownerCapabilities.customers.label:ownerCapabilities[screen].label}</span>
        </button>
        <div className="admin-assistant-controls">
          <button
            type="button"
            aria-label={minimized ? "ขยาย AI ผู้ช่วย" : "ย่อ AI ผู้ช่วย"}
            aria-expanded={!minimized}
            className="assistant-icon-button"
            onClick={() => {setMaximized(false);setMinimized((v) => !v)}}
          >
            {minimized ? "▢" : "−"}
          </button>
          <button type="button" className="assistant-icon-button" aria-label={maximized?"คืนขนาด AI ผู้ช่วย":"ขยาย AI ผู้ช่วยเต็มจอ"} title={maximized?"คืนขนาดเดิม":"ขยายเต็มจอ"} aria-pressed={maximized} onClick={()=>{setMinimized(false);setMaximized(v=>!v)}}>
            <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">{maximized?<><path d="M7 3h10v10"/><rect x="3" y="7" width="10" height="10" rx=".5"/></>:<rect x="4" y="4" width="12" height="12" rx=".5"/>}</svg>
          </button>
          <button
            type="button"
            aria-label="ปิด AI ผู้ช่วย"
            className="assistant-icon-button"
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </header>
      <div className="admin-assistant-body" hidden={minimized}>
        <OwnerAssistantChat onNavigate={onNavigate} screen={screen==="profile"||screen==="catalog"||screen==="showcase"?screen:"mobile"} managementScope={{target:screen,title:screen==="webchat"?ownerCapabilities.customers.label:ownerCapabilities[screen].label}} initialRoom={initialRoom} />
      </div>
    </aside>
  );
}
