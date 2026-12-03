import React, { useState, useMemo, useRef, useEffect } from 'react';
import QRCode from 'qrcode';
import html2canvas from 'html2canvas';
import { MUSCLE_GROUPS_DATA } from '../data/trainerData';
import { GymBrand } from '../data/gymsData';
import {
    Search,
    Printer,
    Trash2,
    Copy,
    Check,
    QrCode,
    Plus,
    X,
    Download,
    Upload,
    Sparkles,
    Dumbbell,
    Flame,
    Zap,
    Shield,
    Crown,
    Camera,
    Wand2,
} from 'lucide-react';

interface SearchableExercise {
    id: string;
    name: string;
    muscleKey: string;
    muscleName: string;
    equipmentName: string;
}

interface GeneratedQrCard extends SearchableExercise {
    url: string;
    qrDataUrl: string;
}

type PresetIconKey = 'dumbbell' | 'flame' | 'zap' | 'shield' | 'crown';

const PRESET_ICONS: { key: PresetIconKey; label: string; Icon: React.FC<{ size?: number; color?: string }> }[] = [
    { key: 'dumbbell', label: 'Mancuerna', Icon: ({ size = 18, color }) => <Dumbbell size={size} color={color} /> },
    { key: 'flame', label: 'Fuego', Icon: ({ size = 18, color }) => <Flame size={size} color={color} /> },
    { key: 'zap', label: 'Energía', Icon: ({ size = 18, color }) => <Zap size={size} color={color} /> },
    { key: 'shield', label: 'Escudo', Icon: ({ size = 18, color }) => <Shield size={size} color={color} /> },
    { key: 'crown', label: 'Corona', Icon: ({ size = 18, color }) => <Crown size={size} color={color} /> },
];

const COLOR_PRESETS = [
    { hex: '#22c55e', name: 'Verde' },
    { hex: '#ef4444', name: 'Rojo' },
    { hex: '#3b82f6', name: 'Azul' },
    { hex: '#f59e0b', name: 'Ámbar' },
    { hex: '#a855f7', name: 'Violeta' },
    { hex: '#ec4899', name: 'Rosa' },
    { hex: '#06b6d4', name: 'Cian' },
    { hex: '#ffffff', name: 'Blanco' },
];

const PRODUCTION_ORIGIN = 'https://fiberfit.netlify.app';

type BgRemoveMode = 'auto' | 'dark' | 'light';

/**
 * Quita el fondo de una foto/logo de forma inteligente:
 * - 'auto': detecta si el fondo de los bordes es oscuro o claro y aplica el recorte óptimo.
 * - 'dark': elimina fondos oscuros/sombras (ideal para logos claros en carteles o pantallas negras).
 * - 'light': elimina fondos claros/blancos (ideal para logos en papel o paredes claras).
 * Luego recorta automáticamente los márgenes transparentes para que el logo se vea grande y limpio.
 */
