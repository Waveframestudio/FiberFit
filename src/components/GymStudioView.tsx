import React, { useState } from 'react';
import {
    GymBrand,
    getAllGyms,
    loadCustomGyms,
    saveCustomGyms,
    slugifyGymName,
    GYMS_DATA,
} from '../data/gymsData';
import { QrGeneratorView } from './QrGeneratorView';
import {
    Building2,
    Plus,
    Palette,
    Upload,
    ExternalLink,
    Copy,
    Check,
    Trash2,
    Sparkles,
} from 'lucide-react';

const COLOR_PRESETS = ['#ef4444', '#22c55e', '#3b82f6', '#f59e0b', '#a855f7', '#ec4899', '#06b6d4'];

interface GymStudioViewProps {
    onOpenGymPreview: (gymSlug: string) => void;
}

export const GymStudioView: React.FC<GymStudioViewProps> = ({ onOpenGymPreview }) => {
    const [gyms, setGyms] = useState<Record<string, GymBrand>>(() => getAllGyms());
    const gymList = Object.values(gyms);
    const [selectedSlug, setSelectedSlug] = useState<string>(gymList[0]?.slug || 'atila');
    const [copiedConfig, setCopiedConfig] = useState(false);

    const activeGym: GymBrand = gyms[selectedSlug] || {
        slug: 'nuevo-gym',
        name: 'Nuevo Gimnasio',
        tagline: 'Entrená con Inteligencia',
        primaryColor: '#22c55e',
        logoUrl: '',
        instagram: '',
        address: '',
    };

    const persistGym = (updated: GymBrand, previousSlug?: string) => {
        const custom = loadCustomGyms();
        if (previousSlug && previousSlug !== updated.slug) {
            delete custom[previousSlug];
        }
        custom[updated.slug] = updated;
        saveCustomGyms(custom);

        setGyms((prev) => {
            const next = { ...prev };
            if (previousSlug && previousSlug !== updated.slug && !GYMS_DATA[previousSlug]) {
                delete next[previousSlug];
            }
            next[updated.slug] = updated;
            return next;
        });
        setSelectedSlug(updated.slug);
    };

    const handleFieldChange = (field: keyof GymBrand, value: string) => {
        const updated: GymBrand = { ...activeGym, [field]: value };
        persistGym(updated);
    };

    const handleCreateGym = () => {
        const baseName = `Gimnasio ${gymList.length + 1}`;
        const slug = slugifyGymName(baseName);
        const newGym: GymBrand = {
            slug,
            name: baseName,
            tagline: 'Entrená con Inteligencia',
            primaryColor: '#3b82f6',
            logoUrl: '',
            instagram: '',
            address: '',
        };
        persistGym(newGym);
    };

    const handleSlugChange = (raw: string) => {
        const cleanSlug = slugifyGymName(raw);
        if (!cleanSlug) return;
        const updated: GymBrand = { ...activeGym, slug: cleanSlug };
        persistGym(updated, activeGym.slug);
    };

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const dataUrl = ev.target?.result;
            if (typeof dataUrl === 'string') {
                handleFieldChange('logoUrl', dataUrl);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleDeleteGym = (slug: string) => {
        if (GYMS_DATA[slug]) return;
        const custom = loadCustomGyms();
        delete custom[slug];
        saveCustomGyms(custom);
        const refreshed = getAllGyms();
        setGyms(refreshed);
        const firstKey = Object.keys(refreshed)[0];
        if (firstKey) setSelectedSlug(firstKey);
    };

    const handleCopyConfigSnippet = async () => {
        const snippet = `    '${activeGym.slug}': ${JSON.stringify(activeGym, null, 8)},`;
        try {
            await navigator.clipboard.writeText(snippet);
            setCopiedConfig(true);
            setTimeout(() => setCopiedConfig(false), 2200);
        } catch {
            window.prompt('Copiá esta configuración para src/data/gymsData.ts:', snippet);
        }
    };

    return (
        <div className="w-full max-w-6xl mx-auto px-2 sm:px-4 py-4 md:py-8 text-gray-100">
            {/* Panel de Personalización de Gimnasio (oculto al imprimir) */}
            <section className="no-print bg-[#141416] border border-zinc-800 rounded-2xl p-5 sm:p-7 mb-8 shadow-2xl">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-zinc-800/80">
                    <div>
                        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-green-400 bg-green-500/10 border border-green-500/30 px-3 py-1 rounded-full mb-2">
                            <Sparkles size={13} />
                            Modo Marca Blanca · Gimnasios
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                            Personalización por Gimnasio
                        </h1>
                        <p className="text-sm text-zinc-400 mt-1">
                            Configurá el logo, color y datos de cada gimnasio cliente. Al escanear sus QRs, los socios verán los ejercicios con la marca de ese gimnasio.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            onClick={handleCreateGym}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-700 text-sm font-bold transition-colors"
                        >
                            <Plus size={16} className="text-green-400" />
                            Nuevo Gimnasio
                        </button>
                        <button
                            type="button"
                            onClick={() => onOpenGymPreview(activeGym.slug)}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white font-bold text-sm transition-opacity hover:opacity-90"
                            style={{ backgroundColor: activeGym.primaryColor }}
                        >
                            <ExternalLink size={16} />
                            Ver app como {activeGym.name}
                        </button>
                    </div>
                </div>

                {/* Selector de gimnasios */}
                <div className="flex flex-wrap items-center gap-2 py-5 border-b border-zinc-800/80">
                    {gymList.map((g) => {
                        const isSelected = g.slug === activeGym.slug;
                        return (
                            <button
                                key={g.slug}
                                type="button"
                                onClick={() => setSelectedSlug(g.slug)}
                                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold border transition-all ${
                                    isSelected
                                        ? 'bg-zinc-900 text-white border-white/30 shadow-md'
                                        : 'bg-zinc-950/60 text-zinc-400 border-zinc-800 hover:text-white hover:border-zinc-700'
                                }`}
                            >
                                <span
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: g.primaryColor }}
                                />
                                <span>{g.name}</span>
                                <span className="text-[11px] font-mono text-zinc-500">/gym/{g.slug}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Formulario de personalización */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-6">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                            Nombre del Gimnasio
                        </label>
                        <input
                            type="text"
                            value={activeGym.name}
                            onChange={(e) => handleFieldChange('name', e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-green-500 focus:outline-none text-white text-sm"
                            placeholder="Ej: Gym Atila"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                            URL del Gimnasio (slug)
                        </label>
                        <div className="flex items-center rounded-xl bg-zinc-950 border border-zinc-800 focus-within:border-green-500 overflow-hidden">
                            <span className="px-3 text-xs font-mono text-zinc-500 bg-zinc-900/80 py-2.5 border-r border-zinc-800">
                                /gym/
                            </span>
                            <input
                                type="text"
                                defaultValue={activeGym.slug}
                                key={activeGym.slug}
                                onBlur={(e) => handleSlugChange(e.target.value)}
                                className="w-full px-3 py-2.5 bg-transparent focus:outline-none text-white text-sm font-mono"
                                placeholder="atila"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                            Slogan / Subtítulo
                        </label>
                        <input
                            type="text"
                            value={activeGym.tagline}
                            onChange={(e) => handleFieldChange('tagline', e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-green-500 focus:outline-none text-white text-sm"
                            placeholder="Ej: Fuerza, Técnica & Disciplina"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                            Color Principal
                        </label>
                        <div className="flex items-center gap-2.5">
                            <input
                                type="color"
                                value={activeGym.primaryColor}
                                onChange={(e) => handleFieldChange('primaryColor', e.target.value)}
                                className="w-11 h-10 rounded-lg bg-zinc-950 border border-zinc-800 cursor-pointer p-1"
                            />
                            <div className="flex items-center gap-1.5 flex-wrap">
                                {COLOR_PRESETS.map((hex) => (
                                    <button
                                        key={hex}
                                        type="button"
                                        onClick={() => handleFieldChange('primaryColor', hex)}
                                        className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${
                                            activeGym.primaryColor === hex ? 'border-white scale-110' : 'border-transparent'
                                        }`}
                                        style={{ backgroundColor: hex }}
                                        aria-label={`Color ${hex}`}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                            Logo del Gimnasio
                        </label>
                        <div className="flex items-center gap-2">
                            <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white cursor-pointer transition-colors">
                                <Upload size={14} className="text-green-400" />
                                Subir logo
                                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                            </label>
                            <input
                                type="text"
                                value={activeGym.logoUrl || ''}
                                onChange={(e) => handleFieldChange('logoUrl', e.target.value)}
                                placeholder="o pegá URL de imagen"
                                className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-green-500 focus:outline-none text-white text-xs"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                            Instagram (opcional)
                        </label>
                        <input
                            type="text"
                            value={activeGym.instagram || ''}
                            onChange={(e) => handleFieldChange('instagram', e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-green-500 focus:outline-none text-white text-sm"
                            placeholder="@gymatila"
                        />
                    </div>
                </div>

                {/* Acciones inferiores: copiar config para deploy / eliminar */}
                <div className="mt-6 pt-5 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Building2 size={15} style={{ color: activeGym.primaryColor }} />
                        <span>
                            Los carteles QR generados abajo apuntarán a{' '}
                            <code className="text-zinc-200 bg-zinc-900 px-1.5 py-0.5 rounded">
                                /gym/{activeGym.slug}/trainer/...
                            </code>
                        </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                        {!GYMS_DATA[activeGym.slug] && (
                            <button
                                type="button"
                                onClick={() => handleDeleteGym(activeGym.slug)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 hover:bg-red-950/50 text-zinc-400 hover:text-red-400 border border-zinc-800 text-xs font-bold transition-colors"
                            >
                                <Trash2 size={14} />
                                Eliminar
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={handleCopyConfigSnippet}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 text-xs font-bold transition-colors"
                            title="Copiar objeto para pegar en src/data/gymsData.ts y publicar en producción"
                        >
                            {copiedConfig ? (
                                <>
                                    <Check size={14} className="text-green-400" />
                                    <span className="text-green-400">¡Config copiada!</span>
                                </>
                            ) : (
                                <>
                                    <Copy size={14} className="text-green-400" />
                                    <span>Copiar config para deploy</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </section>

            {/* Generador de QRs ya vinculado a este gimnasio */}
            <div className="mb-2 no-print flex items-center gap-2 px-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                <Palette size={14} style={{ color: activeGym.primaryColor }} />
                <span>Generador de carteles QR con marca de {activeGym.name}</span>
            </div>
            <QrGeneratorView gym={activeGym} />
        </div>
    );
};
