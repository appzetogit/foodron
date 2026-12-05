// Pizza / Burger are no longer cuisines; legacy values are folded into "Italian".
const LEGACY_TO_ITALIAN = new Set(['pizza', 'pizzas', 'burger', 'burgers']);

export const normalizeCuisines = (list) => {
    const seen = new Set();
    const out = [];
    for (const raw of Array.isArray(list) ? list : []) {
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