const removeBackgroundFromImage = (
    dataUrl: string,
    tolerance = 55,
    mode: BgRemoveMode = 'auto'
): Promise<string> => {
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const maxDim = 600;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));

            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                resolve(dataUrl);
                return;
            }

            ctx.drawImage(img, 0, 0, w, h);
            const imageData = ctx.getImageData(0, 0, w, h);
            const data = imageData.data;

            // Muestrear el perímetro para detectar si el fondo es oscuro o claro
            let borderLumSum = 0;
            let borderCount = 0;
            const step = Math.max(1, Math.floor(Math.min(w, h) / 40));
            const samplePixel = (x: number, y: number) => {
                const idx = (y * w + x) * 4;
                const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
                borderLumSum += lum;
                borderCount++;
            };
            for (let x = 0; x < w; x += step) {
                samplePixel(x, 0);
                samplePixel(x, h - 1);
            }
            for (let y = 0; y < h; y += step) {
                samplePixel(0, y);
                samplePixel(w - 1, y);
            }
            const avgBorderLum = borderCount > 0 ? borderLumSum / borderCount : 128;

            const effectiveMode: 'dark' | 'light' =
                mode === 'auto' ? (avgBorderLum < 128 ? 'dark' : 'light') : mode;

            // Umbral basado en la sensibilidad (tolerance: 15..120)
            if (effectiveMode === 'dark') {
                const cutLow = Math.min(200, avgBorderLum + tolerance * 0.85);
                const cutHigh = Math.min(245, cutLow + 45);
                for (let i = 0; i < data.length; i += 4) {
                    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
                    const sat = Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
                    // Preservar colores vivos aunque sean de luminancia media
                    const effectiveVal = lum + sat * 0.35;
                    if (effectiveVal <= cutLow) {
                        data[i + 3] = 0;
                    } else if (effectiveVal < cutHigh) {
                        const alpha = (effectiveVal - cutLow) / (cutHigh - cutLow);
                        data[i + 3] = Math.round(data[i + 3] * alpha);
                    }
                }
            } else {
                const cutHigh = Math.max(60, avgBorderLum - tolerance * 0.85);
                const cutLow = Math.max(15, cutHigh - 45);
                for (let i = 0; i < data.length; i += 4) {
                    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
                    const sat = Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
                    const effectiveVal = lum - sat * 0.35;
                    if (effectiveVal >= cutHigh) {
                        data[i + 3] = 0;
                    } else if (effectiveVal > cutLow) {
                        const alpha = (cutHigh - effectiveVal) / (cutHigh - cutLow);
                        data[i + 3] = Math.round(data[i + 3] * alpha);
                    }
                }
            }

            ctx.putImageData(imageData, 0, 0);

            // Auto-recorte al contenido visible del logo
            let minX = w, minY = h, maxX = 0, maxY = 0;
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    if (data[(y * w + x) * 4 + 3] > 30) {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }

            if (maxX > minX && maxY > minY) {
                const pad = 4;
                const cropX = Math.max(0, minX - pad);
                const cropY = Math.max(0, minY - pad);
                const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
                const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

                const outCanvas = document.createElement('canvas');
                outCanvas.width = cropW;
                outCanvas.height = cropH;
                const outCtx = outCanvas.getContext('2d');
                if (outCtx) {
                    outCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
                    resolve(outCanvas.toDataURL('image/png'));
                    return;
                }
            }

            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
    });
};

const normalizeText = (text: string) =>
    text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

const getBaseOrigin = () => {
    const origin = window.location.origin;
    if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
        return PRODUCTION_ORIGIN;
    }
    return origin;
};

interface QrGeneratorViewProps {
    gym?: GymBrand | null;
}

