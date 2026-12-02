import { useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import type { SchoolLocation } from '../data/schoolLocations';
import {
  initSchoolScene,
  type FloatingLabelProjection,
  type SchoolSceneController,
} from '../scene/schoolScene';

interface SchoolMapCanvasProps {
  locations: SchoolLocation[];
  selectedId: string | null;
  showLabels: boolean;
  timeOfDay: number;
  isNightUi: boolean;
  isAdmin: boolean;
  isPickingGround: boolean;
  onSelectLocation: (id: string | null, focusCamera?: boolean) => void;
  onUpdateLocation: (id: string, patch: Partial<SchoolLocation>) => void;
  controllerRef: React.MutableRefObject<SchoolSceneController | null>;
}

export function SchoolMapCanvas({
  locations,
  selectedId,
  showLabels,
  timeOfDay,
  isNightUi,
  isAdmin,
  isPickingGround,
  onSelectLocation,
  onUpdateLocation,
  controllerRef,
}: SchoolMapCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const onSelectRef = useRef(onSelectLocation);
  const showLabelsRef = useRef(showLabels);
  const selectedIdRef = useRef(selectedId);
  const editingLabelIdRef = useRef<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [sceneUnavailable, setSceneUnavailable] = useState(false);
  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  onSelectRef.current = onSelectLocation;
  showLabelsRef.current = showLabels;
  selectedIdRef.current = selectedId;
  editingLabelIdRef.current = editingLabelId;

  useEffect(() => {
    if (!isAdmin) {
      setEditingLabelId(null);
    }
  }, [isAdmin]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let controller: SchoolSceneController;
    try {
      controller = initSchoolScene(container);
    } catch (error) {
      console.error('Could not initialize the 3D school map:', error);
      container.replaceChildren();
      setSceneUnavailable(true);
      return;
    }
    controllerRef.current = controller;

    controller.setOnSelectLocation((id) => {
      onSelectRef.current(id, true);
    });

    const occupied: number[] = [];
    controller.setLabelsUpdater((projections: FloatingLabelProjection[], overview) => {
      const visibleMode = showLabelsRef.current;
      const activeId = selectedIdRef.current;
      const editingId = editingLabelIdRef.current;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      occupied.length = 0;

      const placeLabel = (p: FloatingLabelProjection) => {
        const el = labelRefs.current[p.id];
        if (!el) return;

        const inBounds =
          p.visible &&
          p.x > -40 &&
          p.x < cw + 40 &&
          p.y > -30 &&
          p.y < ch + 30;

        if (!visibleMode || !inBounds) {
          el.style.visibility = 'hidden';
          el.style.pointerEvents = 'none';
          return;
        }

        const isActive = activeId === p.id || editingId === p.id;
        let x = Math.round(p.x);
        let y = Math.round(p.y);
        if (overview) {
          const width = el.offsetWidth;
          const height = el.offsetHeight;
          const anchorX = x;
          const anchorY = y;
          const centeredX = Math.max(width / 2 + 4, Math.min(cw - width / 2 - 4, anchorX));
          const place = (center: number, bottom: number) => {
            const left = center - width / 2 - 3;
            const right = center + width / 2 + 3;
            const top = bottom - height;
            if (left < 1 || right > cw - 1 || top < 4 || bottom > ch - 4) return false;
            for (let i = 0; i < occupied.length; i += 4) {
              if (left < occupied[i + 2] && right > occupied[i] && top < occupied[i + 3] && bottom > occupied[i + 1]) {
                return false;
              }
            }
            x = center;
            y = bottom;
            occupied.push(left, top - 2, right, bottom + 2);
            return true;
          };
          if (
            !place(centeredX, anchorY - 3) &&
            !place(centeredX, anchorY + height + 6) &&
            !place(anchorX - width / 2 - 7, anchorY + height / 2) &&
            !place(anchorX + width / 2 + 7, anchorY + height / 2)
          ) {
            el.style.visibility = 'hidden';
            el.style.pointerEvents = 'none';
            return;
          }
        }

        const depthFade = p.distance > 125 ? Math.max(0.45, 1 - (p.distance - 125) / 50) : 1;
        el.style.visibility = 'visible';
        el.style.opacity = String(isActive || overview ? 1 : depthFade);
        el.style.pointerEvents = 'auto';
        el.style.zIndex = editingId === p.id ? '30' : isActive ? '25' : String(Math.max(1, Math.round(200 - p.distance)));
        el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
      };

      const priority = overview ? projections.find(({ id }) => id === (editingId ?? activeId)) : undefined;
      if (priority) placeLabel(priority);
      for (const projection of projections) {
        if (projection !== priority) placeLabel(projection);
      }
    });

    const canvasEl = container.querySelector('canvas');
    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => {
      setContextLost(false);
    };
    canvasEl?.addEventListener('webglcontextlost', handleLost);
    canvasEl?.addEventListener('webglcontextrestored', handleRestored);

    return () => {
      canvasEl?.removeEventListener('webglcontextlost', handleLost);
      canvasEl?.removeEventListener('webglcontextrestored', handleRestored);
      controller.dispose();
      controllerRef.current = null;
    };
  }, [controllerRef]);

  // Sync dynamic locations list to Three.js scene
  useEffect(() => {
    controllerRef.current?.updateLocations(locations);
  }, [locations, controllerRef]);

  // Sync time of day without recreating WebGL scene
  useEffect(() => {
    controllerRef.current?.setTimeOfDay(timeOfDay);
  }, [timeOfDay, controllerRef]);

  const commitInlineLabelEdit = (loc: SchoolLocation) => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== loc.shortName) {
      const shouldSyncFullName = loc.name === loc.shortName;
      onUpdateLocation(loc.id, {
        shortName: trimmed,
        ...(shouldSyncFullName ? { name: trimmed } : {}),
      });
    }
    setEditingLabelId(null);
  };

  if (sceneUnavailable) {
    return (
      <div className="flex h-full items-center justify-center bg-sky-50 px-6 text-center text-slate-900">
        <div className="max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-sm" role="status">
          <h2 className="text-base font-semibold">ไม่สามารถเปิดมุมมอง 3 มิติได้</h2>
          <p className="mt-2 text-sm text-slate-600">เลือกสถานที่จากเมนูอาคารและสถานที่ได้ตามปกติ</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Isolated WebGL mount container */}
      <div
        ref={mountRef}
        className={`h-full w-full ${
          isPickingGround ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* Floating Thai Building Labels projected from 3D world coordinates */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {locations.map((loc) => {
          const isSelected = selectedId === loc.id;
          const isEditing = isAdmin && editingLabelId === loc.id;

          return (
            <div
              key={loc.id}
              ref={(el) => {
                labelRefs.current[loc.id] = el;
              }}
              style={{
                opacity: 0,
                visibility: 'hidden',
                willChange: 'transform, opacity',
              }}
              className="absolute top-0 left-0"
            >
              {isEditing ? (
                <div
                  className={`flex items-center gap-1.5 rounded-lg border-2 border-amber-400 px-2 py-1 shadow-xl ${
                    isNightUi ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'
                  }`}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm border border-black/15"
                    style={{ backgroundColor: loc.accentColor }}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={draftName}
                    autoFocus
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={() => commitInlineLabelEdit(loc)}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitInlineLabelEdit(loc);
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        setEditingLabelId(null);
                      }
                    }}
                    className="w-36 bg-transparent text-xs font-semibold focus:outline-none"
                    aria-label={`แก้ไขชื่อ ${loc.shortName}`}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (isAdmin) {
                      setDraftName(loc.shortName);
                      setEditingLabelId(loc.id);
                      onSelectLocation(loc.id, false);
                    } else {
                      controllerRef.current?.focusLocation(loc.id);
                      onSelectLocation(loc.id, true);
                    }
                  }}
                  className={`group flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap shadow-md transition-colors duration-150 sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-xs focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-lg'
                      : isAdmin
                        ? isNightUi
                          ? 'border-amber-400/70 bg-slate-900/94 text-amber-100 hover:border-amber-300 hover:bg-slate-800'
                          : 'border-amber-500/75 bg-white/95 text-slate-900 hover:border-amber-600 hover:bg-amber-50'
                        : isNightUi
                          ? 'border-slate-600/90 bg-slate-900/92 text-slate-100 hover:border-amber-400 hover:bg-slate-800'
                          : 'border-slate-300/90 bg-white/94 text-slate-800 hover:border-sky-500 hover:bg-sky-50'
                  }`}
                  title={
                    isAdmin
                      ? `คลิกเพื่อพิมพ์แก้ไขชื่อ "${loc.shortName}"`
                      : `คลิกเพื่อซูมดู ${loc.name}`
                  }
                >
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm border border-black/15"
                    style={{ backgroundColor: loc.accentColor }}
                    aria-hidden="true"
                  />
                  <span>{loc.shortName}</span>
                  {isAdmin && (
                    <Pencil className="h-3 w-3 shrink-0 opacity-65 group-hover:opacity-100" />
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Ground-pick mode helper banner */}
      {isPickingGround && (
        <div className="pointer-events-none fixed top-24 left-1/2 z-40 max-w-[90vw] -translate-x-1/2 rounded-xl border border-amber-400 bg-amber-500 px-3.5 py-2 text-center text-[11px] font-bold text-slate-950 shadow-xl sm:top-20 sm:px-4 sm:text-xs">
          แตะหรือคลิกบนแผนที่ 3 มิติ เพื่อกำหนดตำแหน่งของจุดนี้
        </div>
      )}

      {/* Graceful WebGL context-lost fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/95 p-6 text-center text-white">
          <div className="max-w-sm rounded-xl border border-slate-700 bg-slate-800 p-6">
            <h2 className="text-lg font-semibold">กำลังกู้คืนมุมมอง 3 มิติ</h2>
            <p className="mt-2 text-sm text-slate-300">
              กรุณารอสักครู่หรือรีเฟรชหน้าเว็บหากแผนที่ไม่แสดงผล
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
