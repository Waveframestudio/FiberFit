export interface GymBrand {
    slug: string;
    name: string;
    tagline: string;
    primaryColor: string;
    logoUrl?: string;
    instagram?: string;
    whatsapp?: string;
    address?: string;
}

export const CUSTOM_GYMS_STORAGE_KEY = 'fiberfit_custom_gyms';

/**
 * Gimnasios clientes publicados en producción.
 * Cuando sumes un nuevo gimnasio desde /gyms, podés copiar su objeto
 * y pegarlo acá para que quede disponible en todos los celulares.
 */
export const GYMS_DATA: Record<string, GymBrand> = {
    atila: {
        slug: 'atila',
        name: 'Gym Atila',
        tagline: 'Fuerza, Técnica & Disciplina',
        primaryColor: '#ef4444',
        logoUrl: '',
        instagram: '@gymatila',
        address: 'Sala de Musculación',
    },
};

export const slugifyGymName = (name: string): string =>
    name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

export const loadCustomGyms = (): Record<string, GymBrand> => {
    try {
        const raw = localStorage.getItem(CUSTOM_GYMS_STORAGE_KEY);
        if (!raw) return {};
        return JSON.parse(raw) as Record<string, GymBrand>;
    } catch {
        return {};
    }
};

export const saveCustomGyms = (gyms: Record<string, GymBrand>) => {
    try {
        localStorage.setItem(CUSTOM_GYMS_STORAGE_KEY, JSON.stringify(gyms));
    } catch {
        // Ignore storage quota errors
    }
};

export const getAllGyms = (): Record<string, GymBrand> => {
    return {
        ...GYMS_DATA,
        ...loadCustomGyms(),
    };
};

export const getGymBySlug = (slug: string | null | undefined): GymBrand | null => {
    if (!slug) return null;
    const key = slug.toLowerCase();
    const all = getAllGyms();
    return all[key] || null;
};

export const extractGymSlugFromPath = (pathname: string): string | null => {
    const segments = pathname.split('/').filter(Boolean);
    if (segments[0]?.toLowerCase() === 'gym' && segments[1]) {
        return decodeURIComponent(segments[1]).toLowerCase();
    }
    return null;
};
