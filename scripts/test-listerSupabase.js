// Teste SupabaseProvider.prototype.lister (lecture groupee) contre un faux PostgREST en memoire.
// node scripts/test-listerSupabase.js
const vm = require('vm');
const fs = require('fs');
const assert = require('assert');

const racine = require('path').join(__dirname, '..');
const table = [];
for (let i = 1; i <= 23; i++) {
    const t = 'STU' + String(i).padStart(3, '0');
    table.push({ key: `p1:${t}:student_${t}_progress`, value: { n: i }, updated_at: '2026-12-10T10:00:' + String(i).padStart(2, '0') });
    table.push({ key: `p1:${t}:autre`, value: 'x', updated_at: 'u' });
}
table.push({ key: 'p1:teacher:users_list', value: [], updated_at: 'u' });
table.push({ key: 'pX1:STU001:student_STU001_progress', value: 'joker', updated_at: 'u' }); // piege du « _ »/préfixe
table.push({ key: 'cours.json', value: { parcours: [] }, updated_at: '2026-12-01T08:00:00Z' });
table.push({ key: 'cours.jsonX', value: 1, updated_at: 'z' });

const requetes = [];
function likeVersRegex(motif) {
    let s = '^';
    for (const c of motif) {
        if (c === '*' || c === '%') s += '.*';
        else if (c === '_') s += '.';
        else s += c.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
    }
    return new RegExp(s + '$');
}
async function fauxFetch(url, options) {
    const u = new URL(url);
    requetes.push(u.pathname + u.search);
    assert.strictEqual(options.method, 'GET');
    const p = u.searchParams;
    let lignes = table.slice();
    const like = p.get('key');
    assert.ok(like.startsWith('like.'));
    const re = likeVersRegex(like.slice(5));
    lignes = lignes.filter(l => re.test(l.key));
    assert.strictEqual(p.get('order'), 'key.asc');
    lignes.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    const offset = +p.get('offset'), limit = +p.get('limit');
    const cols = p.get('select').split(',');
    lignes = lignes.slice(offset, offset + limit).map(l => Object.fromEntries(cols.map(c => [c, l[c]])));
    return { ok: true, status: 200, text: async () => JSON.stringify(lignes) };
}

const s = { window: {}, console, fetch: fauxFetch, AbortController, setTimeout, clearTimeout, URL };
vm.createContext(s);
vm.runInContext(fs.readFileSync(racine + '/storage/provider.supabase.js', 'utf8'), s);
const P = new s.window.SupabaseProvider({ url: 'https://x.supabase.co', anonKey: 'k' });

(async () => {
    // 1. progressions d'un parcours, avec valeurs : 23 lignes, pages de 10
    let r = await P.lister('p1:', { suffixe: '_progress' });
    assert.strictEqual(r.length, 23);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(r[0])), { key: 'p1:STU001:student_STU001_progress', value: { n: 1 } });
    assert.ok(r.every(l => l.key.startsWith('p1:') && l.key.endsWith('_progress')));
    assert.strictEqual(requetes.length, 3, 'pages de 10 : 10 + 10 + 3');
    assert.ok(requetes[0].includes('select=key,value,updated_at'));

    // 2. sans suffixe, toutes les clés du parcours
    requetes.length = 0;
    r = await P.lister('p1:');
    assert.strictEqual(r.length, 47);

    // 3. dates seules de cours.json (staticJson._lireParLaDate)
    requetes.length = 0;
    r = await P.lister('cours.json', { valeurs: false });
    assert.ok(requetes[0].includes('select=key,updated_at') && requetes[0].includes('limit=100'));
    const ligne = r.find(l => l.key === 'cours.json');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ligne)), { key: 'cours.json', jeton: '2026-12-01T08:00:00Z' });
    assert.ok(!('value' in ligne));

    // 4. clé absente : liste vide
    r = await P.lister('rien:');
    assert.deepStrictEqual(Array.from(r), []);

    // 5. panne : exception, pas une liste vide
    s.fetch = async () => { throw new TypeError('Failed to fetch'); };
    await assert.rejects(() => P.lister('p1:'), /injoignable/);

    console.log('OK : 5 cas');
})().catch(e => { console.error('ECHEC', e); process.exit(1); });
