import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Building2,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  Menu,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Sun,
  Sunset,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  BUILDING_MODEL_OPTIONS,
  type BuildingModelType,
  type LocationCategory,
  type SchoolLocation,
} from '../data/schoolLocations';

interface MapHUDProps {
  locations: SchoolLocation[];
  schoolTitle: string;
  selectedId: string | null;
  showLabels: boolean;
  timeOfDay: number;
  isNightUi: boolean;
  isAdmin: boolean;
  usesEnvSecret: boolean;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  isPickingGround: boolean;
  activePanDir: { x: number; z: number };
  onSelectLocation: (id: string, focusCamera?: boolean) => void;
  onResetOverview: () => void;
  onToggleLabels: () => void;
  onChangeTimeOfDay: (value: number) => void;
  onClearSelection: () => void;
  onToggleAdmin: () => void;
  onOpenChangePassword: () => void;
  onChangeSchoolTitle: (title: string) => void;
  onUpdateLocation: (id: string, patch: Partial<SchoolLocation>) => void;
  onAddLocation: () => void;
  onDeleteLocation: (id: string) => void;
  onTogglePickGround: () => void;
  onSaveCurrentCamera: (id: string) => void;
  onResetAllEdits: () => void;
  onPanStart: (dx: number, dz: number) => void;
  onPanStop: () => void;
}

function formatThaiClock(normalized: number): { clock: string; period: string } {
  const totalMinutes = Math.round(6 * 60 + normalized * 17.5 * 60);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const mins = Math.floor((totalMinutes % 60) / 5) * 5;
  const clock = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')} น.`;

  if (normalized < 0.16) return { clock, period: 'เช้าตรู่' };
  if (normalized < 0.52) return { clock, period: 'กลางวัน' };
  if (normalized < 0.72) return { clock, period: 'ยามเย็น' };
  return { clock, period: 'กลางคืน' };
}

const CATEGORY_TABS: { key: LocationCategory; label: string }[] = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'academic', label: 'อาคารเรียน' },
  { key: 'activity', label: 'สนาม/โดม' },
  { key: 'facility', label: 'บริการ' },
];

const EDITABLE_CATEGORIES: { key: Exclude<LocationCategory, 'all'>; label: string }[] = [
  { key: 'academic', label: 'อาคารเรียน' },
  { key: 'activity', label: 'สนาม/โดม' },
  { key: 'facility', label: 'บริการ' },
];

const ROOF_COLOR_SWATCHES: { hex: string; label: string }[] = [
  { hex: '#EF4444', label: 'แดงสด' },
  { hex: '#F97316', label: 'ส้มอิฐ' },
  { hex: '#FBBF24', label: 'เหลืองทอง' },
  { hex: '#22C55E', label: 'เขียวสด' },
  { hex: '#14B8A6', label: 'เขียวมิ้นต์' },
  { hex: '#38BDF8', label: 'ฟ้าสดใส' },
  { hex: '#2563EB', label: 'น้ำเงิน' },
  { hex: '#8B5CF6', label: 'ม่วง' },
  { hex: '#EC4899', label: 'ชมพู' },
  { hex: '#DCE4EE', label: 'ขาวเทา' },
];

function normalizeHexColor(value: string): string {
  const trimmed = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return '#2563EB';
}

