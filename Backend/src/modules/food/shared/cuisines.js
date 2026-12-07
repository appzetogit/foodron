// Pizza / Burger are no longer cuisines; legacy values are folded into "Italian".
const LEGACY_TO_ITALIAN = new Set(['pizza', 'pizzas', 'burger', 'burgers']);

// Mirrors Frontend/src/modules/Food/constants/cuisines.js's MAX_CUISINES — the frontend only
// disabled picking a 4th cuisine in the UI, it never stopped a direct API call from sending more.
export const MAX_CUISINES = 3;

export const normalizeCuisines = (list) => {
    const seen = new Set();
    const out = [];
    for (const raw of Array.isArray(list) ? list : []) {
        if (out.length >= MAX_CUISINES) break;
        let c = String(raw || '').trim();
        if (!c) continue;
        if (LEGACY_TO_ITALIAN.has(c.toLowerCase())) c = 'Italian';
        const key = c.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(c);
    }
    return out;
};
