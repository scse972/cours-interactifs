// test-imagesQuestions.js — les images des questions résolues par leur empreinte (core/imagesQuestions.js, lot 2
// des images des questions, 04/12/2026), sans navigateur : une fausse base des cours, un faux IndexedDB en Map et
// de fausses balises <img>.
//
// Ce qui est vérifié : une image est lue une seule fois même si plusieurs balises la demandent ; elle est gardée
// dans le navigateur et jamais relue ensuite ; une image introuvable laisse un cadre vide et sera redemandée ;
// rien d'autre qu'une image png/jpeg/webp/gif en base64 ne devient une source.
//
//   node scripts/test-imagesQuestions.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let echecs = 0;
const ok = (c, m) => { if (!c) echecs++; console.log(c ? 'PASS' : 'FAIL', m); };

const E1 = 'a'.repeat(32), E2 = 'b'.repeat(32), E3 = 'c'.repeat(32);
const PNG = 'iVBORw0KGgo=';

// Un faux IndexedDB : une base, une table, en Map ; les rappels arrivent après coup, comme dans un navigateur.
function fauxIndexedDB(tables = new Map()) {
    return {
        tables,
        open() {
            const req = {};
            setImmediate(() => {
                const db = {
                    createObjectStore(nom) { if (!tables.has(nom)) tables.set(nom, new Map()); },
                    transaction(nom) {
                        const table = tables.get(nom);
                        const tx = {};
                        tx.objectStore = () => ({
                            get(k) { const r = { result: table.get(k) }; setImmediate(() => tx.oncomplete && tx.oncomplete()); return r; },
                            put(v, k) { table.set(k, v); const r = { result: k }; setImmediate(() => tx.oncomplete && tx.oncomplete()); return r; },
                        });
                        return tx;
                    },
                };
                req.result = db;
                if (!tables.size && req.onupgradeneeded) req.onupgradeneeded();
                req.onsuccess && req.onsuccess();
            });
            return req;
        },
    };
}

function fausseBalise(e, alt = '') {
    const classes = new Set();
    return {
        nodeType: 1, src: '', complete: true, alt,
        getAttribute: (n) => (n === 'data-image' ? e : n === 'alt' ? alt : null),
        matches: (s) => s === 'img[data-image]',
        classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
    };
}

function charger({ base, indexedDB }) {
    const lectures = [];
    const balises = [];
    const document = {
        readyState: 'complete', documentElement: {}, head: { appendChild() {} },
        getElementById: () => null, createElement: () => ({}),
        querySelectorAll: () => balises,
        addEventListener() {},
    };
    const window = {
        _parcoursProvider: { get: async (cle) => { lectures.push(cle); await new Promise(r => setImmediate(r)); if (base.erreur) throw new Error(base.erreur); return base.valeurs.has(cle) ? base.valeurs.get(cle) : null; } },
    };
    const bac = { window, document, indexedDB, console: { ...console, warn() {} }, setImmediate, Promise, Map, WeakMap, Set, JSON };
    vm.createContext(bac);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/core/imagesQuestions.js'), 'utf8'), bac, { filename: 'imagesQuestions.js' });
    return { IQ: window.ImagesQuestions, lectures, balises, document };
}

(async () => {
    const valeurs = new Map([
        ['image:' + E1, { type: 'image/png', donnees: PNG, octets: 8 }],
        ['image:' + E2, JSON.stringify({ type: 'image/jpeg', donnees: PNG })],
        ['image:' + E3, { type: 'text/html', donnees: '<script>' }],
    ]);
    const base = { valeurs, erreur: null };
    const idb = fauxIndexedDB();

    // dataUri : seules les images acceptées deviennent une source.
    let { IQ, lectures, balises } = charger({ base, indexedDB: idb });
    ok(IQ.dataUri({ type: 'image/png', donnees: PNG }) === 'data:image/png;base64,' + PNG, 'dataUri : une image png');
    ok(IQ.dataUri(JSON.stringify({ type: 'image/webp', donnees: PNG })) === 'data:image/webp;base64,' + PNG, 'dataUri : une valeur en JSON');
    ok(IQ.dataUri({ type: 'image/svg+xml', donnees: PNG }) === null && IQ.dataUri({ type: 'image/png', donnees: 'a"onerror="x' }) === null && IQ.dataUri(null) === null,
        'dataUri : ni SVG, ni données douteuses, ni rien');

    // Plusieurs balises, une lecture par image.
    const b1 = fausseBalise(E1), b1bis = fausseBalise(E1), b2 = fausseBalise(E2), b3 = fausseBalise(E3), bx = fausseBalise('pas-une-empreinte');
    balises.push(b1, b1bis, b2, b3, bx);
    await IQ.resoudre();
    ok(lectures.filter(c => c === 'image:' + E1).length === 1, 'résolution : une image demandée par deux balises lue une seule fois');
    ok(b1.src === 'data:image/png;base64,' + PNG && b1bis.src === b1.src && b2.src === 'data:image/jpeg;base64,' + PNG, 'résolution : chaque balise reçoit sa source');
    ok(!b3.src && b3.classList.contains('image-absente'), 'résolution : une valeur qui n\'est pas une image laisse un cadre vide');
    ok(!bx.src && !lectures.includes('image:pas-une-empreinte'), 'résolution : une empreinte invalide n\'est jamais demandée à la base');
    await new Promise(r => setImmediate(r));
    await new Promise(r => setImmediate(r));

    // Une autre page : l'image est gardée dans le navigateur, la base n'est plus lue.
    ({ IQ, lectures, balises } = charger({ base, indexedDB: idb }));
    const autre = fausseBalise(E1);
    balises.push(autre);
    await IQ.resoudre();
    ok(autre.src === 'data:image/png;base64,' + PNG && lectures.length === 0, 'mémoire : une image déjà vue n\'est plus téléchargée (' + lectures.join() + ')');

    // Base injoignable : cadre vide, puis l'image revient quand la base répond.
    ({ IQ, lectures, balises } = charger({ base, indexedDB: undefined }));
    base.erreur = 'réseau';
    const perdue = fausseBalise(E2);
    balises.push(perdue);
    await IQ.resoudre();
    ok(!perdue.src && perdue.classList.contains('image-absente'), 'base injoignable : un cadre vide, jamais une erreur');
    base.erreur = null;
    await IQ.resoudre();
    ok(perdue.src === 'data:image/jpeg;base64,' + PNG && !perdue.classList.contains('image-absente'), 'base revenue : l\'image est redemandée et montrée');

    // Sans IndexedDB (navigation privée) : lecture directe, une fois par page.
    ok(lectures.filter(c => c === 'image:' + E2).length === 2, 'sans IndexedDB : lue dans la base, une fois par tentative');

    console.log(echecs ? `\n${echecs} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT');
    process.exit(echecs ? 1 : 0);
})();