export const QrGeneratorView: React.FC<QrGeneratorViewProps> = ({ gym = null }) => {
    const allExercises = useMemo<SearchableExercise[]>(() => {
        const list: SearchableExercise[] = [];
        const seen = new Set<string>();

        Object.entries(MUSCLE_GROUPS_DATA).forEach(([muscleKey, muscleData]) => {
            muscleData.equipmentCategories.forEach((cat) => {
                cat.exercises.forEach((ex) => {
                    const uniqueKey = `${muscleKey}:${ex.id}`;
                    if (!seen.has(uniqueKey)) {
                        seen.add(uniqueKey);
                        list.push({
                            id: ex.id,
                            name: ex.name,
                            muscleKey,
                            muscleName: muscleData.name,
                            equipmentName: cat.name,
                        });
                    }
                });
            });
        });

        return list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    }, []);

    // Ejercicio inicial para que la vista previa ya se vea lista al abrir /Qrs
    const defaultExercise = useMemo(() => {
        return (
            allExercises.find((e) => e.id === 'press-de-pecho-en-banco-plano') ||
            allExercises.find((e) => e.id === 'dorsales-trasnuca') ||
            allExercises[0]
        );
    }, [allExercises]);

    const [selectedExercise, setSelectedExercise] = useState<SearchableExercise | null>(defaultExercise || null);
    const [previewQrUrl, setPreviewQrUrl] = useState<string>('');
    const [previewTargetUrl, setPreviewTargetUrl] = useState<string>('');

    // Personalización rápida en /Qrs (se sincroniza con prop `gym` si viene desde /gyms)
    const [customGymName, setCustomGymName] = useState<string>(gym?.name || '');
    const [rawLogoUrl, setRawLogoUrl] = useState<string>(gym?.logoUrl || '');
    const [customLogoUrl, setCustomLogoUrl] = useState<string>(gym?.logoUrl || '');
    const [removeBgEnabled, setRemoveBgEnabled] = useState<boolean>(false);
    const [bgMode, setBgMode] = useState<BgRemoveMode>('auto');
    const [bgTolerance, setBgTolerance] = useState<number>(60);
    const [processingLogo, setProcessingLogo] = useState<boolean>(false);
    const [customColor, setCustomColor] = useState<string>(gym?.primaryColor || '#22c55e');
    const [presetIcon, setPresetIcon] = useState<PresetIconKey>('dumbbell');
    const [logoNotice, setLogoNotice] = useState<string | null>(null);

    // Buscador y cola de impresión opcional
    const [query, setQuery] = useState('');
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [cards, setCards] = useState<GeneratedQrCard[]>([]);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

    const searchContainerRef = useRef<HTMLDivElement>(null);
    const previewCardRef = useRef<HTMLElement | null>(null);
    const cardRefs = useRef<Record<string, HTMLElement | null>>({});

    // Sincronizar si el componente recibe `gym` desde /gyms
    useEffect(() => {
        if (gym) {
            setCustomGymName(gym.name);
            setRawLogoUrl(gym.logoUrl || '');
            setCustomLogoUrl(gym.logoUrl || '');
            setRemoveBgEnabled(false);
            setCustomColor(gym.primaryColor || '#22c55e');
        }
    }, [gym]);

    // Procesar recorte de fondo cuando cambia rawLogoUrl, removeBgEnabled o bgTolerance
    useEffect(() => {
        if (!rawLogoUrl) {
            setCustomLogoUrl('');
            return;
        }
        if (!removeBgEnabled) {
            setCustomLogoUrl(rawLogoUrl);
            return;
        }
        let cancelled = false;
        setProcessingLogo(true);
        removeBackgroundFromImage(rawLogoUrl, bgTolerance, bgMode).then((cleaned) => {
            if (!cancelled) {
                setCustomLogoUrl(cleaned);
                setProcessingLogo(false);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [rawLogoUrl, removeBgEnabled, bgTolerance, bgMode]);

    const accentColor = customColor || '#22c55e';
    const effectiveBrandName = customGymName.trim();

    const buildExerciseUrl = (muscleKey: string, exerciseId: string) => {
        const base = getBaseOrigin();
        if (gym?.slug) {
            return `${base}/gym/${gym.slug}/trainer/${muscleKey}/${exerciseId}`;
        }
        return `${base}/trainer/${muscleKey}/${exerciseId}`;
    };

    // Generar QR en tiempo real para la vista previa
    useEffect(() => {
        if (!selectedExercise) return;
        let cancelled = false;
        const url = buildExerciseUrl(selectedExercise.muscleKey, selectedExercise.id);
        setPreviewTargetUrl(url);

        QRCode.toDataURL(url, {
            width: 512,
            margin: 1,
            errorCorrectionLevel: 'H',
            color: { dark: '#0a0a0c', light: '#ffffff' },
        }).then((dataUrl) => {
            if (!cancelled) setPreviewQrUrl(dataUrl);
        });

        return () => {
            cancelled = true;
        };
    }, [selectedExercise, gym?.slug]);

    // Pegar logo directamente con Ctrl+V desde el portapapeles
    useEffect(() => {
        const handlePaste = (e: ClipboardEvent) => {
            const items = e.clipboardData?.items;
            if (!items) return;
            for (const item of items) {
                if (item.type.startsWith('image/')) {
                    const file = item.getAsFile();
                    if (file) {
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                            if (typeof ev.target?.result === 'string') {
                                setRawLogoUrl(ev.target.result);
                                setRemoveBgEnabled(false);
                                setLogoNotice(null);
                            }
                        };
                        reader.readAsDataURL(file);
                        break;
                    }
                }
            }
        };
        window.addEventListener('paste', handlePaste);
        return () => window.removeEventListener('paste', handlePaste);
    }, []);

    // Cerrar dropdown al hacer clic afuera
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const filteredExercises = useMemo(() => {
        const q = normalizeText(query.trim());
        if (!q) return allExercises.slice(0, 12);
        return allExercises
            .filter((ex) => {
                const haystack = normalizeText(`${ex.name} ${ex.muscleName} ${ex.equipmentName}`);
                return haystack.includes(q);
            })
            .slice(0, 15);
    }, [query, allExercises]);

    const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>, autoRemoveBg = false) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
            setLogoNotice(
                'Si el logo está en PDF, hacé una captura de pantalla del logo y pegala directo acá con Ctrl+V (o subilo como PNG/JPG/SVG).'
            );
            return;
        }

        setLogoNotice(null);
        const reader = new FileReader();
        reader.onload = (ev) => {
            if (typeof ev.target?.result === 'string') {
                setRawLogoUrl(ev.target.result);
                setRemoveBgEnabled(autoRemoveBg);
            }
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    const handleSelectExercise = (ex: SearchableExercise) => {
        setSelectedExercise(ex);
        setQuery('');
        setIsDropdownOpen(false);
    };

    const handleAddCurrentToSheet = () => {
        if (!selectedExercise || !previewQrUrl) return;
        const exists = cards.some(
            (c) => c.id === selectedExercise.id && c.muscleKey === selectedExercise.muscleKey
        );
        if (exists) return;
        setCards((prev) => [
            { ...selectedExercise, url: previewTargetUrl, qrDataUrl: previewQrUrl },
            ...prev,
        ]);
    };

    const handleRemoveCard = (muscleKey: string, id: string) => {
        setCards((prev) => prev.filter((c) => !(c.muscleKey === muscleKey && c.id === id)));
    };

    const handleCopyUrl = async (key: string, url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(null), 1800);
        } catch {
            window.prompt('Copiá este link:', url);
        }
    };

    const downloadElementAsPng = async (el: HTMLElement | null, filename: string, key: string) => {
        if (!el) return;
        setDownloadingKey(key);
        try {
            const canvas = await html2canvas(el, {
                scale: 3,
                backgroundColor: null,
                useCORS: true,
            });
            const link = document.createElement('a');
            link.download = filename;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } finally {
            setDownloadingKey(null);
        }
    };

    const renderPresetIcon = (size = 18) => {
        const found = PRESET_ICONS.find((p) => p.key === presetIcon) || PRESET_ICONS[0];
        const IconComp = found.Icon;
        return <IconComp size={size} color={accentColor} />;
    };

    const renderSignCard = (
        exercise: SearchableExercise,
        qrDataUrl: string,
        refSetter: (el: HTMLElement | null) => void
    ) => (
        <article ref={refSetter} className="qr-sign">
            {/* Brand Header */}
            <div className="flex items-center gap-2.5 z-10 max-w-full px-2">
                {customLogoUrl ? (
                    <img
                        src={customLogoUrl}
                        alt={effectiveBrandName || 'Logo'}
                        className={
                            removeBgEnabled
                                ? 'h-[46px] max-w-[120px] object-contain shrink-0'
                                : 'w-[40px] h-[40px] rounded-lg object-contain bg-white/5 p-0.5 shrink-0'
                        }
                        style={removeBgEnabled ? undefined : { border: `1px solid ${accentColor}60` }}
                    />
                ) : (
                    <div
                        className="w-[32px] h-[32px] rounded-lg flex items-center justify-center shrink-0"
                        style={{
                            background: `${accentColor}22`,
                            border: `1px solid ${accentColor}60`,
                        }}
                    >
                        {renderPresetIcon(18)}
                    </div>
                )}

                {effectiveBrandName ? (
                    <div className="text-[20px] font-black tracking-tight text-white truncate">
                        {effectiveBrandName}
                    </div>
                ) : (
                    <div className="text-[20px] font-black tracking-tight text-white">
                        Fiber<span style={{ color: accentColor }}>Fit</span>
                    </div>
                )}
            </div>

            {/* Exercise Title */}
            <div className="text-center z-10 w-full px-1">
                <div
                    className="inline-block text-[11px] font-extrabold tracking-[0.14em] uppercase px-3 py-1 rounded-full mb-2.5"
                    style={{
                        color: accentColor,
                        background: `${accentColor}24`,
                        border: `1px solid ${accentColor}60`,
                    }}
                >
                    {exercise.muscleName}
                </div>
                <h2
                    className="font-black uppercase text-white tracking-tight leading-[1.12]"
                    style={{
                        fontSize: exercise.name.length > 26 ? '19px' : '23px',
                    }}
                >
                    {exercise.name}
                </h2>
            </div>

            {/* QR Box */}
            <div
                className="z-10 w-[215px] h-[215px] bg-white rounded-[18px] p-3 relative flex items-center justify-center"
                style={{ boxShadow: `0 0 0 4px ${accentColor}38` }}
            >
                <span className="qr-corner tl" />
                <span className="qr-corner tr" />
                <span className="qr-corner bl" />
                <span className="qr-corner br" />
                {qrDataUrl ? (
                    <img
                        src={qrDataUrl}
                        alt={`QR ${exercise.name}`}
                        className="w-full h-full object-contain"
                    />
                ) : (
                    <div className="text-xs font-bold text-zinc-400">Generando QR...</div>
                )}
            </div>

            {/* CTA Footer */}
            <div className="z-10 w-full bg-[#18181b] border border-[#27272a] rounded-xl px-3.5 py-2.5 flex items-center justify-center gap-2.5">
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={accentColor}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    <rect width="5" height="5" x="3" y="3" rx="1" />
                    <rect width="5" height="5" x="16" y="3" rx="1" />
                    <rect width="5" height="5" x="3" y="16" rx="1" />
                    <path d="M21 16h-3a2 2 0 0 0-2 2v3" />
                    <path d="M21 21v.01" />
                    <path d="M12 7v3a2 2 0 0 1-2 2H7" />
                    <path d="M3 12h.01" />
                    <path d="M12 3h.01" />
                    <path d="M12 16v.01" />
                    <path d="M16 12h1" />
                    <path d="M21 12v.01" />
                    <path d="M12 21v-1" />
                </svg>
                <div className="text-left">
                    <div className="text-[12px] font-extrabold tracking-wider uppercase text-white">
                        Escaneá el QR
                    </div>
                    <div className="text-[11px] text-[#a1a1aa]">
                        Mirá la técnica y ejecución en la app
                    </div>
                </div>
            </div>

            <div className="z-10 text-[10px] font-semibold tracking-[0.12em] uppercase text-[#52525b]">
                {effectiveBrandName ? `${effectiveBrandName} · Powered by FiberFit` : 'Entrená con Inteligencia'}
            </div>
        </article>
    );

    return (
        <div className="qr-page w-full max-w-6xl mx-auto px-2 sm:px-4 py-4 md:py-6 text-gray-100">
            <style>{`
                .qr-sign {
                    width: 10cm;
                    height: 15cm;
                    background: linear-gradient(165deg, #141417 0%, #0a0a0c 100%);
                    border: 2px solid #27272a;
                    border-radius: 20px;
                    padding: 24px 22px 22px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: space-between;
                    position: relative;
                    overflow: hidden;
                    box-shadow: 0 20px 45px rgba(0, 0, 0, 0.55);
                    page-break-inside: avoid;
                    break-inside: avoid;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                }
                .qr-sign::before {
                    content: '';
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    height: 6px;
                    background: ${accentColor};
                }
                .qr-sign::after {
                    content: '';
                    position: absolute;
                    top: -70px;
                    left: 50%;
                    transform: translateX(-50%);
                    width: 240px;
                    height: 160px;
                    background: radial-gradient(circle, ${accentColor}2e 0%, ${accentColor}00 70%);
                    pointer-events: none;
                }
                .qr-corner {
                    position: absolute;
                    width: 18px;
                    height: 18px;
                    border-color: ${accentColor};
                    border-style: solid;
                    pointer-events: none;
                }
                .qr-corner.tl { top: -5px; left: -5px; border-width: 3.5px 0 0 3.5px; border-top-left-radius: 8px; }
                .qr-corner.tr { top: -5px; right: -5px; border-width: 3.5px 3.5px 0 0; border-top-right-radius: 8px; }
                .qr-corner.bl { bottom: -5px; left: -5px; border-width: 0 0 3.5px 3.5px; border-bottom-left-radius: 8px; }
                .qr-corner.br { bottom: -5px; right: -5px; border-width: 0 3.5px 3.5px 0; border-bottom-right-radius: 8px; }

                @media print {
                    header, footer, .no-print {
                        display: none !important;
                    }
                    body, #root, main {
                        background: #ffffff !important;
                        padding: 0 !important;
                        margin: 0 !important;
                    }
                    .qr-page {
                        max-width: none !important;
                        padding: 0.4cm !important;
                    }
                    .qr-grid {
                        gap: 0.6cm !important;
                        justify-content: flex-start !important;
                    }
                    .qr-sign {
                        box-shadow: none !important;
                        border-color: #18181b !important;
                    }
                }
            `}</style>

            {/* Encabezado */}
            <div className="no-print text-center mb-6">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-green-400 bg-green-500/10 border border-green-500/30 px-3 py-1 rounded-full mb-2">
                    <Sparkles size={13} />
                    Muestra en Vivo · QR Sin Vencimiento
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    Creador de Carteles QR para Máquinas
                </h1>
                <p className="text-sm text-zinc-400 mt-1 max-w-xl mx-auto">
                    Armá al instante una muestra personalizada con el logo del gimnasio y el ejercicio que elija tu cliente.
                </p>
            </div>

            {/* 1. PANEL DE CONTROLES: BUSCADOR DE EJERCICIO + LOGO / ICONO DEL GYM */}
            <section className="no-print bg-[#141416] border border-zinc-800 rounded-2xl p-5 sm:p-6 mb-8 shadow-xl">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Columna A: Buscador de ejercicio */}
                    <div>
                        <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-green-400 mb-2">
                            <QrCode size={14} />
                            1. Elegí el ejercicio ({allExercises.length} disponibles)
                        </label>
                        <div ref={searchContainerRef} className="relative">
                            <div className="relative flex items-center">
                                <Search size={18} className="absolute left-3.5 text-zinc-400 pointer-events-none" />
                                <input
                                    type="text"
                                    value={query}
                                    onFocus={() => setIsDropdownOpen(true)}
                                    onChange={(e) => {
                                        setQuery(e.target.value);
                                        setIsDropdownOpen(true);
                                    }}
                                    placeholder={
                                        selectedExercise
                                            ? `Actual: ${selectedExercise.name} — buscá otro...`
                                            : 'Buscá un ejercicio (ej: Banco plano, Sentadilla...)'
                                    }
                                    className="w-full pl-10 pr-10 py-3 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-green-500 focus:outline-none text-white placeholder-zinc-500 text-sm transition-colors"
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => setQuery('')}
                                        className="absolute right-3 p-1 text-zinc-400 hover:text-white"
                                        aria-label="Limpiar búsqueda"
                                    >
                                        <X size={16} />
                                    </button>
                                )}
                            </div>

                            {isDropdownOpen && (
                                <div className="absolute z-30 mt-2 w-full max-h-72 overflow-y-auto rounded-xl bg-zinc-950 border border-zinc-800 shadow-2xl divide-y divide-zinc-900">
                                    {filteredExercises.length === 0 ? (
                                        <div className="p-4 text-sm text-zinc-400 text-center">
                                            No se encontraron ejercicios para "{query}".
                                        </div>
                                    ) : (
                                        filteredExercises.map((ex) => {
                                            const isCurrent =
                                                selectedExercise?.id === ex.id &&
                                                selectedExercise?.muscleKey === ex.muscleKey;
                                            return (
                                                <button
                                                    key={`${ex.muscleKey}:${ex.id}`}
                                                    type="button"
                                                    onClick={() => handleSelectExercise(ex)}
                                                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-900 transition-colors"
                                                >
                                                    <div>
                                                        <div className="text-sm font-bold text-white">{ex.name}</div>
                                                        <div className="text-xs text-zinc-400">
                                                            {ex.muscleName} · {ex.equipmentName}
                                                        </div>
                                                    </div>
                                                    {isCurrent && (
                                                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-green-500/15 text-green-400">
                                                            En vista previa
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="mt-4">
                            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                                Nombre del Gimnasio (opcional)
                            </label>
                            <input
                                type="text"
                                value={customGymName}
                                onChange={(e) => setCustomGymName(e.target.value)}
                                placeholder="Dejalo vacío para FiberFit o escribí ej: Gym Atila"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-green-500 focus:outline-none text-white placeholder-zinc-500 text-sm"
                            />
                        </div>
                    </div>

                    {/* Columna B: Selector de Logo / Ícono y Color del Gym */}
                    <div className="space-y-5">
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-green-400 mb-2">
                                2. Logo o ícono del gimnasio
                            </label>
                            <div className="flex flex-wrap items-center gap-2.5">
                                {/* Botón Cámara: abre cámara trasera en mobile y quita fondo automáticamente */}
                                <label className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-green-500 hover:bg-green-400 active:scale-95 text-green-950 text-xs sm:text-sm font-extrabold cursor-pointer transition-all shadow-md shadow-green-500/20">
                                    <Camera size={17} />
                                    Sacar foto al logo
                                    <input
                                        type="file"
                                        accept="image/*"
                                        capture="environment"
                                        onChange={(e) => handleLogoFileChange(e, true)}
                                        className="hidden"
                                    />
                                </label>

                                <label className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 active:scale-95 border border-zinc-700 text-xs sm:text-sm font-bold text-white cursor-pointer transition-all">
                                    <Upload size={15} className="text-green-400" />
                                    Subir imagen
                                    <input
                                        type="file"
                                        accept="image/*,.svg,.pdf"
                                        onChange={(e) => handleLogoFileChange(e, false)}
                                        className="hidden"
                                    />
                                </label>

                                {rawLogoUrl && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setRawLogoUrl('');
                                            setCustomLogoUrl('');
                                            setRemoveBgEnabled(false);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl bg-zinc-950 hover:bg-red-950/40 text-zinc-400 hover:text-red-400 border border-zinc-800 text-xs font-bold transition-colors"
                                    >
                                        <X size={14} />
                                        Quitar
                                    </button>
                                )}
                            </div>

                            {/* Controles de quitar fondo cuando hay un logo cargado */}
                            {rawLogoUrl && (
                                <div className="mt-3 p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex flex-col gap-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setRemoveBgEnabled((v) => !v)}
                                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors ${
                                                removeBgEnabled
                                                    ? 'bg-green-500/15 text-green-400 border-green-500/40'
                                                    : 'bg-zinc-900 text-zinc-300 border-zinc-700'
                                            }`}
                                        >
                                            <Wand2 size={14} />
                                            {processingLogo
                                                ? 'Quitando fondo...'
                                                : removeBgEnabled
                                                    ? 'Sin fondo (activado)'
                                                    : 'Quitar fondo automáticamente'}
                                        </button>
                                        {removeBgEnabled && (
                                            <span className="text-[11px] font-mono text-zinc-400">
                                                Sensibilidad: {bgTolerance}
                                            </span>
                                        )}
                                    </div>
                                    {removeBgEnabled && (
                                        <>
                                            <div className="flex items-center gap-1.5">
                                                {(
                                                    [
                                                        { id: 'auto', label: 'Auto' },
                                                        { id: 'dark', label: 'Fondo oscuro' },
                                                        { id: 'light', label: 'Fondo claro' },
                                                    ] as { id: BgRemoveMode; label: string }[]
                                                ).map((m) => (
                                                    <button
                                                        key={m.id}
                                                        type="button"
                                                        onClick={() => setBgMode(m.id)}
                                                        className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                                                            bgMode === m.id
                                                                ? 'bg-zinc-800 text-white border-green-500/60'
                                                                : 'bg-zinc-900/60 text-zinc-400 border-zinc-800'
                                                        }`}
                                                    >
                                                        {m.label}
                                                    </button>
                                                ))}
                                            </div>
                                            <input
                                                type="range"
                                                min={15}
                                                max={140}
                                                value={bgTolerance}
                                                onChange={(e) => setBgTolerance(Number(e.target.value))}
                                                className="w-full h-2 cursor-pointer"
                                                aria-label="Sensibilidad de recorte de fondo"
                                            />
                                        </>
                                    )}
                                </div>
                            )}

                            {logoNotice && (
                                <p className="mt-2 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                                    {logoNotice}
                                </p>
                            )}
                        </div>

                        {/* Íconos rápidos si no sube logo */}
                        {!customLogoUrl && (
                            <div>
                                <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
                                    O elegí un ícono rápido
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
                                    {PRESET_ICONS.map(({ key, label, Icon }) => {
                                        const active = presetIcon === key;
                                        return (
                                            <button
                                                key={key}
                                                type="button"
                                                onClick={() => setPresetIcon(key)}
                                                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border active:scale-95 transition-all ${
                                                    active
                                                        ? 'bg-zinc-900 text-white border-white/40'
                                                        : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white'
                                                }`}
                                            >
                                                <Icon size={15} color={active ? accentColor : '#a1a1aa'} />
                                                {label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Color principal — botones grandes y táctiles para mobile */}
                        <div>
                            <span className="block text-xs font-bold uppercase tracking-wider text-green-400 mb-2.5">
                                3. Color del cartel (tocá para cambiar)
                            </span>
                            <div className="grid grid-cols-5 sm:flex sm:flex-wrap items-center gap-3">
                                {COLOR_PRESETS.map(({ hex, name }) => {
                                    const isSelected = accentColor.toLowerCase() === hex.toLowerCase();
                                    return (
                                        <button
                                            key={hex}
                                            type="button"
                                            onClick={() => setCustomColor(hex)}
                                            title={name}
                                            aria-label={`Color ${name}`}
                                            className={`w-12 h-12 sm:w-11 sm:h-11 rounded-2xl border-2 flex items-center justify-center active:scale-90 transition-all shadow-md ${
                                                isSelected
                                                    ? 'border-white scale-105 ring-2 ring-white/40'
                                                    : 'border-zinc-700/80'
                                            }`}
                                            style={{ backgroundColor: hex }}
                                        >
                                            {isSelected && (
                                                <Check
                                                    size={20}
                                                    strokeWidth={3}
                                                    color={hex === '#ffffff' || hex === '#f59e0b' ? '#09090b' : '#ffffff'}
                                                />
                                            )}
                                        </button>
                                    );
                                })}

                                {/* Selector de color personalizado grande y táctil */}
                                <label
                                    className="w-12 h-12 sm:w-11 sm:h-11 rounded-2xl border-2 border-dashed border-zinc-600 hover:border-white bg-zinc-900 flex items-center justify-center cursor-pointer active:scale-90 transition-all"
                                    title="Elegir otro color"
                                >
                                    <Plus size={18} className="text-zinc-300" />
                                    <input
                                        type="color"
                                        value={accentColor}
                                        onChange={(e) => setCustomColor(e.target.value)}
                                        className="sr-only"
                                    />
                                </label>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 2. VISTA PREVIA EN VIVO DEL CARTEL */}
            {selectedExercise && (
                <section className={`flex flex-col items-center mb-8 ${cards.length > 0 ? 'no-print' : ''}`}>
                    <div className="no-print mb-3 flex flex-wrap items-center justify-center gap-2">
                        <button
                            type="button"
                            onClick={() =>
                                downloadElementAsPng(
                                    previewCardRef.current,
                                    `${effectiveBrandName ? effectiveBrandName.toLowerCase().replace(/\s+/g, '-') : 'fiberfit'}-qr-${selectedExercise.id}.png`,
                                    'preview'
                                )
                            }
                            disabled={downloadingKey === 'preview'}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-green-500 hover:bg-green-400 disabled:opacity-50 text-green-950 font-extrabold text-sm transition-colors shadow-lg shadow-green-500/20"
                        >
                            <Download size={16} />
                            {downloadingKey === 'preview' ? 'Generando PNG...' : 'Descargar PNG'}
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-700 font-bold text-sm transition-colors"
                        >
                            <Printer size={16} className="text-green-400" />
                            Imprimir / PDF
                        </button>
                        <button
                            type="button"
                            onClick={handleAddCurrentToSheet}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 font-bold text-sm transition-colors"
                        >
                            <Plus size={16} className="text-green-400" />
                            Sumar a hoja ({cards.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => handleCopyUrl('preview', previewTargetUrl)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800 text-xs font-bold transition-colors"
                            title={previewTargetUrl}
                        >
                            {copiedKey === 'preview' ? (
                                <>
                                    <Check size={14} className="text-green-400" />
                                    <span className="text-green-400">Link copiado</span>
                                </>
                            ) : (
                                <>
                                    <Copy size={14} />
                                    <span>Copiar link</span>
                                </>
                            )}
                        </button>
                    </div>

                    <div className="qr-grid flex justify-center">
                        {renderSignCard(selectedExercise, previewQrUrl, (el) => {
                            previewCardRef.current = el;
                        })}
                    </div>
                </section>
            )}

            {/* 3. HOJA DE IMPRESIÓN (si sumó varios carteles) */}
            {cards.length > 0 && (
                <section>
                    <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-4 px-1">
                        <h2 className="text-lg font-extrabold text-white">
                            Hoja de impresión ({cards.length} {cards.length === 1 ? 'cartel' : 'carteles'})
                        </h2>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setCards([])}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-bold"
                            >
                                <Trash2 size={14} />
                                Vaciar hoja
                            </button>
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-500 hover:bg-green-400 text-green-950 text-xs font-extrabold"
                            >
                                <Printer size={14} />
                                Imprimir toda la hoja
                            </button>
                        </div>
                    </div>

                    <div className="qr-grid flex flex-wrap justify-center gap-7">
                        {cards.map((card) => {
                            const cardKey = `${card.muscleKey}:${card.id}`;
                            return (
                                <div key={cardKey} className="flex flex-col items-center gap-2.5">
                                    <div className="no-print w-full flex items-center justify-between px-1">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                downloadElementAsPng(
                                                    cardRefs.current[cardKey],
                                                    `${effectiveBrandName ? effectiveBrandName.toLowerCase().replace(/\s+/g, '-') : 'fiberfit'}-qr-${card.id}.png`,
                                                    cardKey
                                                )
                                            }
                                            disabled={downloadingKey === cardKey}
                                            className="inline-flex items-center gap-1.5 text-xs font-bold text-green-400 hover:text-green-300"
                                        >
                                            <Download size={13} />
                                            {downloadingKey === cardKey ? 'Generando...' : 'Bajar PNG'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveCard(card.muscleKey, card.id)}
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-red-400"
                                        >
                                            <Trash2 size={13} />
                                            Quitar
                                        </button>
                                    </div>
                                    {renderSignCard(card, card.qrDataUrl, (el) => {
                                        cardRefs.current[cardKey] = el;
                                    })}
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}
        </div>
    );
};
