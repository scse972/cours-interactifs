// Le nom d'un apprenant inscrit sans son nom : recherche du formateur, page de l'élève (core/utils.js). node scripts/test-nomSansPublication.js
const fs = require('fs'), path = require('path');
const window = {};
new Function('window', fs.readFileSync(path.join(__dirname, '../src/js/core/utils.js'), 'utf8'))(window);
const t = window.apprenantCorrespond, n = 'D. L. · dul42';
const cas = [
    [t(n, 'dul42', 'dl'), 'dl trouve D. L.'], [t(n, 'dul42', 'D. L.'), 'D. L. tel quel'], [t(n, 'dul42', 'DUL4'), 'le jeton'],
    [!t(n, 'dul42', 'dm'), 'autres initiales'], [t('Élodie', 'x', 'elo'), 'accents'], [!t('DURAND Léa', 'x', 'dl'), 'un nom publié se cherche comme avant'],
    [t('É. · z9', 'z9', 'e'), 'une seule initiale'], [t('', null, ''), 'recherche vide'],
    [window.nomSansJeton(n, 'dul42') === 'D. L.', 'page de l\'élève : sans le jeton'], [window.nomSansJeton('DURAND Léa', 'dul42') === 'DURAND Léa', 'un nom publié reste entier'],
];
cas.forEach(([ok, m]) => console.log((ok ? 'PASS' : 'FAIL') + ' ' + m));
process.exit(cas.every(([ok]) => ok) ? 0 : 1);
