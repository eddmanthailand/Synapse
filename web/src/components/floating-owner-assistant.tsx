"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import OwnerAssistantChat from "@/components/owner-assistant-chat";

type FloatingPosition = { x: number; y: number };
export default function FloatingOwnerAssistant({
  screen,
  initialRoom,
  onClose,
}: {
  screen: "profile" | "catalog" | "showcase" | "management";
  initialRoom?:{id:string;label:string}|null;
  onClose: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{ pointer: number; dx: number; dy: number } | null>(null);
  const [position, setPosition] = useState<FloatingPosition | null>(null),
    [minimized, setMinimized] = useState(false);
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
      if (bounds) setPosition((old) => (old ? clamp(old.x, old.y) : null));
    };
    const observer = new ResizeObserver(repair);
    if (panel.current) observer.observe(panel.current);
    window.addEventListener("resize", repair);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", repair);
    };
  }, []);
  function startDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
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
        (minimized ? " is-minimized" : "")
      }
      aria-label="AI ผู้ช่วย Owner"
      style={
        position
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
          <span>✦ AI ผู้ช่วย</span>
        </button>
        <div className="admin-assistant-controls">
          <button
            type="button"
            aria-label={minimized ? "ขยาย AI ผู้ช่วย" : "ย่อ AI ผู้ช่วย"}
            aria-expanded={!minimized}
            className="assistant-icon-button"
            onClick={() => setMinimized((v) => !v)}
          >
            {minimized ? "▢" : "−"}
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
        <div className="admin-assistant-scope">
          ขอบเขต:{" "}
          {screen === "catalog"
            ? "สินค้าและวัตถุดิบ"
            : screen === "showcase"
              ? "แค็ตตาล็อกสินค้า"
              : "ข้อมูลธุรกิจ"}
        </div>
        <a className="owner-assistant-mobile-link" href="/admin/owner-assistant-mobile">เปิดผู้ช่วยเต็มจอ / ติดตั้งบนมือถือ ↗</a>
        <OwnerAssistantChat screen={screen==="management"?"mobile":screen} initialRoom={initialRoom} />
      </div>
    </aside>
  );
}