export function MapHUD({
  locations,
  schoolTitle,
  selectedId,
  showLabels,
  timeOfDay,
  isNightUi,
  isAdmin,
  usesEnvSecret,
  saveStatus,
  isPickingGround,
  activePanDir,
  onSelectLocation,
  onResetOverview,
  onToggleLabels,
  onChangeTimeOfDay,
  onClearSelection,
  onToggleAdmin,
  onOpenChangePassword,
  onChangeSchoolTitle,
  onUpdateLocation,
  onAddLocation,
  onDeleteLocation,
  onTogglePickGround,
  onSaveCurrentCamera,
  onResetAllEdits,
  onPanStart,
  onPanStop,
}: MapHUDProps) {
  const [category, setCategory] = useState<LocationCategory>('all');
  const [leftMenuOpen, setLeftMenuOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileTimeOpen, setMobileTimeOpen] = useState(false);
  const [hideAllMenus, setHideAllMenus] = useState(false);

  // Inline edit states for Admin Mode
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(schoolTitle);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [listDraft, setListDraft] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [savedCameraNotice, setSavedCameraNotice] = useState(false);

  const sliderTrackRef = useRef<HTMLDivElement | null>(null);
  const isDraggingSliderRef = useRef(false);
  const showOverview = () => {
    setLeftMenuOpen(false);
    setMobileMenuOpen(false);
    setMobileTimeOpen(false);
    onResetOverview();
  };

  useEffect(() => {
    setTitleDraft(schoolTitle);
  }, [schoolTitle]);

  useEffect(() => {
    const onWindowResize = () => {
      if (window.innerWidth >= 768) {
        setMobileMenuOpen(false);
      }
      if (window.innerWidth >= 640) {
        setMobileTimeOpen(false);
      }
    };
    window.addEventListener('resize', onWindowResize);
    return () => window.removeEventListener('resize', onWindowResize);
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      setEditingTitle(false);
      setEditingListId(null);
      setConfirmReset(false);
      setConfirmDeleteId(null);
    }
  }, [isAdmin]);

  useEffect(() => {
    setConfirmDeleteId(null);
    setSavedCameraNotice(false);
  }, [selectedId]);

  useEffect(() => {
    if (!hideAllMenus) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHideAllMenus(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hideAllMenus]);

  const updateTimeFromClientX = (clientX: number) => {
    const track = sliderTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(rect.width, 1)));
    onChangeTimeOfDay(Math.round(ratio * 100) / 100);
  };

  const filteredLocations = useMemo(() => {
    if (category === 'all') return locations;
    return locations.filter((l) => l.category === category);
  }, [category, locations]);

  const selectedLocation: SchoolLocation | null = useMemo(() => {
    if (!selectedId) return null;
    return locations.find((l) => l.id === selectedId) ?? null;
  }, [selectedId, locations]);

  const selectedIndex = useMemo(() => {
    if (!selectedLocation) return -1;
    return locations.findIndex((l) => l.id === selectedLocation.id);
  }, [selectedLocation, locations]);

  const handleStepLocation = (dir: -1 | 1) => {
    if (locations.length === 0) return;
    const nextIdx =
      selectedIndex === -1
        ? 0
        : (selectedIndex + dir + locations.length) % locations.length;
    onSelectLocation(locations[nextIdx].id, true);
  };

  const commitTitleEdit = () => {
    const trimmed = titleDraft.trim();
    if (trimmed) {
      onChangeSchoolTitle(trimmed);
    } else {
      setTitleDraft(schoolTitle);
    }
    setEditingTitle(false);
  };

  const commitListRename = (loc: SchoolLocation) => {
    const trimmed = listDraft.trim();
    if (trimmed && trimmed !== loc.shortName) {
      const shouldSyncFullName = loc.name === loc.shortName;
      onUpdateLocation(loc.id, {
        shortName: trimmed,
        ...(shouldSyncFullName ? { name: trimmed } : {}),
      });
    }
    setEditingListId(null);
  };

  const { clock, period } = formatThaiClock(timeOfDay);

  const surfaceClass = isNightUi
    ? 'bg-slate-900/94 text-slate-100 border-slate-700/90'
    : 'bg-white/94 text-slate-900 border-slate-200/95';

  const mutedTextClass = isNightUi ? 'text-slate-300' : 'text-slate-600';
  const subtleDivider = isNightUi ? 'border-slate-700/80' : 'border-slate-200/90';
  const inputSurfaceClass = isNightUi
    ? 'border-slate-700 bg-slate-800/95 text-slate-100 placeholder:text-slate-400 focus:border-amber-400'
    : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-emerald-600';

  if (hideAllMenus) {
    return (
      <div className="pointer-events-none fixed inset-0 z-30 p-3 sm:p-4">
        <button
          type="button"
          onClick={() => setHideAllMenus(false)}
          className={`pointer-events-auto flex h-10 items-center gap-2 rounded-xl border px-3 text-xs font-semibold shadow-lg transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${surfaceClass}`}
          title="แสดงเมนูทั้งหมด (หรือกด Esc)"
          aria-label="แสดงเมนูทั้งหมด"
        >
          <Eye className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>แสดงเมนู</span>
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-2 sm:p-3 lg:p-4">
      {/* TOP BAR ROW: Compact School Title (Top-Left) + Responsive Time-of-Day Control */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        {/* Top-Left School Title & Quick Controls */}
        <div className="pointer-events-auto flex w-full min-w-0 flex-col gap-1.5 sm:w-auto sm:gap-2">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-2 shadow-lg transition-colors duration-200 sm:flex-nowrap sm:gap-3 sm:px-3.5 sm:py-2.5 ${
              isAdmin ? 'border-amber-400/90' : ''
            } ${surfaceClass}`}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white sm:h-9 sm:w-9 ${
                  isAdmin ? 'bg-amber-500 text-slate-950' : 'bg-emerald-600'
                }`}
              >
                <MapPin className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0 flex-1">
                {isAdmin && editingTitle ? (
                  <input
                    type="text"
                    value={titleDraft}
                    autoFocus
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onBlur={commitTitleEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitTitleEdit();
                      } else if (e.key === 'Escape') {
                        setTitleDraft(schoolTitle);
                        setEditingTitle(false);
                      }
                    }}
                    className={`w-full max-w-[180px] rounded-md border px-2 py-0.5 text-sm font-bold focus:outline-none sm:w-48 sm:text-base ${inputSurfaceClass}`}
                    aria-label="แก้ไขชื่อโรงเรียน"
                  />
                ) : isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setEditingTitle(true)}
                    className="group flex max-w-full items-center gap-1 text-left"
                    title="คลิกเพื่อแก้ไขชื่อโรงเรียน"
                  >
                    <h1 className="truncate text-xs font-bold tracking-tight group-hover:text-amber-500 sm:text-sm md:text-base">
                      {schoolTitle}
                    </h1>
                    <Pencil className="h-3 w-3 shrink-0 text-amber-500 opacity-75 group-hover:opacity-100 sm:h-3.5 sm:w-3.5" />
                  </button>
                ) : (
                  <h1 className="truncate text-xs font-bold tracking-tight sm:text-sm md:text-base">
                    {schoolTitle}
                  </h1>
                )}
                <p className={`truncate text-[10.5px] sm:text-xs ${mutedTextClass}`}>
                  {isAdmin
                    ? 'โหมดแอดมิน · คลิกอาคารเพื่อแก้ไข'
                    : `แผนที่ 3 มิติ · ${locations.length} จุดสำคัญ`}
                </p>
              </div>
            </div>
            <div className={`flex shrink-0 items-center gap-1 border-l pl-2 sm:ml-1 sm:gap-1.5 sm:pl-2.5 ${subtleDivider}`}>
              <button
                type="button"
                onClick={showOverview}
                className={`flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium whitespace-nowrap transition-colors sm:h-9 sm:gap-1.5 sm:px-2.5 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                  isNightUi
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
                title="กลับสู่มุมมองภาพรวมทั้งหมด"
                aria-label="ภาพรวม"
              >
                <Compass className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline">ภาพรวม</span>
              </button>
              <button
                type="button"
                onClick={onToggleLabels}
                className={`flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium whitespace-nowrap transition-colors sm:h-9 sm:gap-1.5 sm:px-2.5 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                  showLabels
                    ? isNightUi
                      ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                      : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : isNightUi
                      ? 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
                title={showLabels ? 'ซ่อนป้ายชื่ออาคาร' : 'แสดงป้ายชื่ออาคาร'}
              >
                <Tag className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">{showLabels ? 'ซ่อนป้าย' : 'แสดงป้าย'}</span>
              </button>
              <button
                type="button"
                onClick={() => setHideAllMenus(true)}
                className={`flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium whitespace-nowrap transition-colors sm:h-9 sm:gap-1.5 sm:px-2.5 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                  isNightUi
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
                title="ซ่อนเมนูทั้งหมด เพื่อดูแผนที่อย่างเดียว"
                aria-label="ซ่อนเมนูทั้งหมด"
              >
                <EyeOff className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">ซ่อนเมนู</span>
              </button>
              <button
                type="button"
                onClick={onToggleAdmin}
                className={`flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold whitespace-nowrap transition-colors sm:h-9 sm:gap-1.5 sm:px-2.5 sm:text-xs focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none ${
                  isAdmin
                    ? 'bg-amber-500 text-slate-950 shadow-sm hover:bg-amber-400'
                    : isNightUi
                      ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
                title={isAdmin ? 'ล็อกและออกจากโหมดแอดมิน' : 'ใส่รหัสผ่านเพื่อเข้าโหมดแอดมิน'}
              >
                {isAdmin ? (
                  <>
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">ออกจากแอดมิน</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">โหมดแอดมิน</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Admin Quick Action Bar (visible when Admin Mode is active) */}
          {isAdmin && (
            <div
              className={`flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-400/75 px-2.5 py-1.5 text-[11px] shadow-md sm:gap-2 sm:px-3 sm:py-2 sm:text-xs ${surfaceClass}`}
            >
              <button
                type="button"
                onClick={onAddLocation}
                className="flex h-7 items-center gap-1 rounded-lg bg-emerald-600 px-2 font-semibold text-white transition-colors hover:bg-emerald-700 sm:h-8 sm:gap-1.5 sm:px-2.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>เพิ่มจุดสถานที่ใหม่</span>
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className={`flex h-7 items-center gap-1 rounded-lg px-2 font-medium transition-colors sm:h-8 sm:gap-1.5 sm:px-2.5 ${
                    isNightUi
                      ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>คืนค่าเริ่มต้น</span>
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllEdits();
                      setConfirmReset(false);
                    }}
                    className="flex h-7 items-center gap-1 rounded-lg bg-rose-600 px-2 font-semibold text-white hover:bg-rose-700 sm:h-8 sm:px-2.5"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>ยืนยันรีเซ็ต</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className={`flex h-7 items-center rounded-lg px-2 font-medium sm:h-8 ${
                      isNightUi ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    ยกเลิก
                  </button>
                </div>
              )}

              {!usesEnvSecret && (
                <button
                  type="button"
                  onClick={onOpenChangePassword}
                  className={`flex h-7 items-center gap-1 rounded-lg px-2 font-medium transition-colors sm:h-8 sm:gap-1.5 sm:px-2.5 ${
                    isNightUi
                      ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>เปลี่ยนรหัส</span>
                </button>
              )}

              <span className={`text-[10.5px] font-medium sm:text-[11px] ${mutedTextClass}`}>
                {saveStatus === 'saving'
                  ? 'กำลังบันทึก...'
                  : saveStatus === 'saved'
                    ? 'บันทึกแล้ว'
                    : saveStatus === 'error'
                      ? 'บันทึกไม่สำเร็จ'
                      : 'คลิกที่อาคารเพื่อแก้ไข'}
              </span>
            </div>
          )}

          {!leftMenuOpen && (
            <button
              type="button"
              onClick={() => setLeftMenuOpen(true)}
              className={`hidden h-9 items-center gap-2 self-start rounded-xl border px-3 text-xs font-semibold shadow-md transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none md:flex ${surfaceClass}`}
              title="แสดงเมนูอาคารและสถานที่"
            >
              <Building2 className="h-4 w-4 text-emerald-600" />
              <span>อาคารและสถานที่</span>
            </button>
          )}

          {/* Mobile Quick Controls Row (< md / < sm) */}
          <div className="flex flex-wrap items-center gap-1.5 md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-md transition-colors ${surfaceClass}`}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span>{mobileMenuOpen ? 'ปิดรายชื่อ' : 'เลือกอาคาร'}</span>
            </button>

            {/* Mobile Time-of-Day quick toggle (< sm) */}
            <button
              type="button"
              onClick={() => setMobileTimeOpen((v) => !v)}
              className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold shadow-md transition-colors sm:hidden ${surfaceClass}`}
            >
              {timeOfDay < 0.52 ? (
                <Sun className="h-3.5 w-3.5 text-amber-500" />
              ) : timeOfDay < 0.74 ? (
                <Sunset className="h-3.5 w-3.5 text-orange-500" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-indigo-400" />
              )}
              <span className="tabular-nums">{clock}</span>
              <span className={`text-[10.5px] font-normal ${mutedTextClass}`}>· {period}</span>
            </button>
          </div>
        </div>

        {/* TOP-RIGHT / RIGHT-SIDE DAY-NIGHT TIME SLIDER (Full card on sm+, toggleable on mobile) */}
        <aside
          aria-label="แถบปรับเวลากลางวันและกลางคืน"
          className={`pointer-events-auto w-full rounded-xl border p-2.5 shadow-lg transition-colors duration-200 sm:w-52 sm:p-3 lg:w-56 ${
            mobileTimeOpen ? 'block' : 'hidden sm:block'
          } ${surfaceClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {timeOfDay < 0.52 ? (
                <Sun className="h-4 w-4 text-amber-500" />
              ) : timeOfDay < 0.74 ? (
                <Sunset className="h-4 w-4 text-orange-500" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-400" />
              )}
              <span className="text-xs font-semibold">เวลาสถานที่</span>
            </div>
            <span className={`tabular-nums text-xs font-medium ${mutedTextClass}`}>{clock}</span>
          </div>

          <div className="mt-3 mb-1">
            <div
              ref={sliderTrackRef}
              role="slider"
              tabIndex={0}
              aria-label="ปรับเวลากลางวันถึงกลางคืน"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(timeOfDay * 100)}
              onPointerDown={(e) => {
                isDraggingSliderRef.current = true;
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                updateTimeFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!isDraggingSliderRef.current) return;
                updateTimeFromClientX(e.clientX);
              }}
              onPointerUp={(e) => {
                isDraggingSliderRef.current = false;
                (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') onChangeTimeOfDay(Math.max(0, timeOfDay - 0.05));
                if (e.key === 'ArrowRight') onChangeTimeOfDay(Math.min(1, timeOfDay + 0.05));
              }}
              className="relative flex h-6 w-full cursor-pointer items-center touch-none rounded-full focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
            >
              <div
                className="h-2.5 w-full rounded-full border border-slate-900/15"
                style={{
                  background:
                    'linear-gradient(90deg, #fbbf24 0%, #38bdf8 35%, #f97316 68%, #1e293b 100%)',
                }}
              />
              <div
                className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-white shadow-md"
                style={{ left: `${Math.round(timeOfDay * 100)}%` }}
              />
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className={mutedTextClass}>{period}</span>
            <span className={mutedTextClass}>
              {timeOfDay >= 0.58 ? 'เปิดไฟอาคารและถนน' : 'แสงธรรมชาติ'}
            </span>
          </div>

          <div
            className={`mt-2.5 grid grid-cols-3 gap-1 rounded-lg p-1 ${
              isNightUi ? 'bg-slate-800' : 'bg-slate-100'
            }`}
          >
            <button
              type="button"
              onClick={() => onChangeTimeOfDay(0.28)}
              className={`rounded-md py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                timeOfDay < 0.52
                  ? isNightUi
                    ? 'bg-slate-700 text-white shadow-sm'
                    : 'bg-white text-slate-900 shadow-sm'
                  : mutedTextClass
              }`}
            >
              กลางวัน
            </button>
            <button
              type="button"
              onClick={() => onChangeTimeOfDay(0.64)}
              className={`rounded-md py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                timeOfDay >= 0.52 && timeOfDay < 0.74
                  ? isNightUi
                    ? 'bg-slate-700 text-white shadow-sm'
                    : 'bg-white text-slate-900 shadow-sm'
                  : mutedTextClass
              }`}
            >
              ยามเย็น
            </button>
            <button
              type="button"
              onClick={() => onChangeTimeOfDay(0.92)}
              className={`rounded-md py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                timeOfDay >= 0.74
                  ? isNightUi
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-900 text-white shadow-sm'
                  : mutedTextClass
              }`}
            >
              กลางคืน
            </button>
          </div>
        </aside>
      </div>

      {/* MIDDLE ROW: LEFT BUILDING DIRECTORY MENU */}
      <div className="relative my-auto flex items-start">
        {/* Desktop Collapsible Left Panel */}
        <aside
          aria-label="เมนูรายชื่ออาคาร"
          className="pointer-events-auto hidden md:flex flex-col transition-all duration-200"
        >
          {leftMenuOpen ? (
            <div
              className={`flex max-h-[48dvh] w-[248px] flex-col rounded-xl border shadow-lg transition-colors duration-200 lg:max-h-[58dvh] lg:w-[272px] ${surfaceClass}`}
            >
              <div className={`flex items-center justify-between border-b px-3.5 py-2.5 ${subtleDivider}`}>
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-xs font-bold">อาคารและสถานที่</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLeftMenuOpen(false)}
                  className={`flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                    isNightUi
                      ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  title="ซ่อนเมนูอาคารและสถานที่"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>ซ่อน</span>
                </button>
              </div>

              {/* Interactive Category Filter Tabs */}
              <div className="px-2 pt-2.5">
                <div
                  className={`flex items-center gap-0.5 rounded-lg p-0.5 ${
                    isNightUi ? 'bg-slate-800' : 'bg-slate-100'
                  }`}
                >
                  {CATEGORY_TABS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setCategory(tab.key)}
                      className={`flex-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors ${
                        category === tab.key
                          ? isNightUi
                            ? 'bg-slate-700 text-white shadow-sm'
                            : 'bg-white text-slate-900 shadow-sm'
                          : mutedTextClass
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scrollable Building List */}
              <div className="campus-scroll mt-2 flex-1 space-y-1 overflow-y-auto px-2.5 pb-2.5">
                {filteredLocations.map((loc) => {
                  const isActive = selectedId === loc.id;
                  const isRowEditing = isAdmin && editingListId === loc.id;

                  return (
                    <div
                      key={loc.id}
                      onClick={() => {
                        if (!isRowEditing) {
                          onSelectLocation(loc.id, true);
                        }
                      }}
                      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        isActive
                          ? isNightUi
                            ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/60'
                            : 'bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500/50'
                          : isNightUi
                            ? 'hover:bg-slate-800/90'
                            : 'hover:bg-slate-100/90'
                      }`}
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-sm border border-black/15"
                        style={{ backgroundColor: loc.accentColor }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        {isRowEditing ? (
                          <input
                            type="text"
                            value={listDraft}
                            autoFocus
                            onFocus={(e) => e.currentTarget.select()}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setListDraft(e.target.value)}
                            onBlur={() => commitListRename(loc)}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitListRename(loc);
                              } else if (e.key === 'Escape') {
                                setEditingListId(null);
                              }
                            }}
                            className={`w-full rounded border px-1.5 py-0.5 text-xs font-semibold focus:outline-none ${inputSurfaceClass}`}
                            aria-label={`แก้ไขชื่อ ${loc.shortName}`}
                          />
                        ) : isAdmin ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setListDraft(loc.shortName);
                              setEditingListId(loc.id);
                              onSelectLocation(loc.id, false);
                            }}
                            className="group flex w-full items-center gap-1 text-left"
                            title="คลิกที่ชื่อเพื่อพิมพ์แก้ไขได้เลย"
                          >
                            <span className="truncate text-xs font-semibold group-hover:text-amber-500">
                              {loc.shortName}
                            </span>
                            <Pencil className="h-3 w-3 shrink-0 text-amber-500 opacity-60 group-hover:opacity-100" />
                          </button>
                        ) : (
                          <div className="truncate text-xs font-semibold">{loc.shortName}</div>
                        )}
                        <div className={`truncate text-[11px] ${mutedTextClass}`}>{loc.zoneLabel}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </aside>

        {/* Mobile Drawer Panel (< md) */}
        {mobileMenuOpen && (
          <aside
            aria-label="รายชื่ออาคารบนมือถือ"
            className={`pointer-events-auto flex max-h-[42dvh] w-full max-w-[280px] flex-col rounded-xl border shadow-xl md:hidden ${surfaceClass}`}
          >
            <div className="px-2.5 pt-2.5">
              <div
                className={`grid grid-cols-4 gap-0.5 rounded-lg p-0.5 ${
                  isNightUi ? 'bg-slate-800' : 'bg-slate-100'
                }`}
              >
                {CATEGORY_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setCategory(tab.key)}
                    className={`truncate rounded-md px-1 py-1.5 text-[11px] font-medium ${
                      category === tab.key
                        ? isNightUi
                          ? 'bg-slate-700 text-white'
                          : 'bg-white text-slate-900 shadow-sm'
                        : mutedTextClass
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="campus-scroll mt-2 flex-1 space-y-1 overflow-y-auto px-2.5 pb-2.5">
              {filteredLocations.map((loc) => {
                const isActive = selectedId === loc.id;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      onSelectLocation(loc.id, true);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      isActive
                        ? isNightUi
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-emerald-50 text-emerald-950'
                        : isNightUi
                          ? 'hover:bg-slate-800'
                          : 'hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-sm border border-black/15"
                      style={{ backgroundColor: loc.accentColor }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold">{loc.shortName}</div>
                      <div className={`truncate text-[11px] ${mutedTextClass}`}>{loc.zoneLabel}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      {/* BOTTOM ROW: Selected Building Detail Card / Full Admin Editor OR Controls Hint + Directional D-Pad */}
      <div className="flex flex-col-reverse items-end justify-between gap-2 sm:flex-row sm:items-end sm:gap-2.5">
        {/* Left spacer to keep center card balanced on tablet/desktop when D-pad is on the right */}
        <div className="hidden md:block md:w-[116px] shrink-0" aria-hidden="true" />
        <div className="flex w-full flex-1 justify-center min-w-0">
        {selectedLocation ? (
          isAdmin ? (
            <div
              className={`pointer-events-auto campus-scroll max-h-[44dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-amber-400/90 p-3 shadow-2xl transition-colors duration-200 sm:max-h-[48dvh] sm:px-4 sm:py-3 ${surfaceClass}`}
            >
              {/* Header row */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-400/30">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-slate-950">
                    แก้ไขข้อมูลสถานที่
                  </span>
                  <span className={`text-xs ${mutedTextClass}`}>
                    บันทึกอัตโนมัติ
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClearSelection}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    isNightUi ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                  }`}
                  title="ปิดหน้าต่างแก้ไข"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Editable Fields Grid */}
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="block">
                  <span className={`mb-1 block text-[11px] font-medium ${mutedTextClass}`}>
                    ชื่อป้ายบนแผนที่ (Short Name)
                  </span>
                  <input
                    type="text"
                    value={selectedLocation.shortName}
                    onChange={(e) =>
                      onUpdateLocation(selectedLocation.id, { shortName: e.target.value })
                    }
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:outline-none ${inputSurfaceClass}`}
                  />
                </label>

                <label className="block">
                  <span className={`mb-1 block text-[11px] font-medium ${mutedTextClass}`}>
                    ชื่อเต็มอาคาร / สถานที่
                  </span>
                  <input
                    type="text"
                    value={selectedLocation.name}
                    onChange={(e) =>
                      onUpdateLocation(selectedLocation.id, { name: e.target.value })
                    }
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:outline-none ${inputSurfaceClass}`}
                  />
                </label>

                <label className="block">
                  <span className={`mb-1 block text-[11px] font-medium ${mutedTextClass}`}>
                    โซน / ตำแหน่งย่อ
                  </span>
                  <input
                    type="text"
                    value={selectedLocation.zoneLabel}
                    onChange={(e) =>
                      onUpdateLocation(selectedLocation.id, { zoneLabel: e.target.value })
                    }
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none ${inputSurfaceClass}`}
                  />
                </label>

                <div className="flex flex-col gap-2">
                  <div>
                    <span className={`mb-1 block text-[11px] font-medium ${mutedTextClass}`}>
                      หมวดหมู่
                    </span>
                    <div
                      className={`grid grid-cols-3 gap-1 rounded-lg p-0.5 ${
                        isNightUi ? 'bg-slate-800' : 'bg-slate-100'
                      }`}
                    >
                      {EDITABLE_CATEGORIES.map((cat) => (
                        <button
                          key={cat.key}
                          type="button"
                          onClick={() =>
                            onUpdateLocation(selectedLocation.id, { category: cat.key })
                          }
                          className={`rounded-md py-1.5 text-[11px] font-medium whitespace-nowrap ${
                            selectedLocation.category === cat.key
                              ? isNightUi
                                ? 'bg-slate-700 text-white shadow-sm'
                                : 'bg-white text-slate-900 shadow-sm'
                              : mutedTextClass
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-medium ${mutedTextClass}`}>
                        สีหลังคา/จุด
                      </span>
                      <span className={`tabular-nums text-[10.5px] font-medium ${mutedTextClass}`}>
                        {normalizeHexColor(selectedLocation.accentColor)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="color"
                        value={normalizeHexColor(selectedLocation.accentColor)}
                        onInput={(e) =>
                          onUpdateLocation(selectedLocation.id, {
                            accentColor: (e.target as HTMLInputElement).value.toUpperCase(),
                          })
                        }
                        onChange={(e) =>
                          onUpdateLocation(selectedLocation.id, {
                            accentColor: e.target.value.toUpperCase(),
                          })
                        }
                        className="h-7 w-9 shrink-0 cursor-pointer rounded-md border border-slate-300 bg-transparent p-0.5"
                        title="เลือกสีหลังคาแบบอิสระ"
                      />
                      {ROOF_COLOR_SWATCHES.map((swatch) => {
                        const isActiveSwatch =
                          normalizeHexColor(selectedLocation.accentColor) === swatch.hex;
                        return (
                          <button
                            key={swatch.hex}
                            type="button"
                            onClick={() =>
                              onUpdateLocation(selectedLocation.id, { accentColor: swatch.hex })
                            }
                            style={{ backgroundColor: swatch.hex }}
                            className={`h-6 w-6 shrink-0 rounded-md border transition-transform hover:scale-110 ${
                              isActiveSwatch
                                ? 'ring-2 ring-amber-400 ring-offset-1 border-slate-900 scale-105'
                                : 'border-black/20'
                            }`}
                            title={swatch.label}
                            aria-label={`เปลี่ยนสีหลังคาเป็น${swatch.label}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3D Building Model Selector & Rotation */}
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="block">
                  <span className={`mb-1 block text-[11px] font-medium ${mutedTextClass}`}>
                    โมเดลอาคาร 3 มิติ
                  </span>
                  <select
                    value={selectedLocation.modelType ?? 'default'}
                    onChange={(e) => {
                      const nextModel = e.target.value as BuildingModelType;
                      onUpdateLocation(selectedLocation.id, {
                        modelType: nextModel,
                      });
                    }}
                    className={`h-8 w-full rounded-lg border px-2 text-xs font-medium focus:outline-none ${inputSurfaceClass}`}
                  >
                    {BUILDING_MODEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {selectedLocation.isCustom && opt.value === 'default'
                          ? 'ค่าเริ่มต้น (หมุด 3 มิติ)'
                          : opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div>
                  <span className={`mb-1 block text-[11px] font-medium ${mutedTextClass}`}>
                    หมุนทิศทางโมเดล
                  </span>
                  <div className="flex h-8 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const step = (15 * Math.PI) / 180;
                        const current = selectedLocation.rotationY ?? 0;
                        const next = Math.round((((current - step + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * 1000) / 1000;
                        onUpdateLocation(selectedLocation.id, { rotationY: next });
                      }}
                      className={`flex h-8 flex-1 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
                        isNightUi
                          ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                      }`}
                      title="หมุนซ้าย 15 องศา"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>-15°</span>
                    </button>
                    <span className={`min-w-[48px] text-center tabular-nums text-xs font-medium ${mutedTextClass}`}>
                      {selectedLocation.rotationY !== undefined
                        ? `${Math.round((selectedLocation.rotationY * 180) / Math.PI)}°`
                        : 'ค่าเดิม'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const step = (15 * Math.PI) / 180;
                        const current = selectedLocation.rotationY ?? 0;
                        const next = Math.round((((current + step + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * 1000) / 1000;
                        onUpdateLocation(selectedLocation.id, { rotationY: next });
                      }}
                      className={`flex h-8 flex-1 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
                        isNightUi
                          ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                      }`}
                      title="หมุนขวา 15 องศา"
                    >
                      <span>+15°</span>
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                    {selectedLocation.rotationY !== undefined && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLocation(selectedLocation.id, { rotationY: undefined })
                        }
                        className={`flex h-8 items-center rounded-lg px-2 text-[11px] font-medium transition-colors ${
                          isNightUi
                            ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                        title="รีเซ็ตมุมหมุนเป็นค่าเริ่มต้น"
                      >
                        รีเซ็ต
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Description */}
              <label className="mt-2.5 block">
                <span className={`mb-1 block text-[11px] font-medium ${mutedTextClass}`}>
                  คำอธิบายสถานที่
                </span>
                <textarea
                  rows={2}
                  value={selectedLocation.description}
                  onChange={(e) =>
                    onUpdateLocation(selectedLocation.id, { description: e.target.value })
                  }
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs leading-relaxed focus:outline-none ${inputSurfaceClass}`}
                />
              </label>

              {/* 3D Coordinates & Camera Controls */}
              <div className="mt-2.5 flex flex-wrap items-end justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <label className="w-16">
                    <span className={`mb-0.5 block text-[10px] ${mutedTextClass}`}>พิกัด X</span>
                    <input
                      type="number"
                      step="0.5"
                      value={selectedLocation.position[0]}
                      onChange={(e) => {
                        const x = Number(e.target.value);
                        if (Number.isFinite(x)) {
                          onUpdateLocation(selectedLocation.id, {
                            position: [x, selectedLocation.position[1], selectedLocation.position[2]],
                          });
                        }
                      }}
                      className={`w-full rounded-md border px-2 py-1 text-xs tabular-nums focus:outline-none ${inputSurfaceClass}`}
                    />
                  </label>
                  <label className="w-16">
                    <span className={`mb-0.5 block text-[10px] ${mutedTextClass}`}>พิกัด Z</span>
                    <input
                      type="number"
                      step="0.5"
                      value={selectedLocation.position[2]}
                      onChange={(e) => {
                        const z = Number(e.target.value);
                        if (Number.isFinite(z)) {
                          onUpdateLocation(selectedLocation.id, {
                            position: [selectedLocation.position[0], selectedLocation.position[1], z],
                          });
                        }
                      }}
                      className={`w-full rounded-md border px-2 py-1 text-xs tabular-nums focus:outline-none ${inputSurfaceClass}`}
                    />
                  </label>
                  <label className="w-16">
                    <span className={`mb-0.5 block text-[10px] ${mutedTextClass}`}>สูงป้าย Y</span>
                    <input
                      type="number"
                      step="0.4"
                      min="1"
                      max="25"
                      value={selectedLocation.labelY}
                      onChange={(e) => {
                        const ly = Number(e.target.value);
                        if (Number.isFinite(ly)) {
                          onUpdateLocation(selectedLocation.id, { labelY: ly });
                        }
                      }}
                      className={`w-full rounded-md border px-2 py-1 text-xs tabular-nums focus:outline-none ${inputSurfaceClass}`}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onTogglePickGround}
                    className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      isPickingGround
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : isNightUi
                          ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                    title="คลิกแล้วไปจิ้มตำแหน่งใหม่บนแผนที่ 3 มิติ"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    <span>{isPickingGround ? 'กำลังรอจิ้มบนแผนที่...' : 'ย้ายตำแหน่งบนแผนที่'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onSaveCurrentCamera(selectedLocation.id);
                      setSavedCameraNotice(true);
                      window.setTimeout(() => setSavedCameraNotice(false), 1800);
                    }}
                    className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      savedCameraNotice
                        ? 'bg-emerald-600 text-white'
                        : isNightUi
                          ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                    title="บันทึกมุมกล้องที่หมุน/ซูมอยู่ตอนนี้เป็นมุมโฟกัสของจุดนี้"
                  >
                    {savedCameraNotice ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>บันทึกมุมกล้องแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Camera className="h-3.5 w-3.5" />
                        <span>ตั้งมุมกล้องนี้เป็นจุดโฟกัส</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Footer Actions */}
              <div className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2 ${subtleDivider}`}>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStepLocation(-1)}
                    className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      isNightUi
                        ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>ก่อนหน้า</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepLocation(1)}
                    className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      isNightUi
                        ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    <span>ถัดไป</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {locations.length > 1 &&
                    (confirmDeleteId === selectedLocation.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteLocation(selectedLocation.id);
                            setConfirmDeleteId(null);
                          }}
                          className="flex h-8 items-center gap-1 rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>ยืนยันลบ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className={`flex h-8 items-center rounded-lg px-2 text-xs ${
                            isNightUi ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          ยกเลิก
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(selectedLocation.id)}
                        className="flex h-8 items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-500/25 dark:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>ลบจุดนี้</span>
                      </button>
                    ))}
                  <button
                    type="button"
                    onClick={showOverview}
                    className="flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>ดูภาพรวม</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`pointer-events-auto w-full max-w-xl rounded-xl border px-4 py-3 shadow-xl transition-colors duration-200 ${surfaceClass}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-sm border border-black/15"
                      style={{ backgroundColor: selectedLocation.accentColor }}
                      aria-hidden="true"
                    />
                    <h2 className="truncate text-sm font-bold sm:text-base">
                      {selectedLocation.name}
                    </h2>
                  </div>
                  <div className={`mt-0.5 text-xs ${mutedTextClass}`}>
                    <span>{selectedLocation.zoneLabel}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{schoolTitle}</span>
                  </div>
                  <p className={`mt-1.5 text-xs leading-relaxed sm:text-sm ${mutedTextClass}`}>
                    {selectedLocation.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClearSelection}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    isNightUi ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                  }`}
                  title="ปิดรายละเอียด"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className={`mt-2.5 flex items-center justify-between border-t pt-2 ${subtleDivider}`}>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStepLocation(-1)}
                    className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      isNightUi
                        ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>ก่อนหน้า</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepLocation(1)}
                    className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      isNightUi
                        ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    <span>ถัดไป</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={showOverview}
                  className="flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>ดูภาพรวมโรงเรียน</span>
                </button>
              </div>
            </div>
          )
        ) : (
          <div
            className={`pointer-events-none hidden rounded-lg border px-3 py-1.5 text-xs shadow-sm sm:block ${surfaceClass}`}
          >
            <span className={mutedTextClass}>
              {isAdmin
                ? 'โหมดแอดมินเปิดอยู่ · คลิกที่ชื่ออาคารเพื่อพิมพ์แก้ไข · ปุ่มลูกศร ↑↓←→ เพื่อเลื่อนดูแผนที่'
                : 'ลากเพื่อหมุน 360° · เลื่อนล้อเพื่อซูม · ปุ่มลูกศร ↑↓←→ เพื่อเลื่อนดู · คลิกป้ายชื่อหรืออาคารเพื่อซูมเข้าดู'}
            </span>
          </div>
        )}
        </div>

        {/* Bottom-Right Directional Navigation Pad (tucked away on tiny phones while detail/editor card is open) */}
        <div
          aria-label="ปุ่มเลื่อนมุมมองซ้าย ขวา ขึ้น ลง"
          className={`pointer-events-auto shrink-0 rounded-xl border p-1.5 shadow-lg transition-colors duration-200 ${
            selectedLocation ? 'hidden sm:block' : 'block'
          } ${surfaceClass}`}
        >
          <div className="grid grid-cols-3 gap-1">
            <div />
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onPanStart(0, 1);
              }}
              onPointerUp={onPanStop}
              onPointerLeave={onPanStop}
              onPointerCancel={onPanStop}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors touch-none select-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                activePanDir.z > 0
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : isNightUi
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
              title="เลื่อนขึ้น (หรือกดลูกศร ↑)"
              aria-label="เลื่อนแผนที่ขึ้น"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <div />

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onPanStart(-1, 0);
              }}
              onPointerUp={onPanStop}
              onPointerLeave={onPanStop}
              onPointerCancel={onPanStop}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors touch-none select-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                activePanDir.x < 0
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : isNightUi
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
              title="เลื่อนซ้าย (หรือกดลูกศร ←)"
              aria-label="เลื่อนแผนที่ไปทางซ้าย"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={showOverview}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                isNightUi
                  ? 'bg-slate-800/70 text-emerald-400 hover:bg-slate-700'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
              title="กลับมุมมองภาพรวม"
              aria-label="กลับมุมมองภาพรวม"
            >
              <Compass className="h-4 w-4" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onPanStart(1, 0);
              }}
              onPointerUp={onPanStop}
              onPointerLeave={onPanStop}
              onPointerCancel={onPanStop}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors touch-none select-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                activePanDir.x > 0
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : isNightUi
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
              title="เลื่อนขวา (หรือกดลูกศร →)"
              aria-label="เลื่อนแผนที่ไปทางขวา"
            >
              <ArrowRight className="h-4 w-4" />
            </button>

            <div />
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onPanStart(0, -1);
              }}
              onPointerUp={onPanStop}
              onPointerLeave={onPanStop}
              onPointerCancel={onPanStop}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors touch-none select-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                activePanDir.z < 0
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : isNightUi
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
              title="เลื่อนลง (หรือกดลูกศร ↓)"
              aria-label="เลื่อนแผนที่ลง"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <div />
          </div>
          <div className={`mt-1 text-center text-[10px] font-medium ${mutedTextClass}`}>
            ลูกศร ↑↓←→
          </div>
        </div>
      </div>
    </div>
  );
}
