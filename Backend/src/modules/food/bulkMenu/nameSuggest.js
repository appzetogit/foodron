const norm = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const distance = (a, b) => {
    const row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i += 1) {
        let prev = row[0];
        row[0] = i;
        for (let j = 1; j <= b.length; j += 1) {
            const temp = row[j];
            row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
            prev = temp;
        }
    }
    return row[b.length];
};

/** Closest known names for a typo ("Burgr" -> "Burger"): small edit distance, or one contains the other. */
export function suggestNames(input, names, max = 3) {
    const wanted = norm(input);
    if (!wanted) return [];
    const tolerance = Math.max(2, Math.floor(wanted.length * 0.34));
    return [...new Set(names)]
        .map((name) => {
            const candidate = norm(name);
            const contains = Math.min(wanted.length, candidate.length) >= 3 && (candidate.includes(wanted) || wanted.includes(candidate));
            return { name, d: distance(wanted, candidate), contains };
        })
        .filter((x) => x.d <= tolerance || x.contains)
        .sort((a, b) => a.d - b.d)
        .slice(0, max)
        .map((x) => x.name);
}
