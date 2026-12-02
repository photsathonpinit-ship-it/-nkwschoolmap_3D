import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminAuthModal, type AdminAuthModalMode } from './components/AdminAuthModal';
import { MapHUD } from './components/MapHUD';
import { SchoolMapCanvas } from './components/SchoolMapCanvas';
import {
  cloneDefaultLocations,
  DEFAULT_SCHOOL_TITLE,
  sanitizeSchoolDataPayload,
  type SchoolLocation,
} from './data/schoolLocations';
import type { SchoolSceneController } from './scene/schoolScene';

export default function App() {
  const controllerRef = useRef<SchoolSceneController | null>(null);
  const [schoolTitle, setSchoolTitle] = useState<string>(DEFAULT_SCHOOL_TITLE);
  const [locations, setLocations] = useState<SchoolLocation[]>(() => cloneDefaultLocations());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [timeOfDay, setTimeOfDay] = useState(0.28);

  // Admin auth state: token in memory + server-verified HttpOnly session cookie across reloads until explicit logout
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [sessionAuthenticated, setSessionAuthenticated] = useState(false);
  const [usesEnvSecret, setUsesEnvSecret] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AdminAuthModalMode>('login');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isPickingGround, setIsPickingGround] = useState(false);
  const [activePanDir, setActivePanDir] = useState<{ x: number; z: number }>({ x: 0, z: 0 });

  const isAdmin = Boolean(adminToken) || sessionAuthenticated;
  const isNightUi = timeOfDay >= 0.7;
  const dirtyVersionRef = useRef(0);
  const savedVersionRef = useRef(0);
  const heldKeysRef = useRef<Set<string>>(new Set());
  const dpadDirRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const dpadHoldTimerRef = useRef<number | null>(null);

  const syncCombinedPan = useCallback(() => {
    const keys = heldKeysRef.current;
    let kx = 0;
    let kz = 0;
    if (keys.has('ArrowLeft')) kx -= 1;
    if (keys.has('ArrowRight')) kx += 1;
    if (keys.has('ArrowUp')) kz += 1;
    if (keys.has('ArrowDown')) kz -= 1;

    const dx = Math.max(-1, Math.min(1, kx + dpadDirRef.current.x));
    const dz = Math.max(-1, Math.min(1, kz + dpadDirRef.current.z));
    setActivePanDir({ x: dx, z: dz });
    controllerRef.current?.setPanInput(dx, dz);
  }, []);

  // Keyboard arrow keys (↑ ↓ ← →) to pan around the 3D map
  useEffect(() => {
    const isEditableOrSlider = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (target.isContentEditable) return true;
      if (target.getAttribute('role') === 'slider') return true;
      return false;
    };

    const isArrowKey = (key: string) =>
      key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isArrowKey(e.key)) return;
      if (authModalOpen || isEditableOrSlider(e.target) || isEditableOrSlider(document.activeElement)) {
        return;
      }
      e.preventDefault();
      if (!heldKeysRef.current.has(e.key)) {
        heldKeysRef.current.add(e.key);
        syncCombinedPan();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!isArrowKey(e.key)) return;
      if (heldKeysRef.current.delete(e.key)) {
        syncCombinedPan();
      }
    };

    const onBlur = () => {
      if (heldKeysRef.current.size > 0) {
        heldKeysRef.current.clear();
        syncCombinedPan();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [authModalOpen, syncCombinedPan]);

  // Load authoritative map data & restore persisted Admin session status on startup
  useEffect(() => {
    let cancelled = false;
    fetch('/api/map', { credentials: 'same-origin', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { schoolTitle?: string | null; locations?: unknown } | null) => {
        if (cancelled || !data) return;
        if (data.schoolTitle && Array.isArray(data.locations)) {
          const sanitized = sanitizeSchoolDataPayload(data);
          setSchoolTitle(sanitized.schoolTitle);
          setLocations(sanitized.locations);
        }
      })
      .catch(() => {
        // Keep built-in defaults if server is unreachable
      });

    fetch('/api/admin/status', { credentials: 'same-origin', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((status: { configured?: boolean; usesEnvSecret?: boolean; authenticated?: boolean } | null) => {
        if (cancelled || !status) return;
        setUsesEnvSecret(Boolean(status.usesEnvSecret));
        if (status.authenticated) {
          setSessionAuthenticated(true);
        } else if (!status.configured) {
          // First run: immediately invite owner to set Admin passcode and enter Admin Mode
          setAuthModalMode('claim');
          setAuthModalOpen(true);
        }
      })
      .catch(() => {
        // Ignore transient startup status check errors
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist Admin edits to server (via HttpOnly session cookie and/or Bearer token)
  useEffect(() => {
    if (!isAdmin) return;
    if (dirtyVersionRef.current === savedVersionRef.current) return;

    const targetVersion = dirtyVersionRef.current;
    setSaveStatus('saving');

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/map', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
          },
          body: JSON.stringify({ schoolTitle, locations }),
        });

        if (res.status === 401) {
          setAdminToken(null);
          setSessionAuthenticated(false);
          setIsPickingGround(false);
          setSaveStatus('idle');
          setAuthModalMode('login');
          setAuthModalOpen(true);
          return;
        }

        if (!res.ok) {
          setSaveStatus('error');
          return;
        }

        savedVersionRef.current = targetVersion;
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [isAdmin, adminToken, schoolTitle, locations]);

  // Sync ground pick callback with Three.js scene
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;

    if (!isAdmin || !isPickingGround || !selectedId) {
      controller.setGroundPickCallback(null);
      return;
    }

    controller.setGroundPickCallback((pos) => {
      dirtyVersionRef.current += 1;
      setLocations((prev) =>
        prev.map((loc) =>
          loc.id === selectedId
            ? {
                ...loc,
                position: pos,
                lookAt: [pos[0], 1.5, pos[2]],
              }
            : loc
        )
      );
      setIsPickingGround(false);
    });

    return () => {
      controller.setGroundPickCallback(null);
    };
  }, [isAdmin, isPickingGround, selectedId]);

  const handleSelectLocation = useCallback((id: string | null, focusCamera = true) => {
    setSelectedId(id);
    setIsPickingGround(false);
    if (id && focusCamera) {
      controllerRef.current?.focusLocation(id);
    }
  }, []);

  const handleResetOverview = useCallback(() => {
    setSelectedId(null);
    setIsPickingGround(false);
    controllerRef.current?.resetOverview();
  }, []);

  const handleToggleLabels = useCallback(() => {
    setShowLabels((prev) => !prev);
  }, []);

  const handleChangeTimeOfDay = useCallback((value: number) => {
    setTimeOfDay(value);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedId(null);
    setIsPickingGround(false);
  }, []);

  const handleToggleAdmin = useCallback(() => {
    if (isAdmin) {
      const currentToken = adminToken;
      setAdminToken(null);
      setSessionAuthenticated(false);
      setIsPickingGround(false);
      setSaveStatus('idle');
      fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
        },
      }).catch(() => {
        // Ignore network errors during logout cleanup
      });
    } else {
      setAuthModalMode('login');
      setAuthModalOpen(true);
    }
  }, [isAdmin, adminToken]);

  const handleOpenChangePassword = useCallback(() => {
    if (!isAdmin) return;
    setAuthModalMode('change-password');
    setAuthModalOpen(true);
  }, [isAdmin]);

  const handleAuthenticated = useCallback((token: string, envFlag: boolean) => {
    setAdminToken(token);
    setSessionAuthenticated(true);
    setUsesEnvSecret(envFlag);
    setAuthModalOpen(false);
    setSaveStatus('idle');
  }, []);

  const handleChangeSchoolTitle = useCallback(
    (title: string) => {
      if (!isAdmin) return;
      dirtyVersionRef.current += 1;
      setSchoolTitle(title);
    },
    [isAdmin]
  );

  const handleUpdateLocation = useCallback(
    (id: string, patch: Partial<SchoolLocation>) => {
      if (!isAdmin) return;
      dirtyVersionRef.current += 1;
      setLocations((prev) =>
        prev.map((loc) => (loc.id === id ? { ...loc, ...patch } : loc))
      );
    },
    [isAdmin]
  );

  const handleAddLocation = useCallback(() => {
    if (!isAdmin) return;
    const view = controllerRef.current?.getCameraView();
    const tx = view ? view.lookAt[0] : 0;
    const tz = view ? view.lookAt[2] : 0;
    const newId = `custom-${Date.now()}`;
    const newLoc: SchoolLocation = {
      id: newId,
      name: 'สถานที่ใหม่ (คลิกเพื่อแก้ไข)',
      shortName: 'จุดใหม่',
      category: 'facility',
      zoneLabel: 'จุดที่เพิ่มใหม่',
      description: 'รายละเอียดสถานที่เพิ่มเติมในโรงเรียนอนุบาลหนองควาย',
      position: [tx, 0, tz],
      labelY: 5.5,
      cameraPos: view ? view.cameraPos : [tx + 15, 20, tz + 20],
      lookAt: [tx, 1.5, tz],
      accentColor: '#F59E0B',
      isCustom: true,
    };
    dirtyVersionRef.current += 1;
    setLocations((prev) => [...prev, newLoc]);
    setSelectedId(newId);
    setShowLabels(true);
    setIsPickingGround(false);
  }, [isAdmin]);

  const handleDeleteLocation = useCallback(
    (id: string) => {
      if (!isAdmin) return;
      dirtyVersionRef.current += 1;
      setLocations((prev) => prev.filter((loc) => loc.id !== id));
      setSelectedId((prev) => (prev === id ? null : prev));
      setIsPickingGround(false);
    },
    [isAdmin]
  );

  const handleTogglePickGround = useCallback(() => {
    if (!isAdmin) return;
    setIsPickingGround((prev) => !prev);
  }, [isAdmin]);

  const handleSaveCurrentCamera = useCallback(
    (id: string) => {
      if (!isAdmin) return;
      const view = controllerRef.current?.getCameraView();
      if (!view) return;
      dirtyVersionRef.current += 1;
      setLocations((prev) =>
        prev.map((loc) =>
          loc.id === id
            ? { ...loc, cameraPos: view.cameraPos, lookAt: view.lookAt }
            : loc
        )
      );
    },
    [isAdmin]
  );

  const handleResetAllEdits = useCallback(async () => {
    if (!isAdmin) return;
    setSaveStatus('saving');
    try {
      const res = await fetch('/api/map/reset', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
        },
      });
      if (res.status === 401) {
        setAdminToken(null);
        setSessionAuthenticated(false);
        setAuthModalMode('login');
        setAuthModalOpen(true);
        setSaveStatus('idle');
        return;
      }
      if (!res.ok) {
        setSaveStatus('error');
        return;
      }
      dirtyVersionRef.current = savedVersionRef.current;
      setSchoolTitle(DEFAULT_SCHOOL_TITLE);
      setLocations(cloneDefaultLocations());
      setIsPickingGround(false);
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  }, [isAdmin, adminToken]);

  const handlePanStart = useCallback(
    (dx: number, dz: number) => {
      if (dpadHoldTimerRef.current !== null) {
        window.clearTimeout(dpadHoldTimerRef.current);
        dpadHoldTimerRef.current = null;
      }
      controllerRef.current?.panStep(dx, dz);
      setActivePanDir({ x: dx, z: dz });
      dpadHoldTimerRef.current = window.setTimeout(() => {
        dpadDirRef.current = { x: dx, z: dz };
        syncCombinedPan();
      }, 110);
    },
    [syncCombinedPan]
  );

  const handlePanStop = useCallback(() => {
    if (dpadHoldTimerRef.current !== null) {
      window.clearTimeout(dpadHoldTimerRef.current);
      dpadHoldTimerRef.current = null;
    }
    dpadDirRef.current = { x: 0, z: 0 };
    syncCombinedPan();
  }, [syncCombinedPan]);

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden">
      <SchoolMapCanvas
        locations={locations}
        selectedId={selectedId}
        showLabels={showLabels}
        timeOfDay={timeOfDay}
        isNightUi={isNightUi}
        isAdmin={isAdmin}
        isPickingGround={isPickingGround}
        onSelectLocation={handleSelectLocation}
        onUpdateLocation={handleUpdateLocation}
        controllerRef={controllerRef}
      />
      <MapHUD
        locations={locations}
        schoolTitle={schoolTitle}
        selectedId={selectedId}
        showLabels={showLabels}
        timeOfDay={timeOfDay}
        isNightUi={isNightUi}
        isAdmin={isAdmin}
        usesEnvSecret={usesEnvSecret}
        saveStatus={saveStatus}
        isPickingGround={isPickingGround}
        activePanDir={activePanDir}
        onSelectLocation={(id, focusCamera) => handleSelectLocation(id, focusCamera)}
        onResetOverview={handleResetOverview}
        onToggleLabels={handleToggleLabels}
        onChangeTimeOfDay={handleChangeTimeOfDay}
        onClearSelection={handleClearSelection}
        onToggleAdmin={handleToggleAdmin}
        onOpenChangePassword={handleOpenChangePassword}
        onChangeSchoolTitle={handleChangeSchoolTitle}
        onUpdateLocation={handleUpdateLocation}
        onAddLocation={handleAddLocation}
        onDeleteLocation={handleDeleteLocation}
        onTogglePickGround={handleTogglePickGround}
        onSaveCurrentCamera={handleSaveCurrentCamera}
        onResetAllEdits={handleResetAllEdits}
        onPanStart={handlePanStart}
        onPanStop={handlePanStop}
      />
      <AdminAuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        isNightUi={isNightUi}
        adminToken={adminToken}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </main>
  );
}
