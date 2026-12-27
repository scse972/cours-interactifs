// ============================================================================
// provider.xedu.js — Client HTTP du serveur XEdu (mode Web, sans Appwrite ni Supabase)
// ============================================================================
// Le serveur XEdu (dépôt XSpro, xedu/api/) porte le mode Web multiformateurs sur un hébergement à soi. Le site
// est servi par le même serveur : même origine, donc ni CORS ni clé de projet. Voir, dans XSpro,
// docs/etude-xedu-web-independant.md (§ 10 bis) et xedu/README.md.
//
// Interface attendue par storage.js (comme provider.appwrite.js) :
//   async get(key), set(key, value), remove(key), keys(), lister(prefixe, { suffixe, valeurs })
//
// Qui appelle :
//   - un FORMATEUR connecté par GitHub : le cookie de session du serveur (HttpOnly, posé par le serveur au retour
//     de GitHub) part tout seul ; l'en-tête X-Xedu, toujours envoyé, le rend recevable. Rien à garder ici :
//     setSession() n'a rien à faire ;
//   - un APPRENANT : son jeton seul, comme aujourd'hui. L'en-tête « Eleve <slug>:<jeton> » est tiré de la session
//     de la page (Parcours.slug, sessionStorage parcours:<slug>:token), sauf si un formateur est connecté dans
//     l'onglet. Le serveur ne laisse à l'apprenant que ses propres clés.
//
// Configuration (storage/config.json, écrit par le paquet du serveur) :
//   { "storage": "xedu", "xedu": { "url": "api/" } }   — url relative au site (BASE), ou absolue.
// ============================================================================

function XeduProvider(config) {
    config = config || {};
    this._url      = config.url || 'api/';
    this._magasin  = config.magasin === 'parcours' ? 'parcours' : 'app';
    this._timeout  = config.timeout || 15000;
    this._eleve    = null;   // { slug, token } posé explicitement (page de connexion)
}

XeduProvider.prototype.setSession = function () { /* le cookie du serveur suffit */ };

/** Pose l'apprenant de cette page (la page de connexion, avant d'avoir une session). */
XeduProvider.prototype.setEleve = function (slug, token) {
    this._eleve = (slug && token) ? { slug: String(slug), token: String(token) } : null;
};

// L'AGENT d'une salle XEdu (08/12/2026, docs/etude-xedu-web-independant.md § 10 ter dans XSpro) : le téléphone d'un
// évaluateur, relié à un fichier XEdu par le QR de sa salle. Posé par src/js/atelier/sessionAgent.js d'après l'adresse
// de la page (?salle=…&serveur=…) : { api, idAgent, jeton, salle }. Chaque appel porte alors l'en-tête
// « Agent <id>:<jeton> » et nomme la salle ; le serveur ne lui ouvre que la partition du formateur de cette salle, ses
// parcours et ses gestes. Ni cookie ni apprenant de l'onglet.
XeduProvider.prototype._agent = function () {
    return (typeof window !== 'undefined' && window.XEDU_AGENT && window.XEDU_AGENT.salle) ? window.XEDU_AGENT : null;
};

/** Les en-têtes d'un appel (aussi pour les envois d'octets de copiesPapier.js). */
XeduProvider.prototype._entetes = function (qui) {
    const headers = { 'X-Xedu': '1', 'Accept': 'application/json' };
    const agent = this._agent();
    if (agent) headers['X-Relais-Auth'] = 'Agent ' + agent.idAgent + ':' + agent.jeton;
    else if (qui) headers['X-Relais-Auth'] = 'Eleve ' + encodeURIComponent(qui.slug) + ':' + encodeURIComponent(qui.token);
    return headers;
};

/** L'adresse d'une route, avec la salle de l'agent s'il y en a un. */
XeduProvider.prototype._adresse = function (route, query) {
    const q = Object.assign({}, query || {});
    const agent = this._agent();
    if (agent) q.salle = agent.salle;
    const chaine = new URLSearchParams(q).toString();
    return this._base() + route + (chaine ? '?' + chaine : '');
};

XeduProvider.prototype._base = function () {
    const agent = this._agent();
    if (agent && agent.api) return String(agent.api).replace(/\/?$/, '/');
    if (/^https?:\/\//.test(this._url)) return this._url.replace(/\/?$/, '/');
    const base = (window.BASE || '').replace(/\/$/, '');
    return base + '/' + this._url.replace(/^\//, '').replace(/\/?$/, '/');
};

XeduProvider.prototype._identiteEleve = function () {
    try { if (sessionStorage.getItem('teacher_authenticated') === 'true') return null; } catch (_) { /* stockage refusé */ }
    if (this._eleve) return this._eleve;
    let slug = (window.Parcours && window.Parcours.slug) || window.currentParcoursSlug || null;
    try { if (!slug) slug = sessionStorage.getItem('parcours:current:slug'); } catch (_) { /* idem */ }
    if (!slug) return null;
    let token = (window.Parcours && window.Parcours.slug === slug && window.Parcours.token) || null;
    try { if (!token) token = sessionStorage.getItem('parcours:' + slug + ':token'); } catch (_) { /* idem */ }
    return token ? { slug, token } : null;
};

/**
 * Appel au serveur. Rend le corps JSON ; lève une Error (avec .code et .status) sur un refus ou une panne.
 * `eleve` : une identité d'apprenant imposée pour cet appel (eleveMoi).
 */
XeduProvider.prototype._fetch = async function (methode, route, { query = null, corps, eleve = null, formateur = false } = {}) {
    const url = this._adresse(route, query);
    // Les gestes du formateur (connexion, sortie, formateurs) ne portent jamais l'apprenant de l'onglet.
    const qui = eleve || (formateur ? null : this._identiteEleve());
    const headers = this._entetes(qui);
    const options = { method: methode, headers, credentials: this._agent() ? 'omit' : 'same-origin', cache: 'no-store' };
    if (corps !== undefined) { headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(corps); }

    const controleur = new AbortController();
    const minuterie = setTimeout(() => controleur.abort(), this._timeout);
    options.signal = controleur.signal;
    let reponse;
    try {
        reponse = await fetch(url, options);
    } catch (e) {
        throw new Error(e && e.name === 'AbortError' ? 'Serveur XEdu : délai dépassé' : 'Serveur XEdu injoignable');
    } finally {
        clearTimeout(minuterie);
    }
    let donnees = null;
    try { donnees = await reponse.json(); } catch (_) { donnees = null; }
    if (!reponse.ok || !donnees || donnees.ok !== true) {
        const err = new Error('Serveur XEdu : ' + ((donnees && donnees.message) || ('HTTP ' + reponse.status)));
        err.code = donnees && donnees.code;
        err.status = reponse.status;
        throw err;
    }
    return donnees;
};

// Un refus de lecture (clé d'un autre, session absente) vaut « rien » — comme une ligne que la sécurité par ligne
// de Supabase ne rendait pas. Une panne, elle, reste une erreur : storage.js retombe alors sur son cache.
const XEDU_REFUS_LECTURE = [401, 403];

XeduProvider.prototype.get = async function (key) {
    // La sonde de connexion de storage.js : le serveur répond-il ? (sans lire une clé qu'on n'aurait pas le droit de lire)
    if (key === '__ping__') { await this._fetch('GET', 'etat'); return null; }
    try {
        const r = await this._fetch('GET', 'kv/get', { query: { magasin: this._magasin, cle: key } });
        return r.valeur === undefined ? null : r.valeur;
    } catch (e) {
        if (XEDU_REFUS_LECTURE.includes(e.status)) {
            console.warn('[xedu] lecture refusée (' + (e.code || e.status) + ') : ' + key);
            return null;
        }
        throw e;
    }
};

XeduProvider.prototype.set = async function (key, value) {
    await this._fetch('POST', 'kv/set', { corps: { magasin: this._magasin, cle: key, valeur: value === undefined ? null : value } });
};

XeduProvider.prototype.remove = async function (key) {
    await this._fetch('POST', 'kv/remove', { corps: { magasin: this._magasin, cle: key } });
};

XeduProvider.prototype.keys = async function () {
    const r = await this._fetch('GET', 'kv/keys', { query: { magasin: this._magasin } });
    return Array.isArray(r.cles) ? r.cles : [];
};

/**
 * Les lignes dont la clé commence par `prefixe` (et finit par `suffixe`) : [{ key, value }], ou, avec
 * `{ valeurs: false }`, [{ key, jeton }] (le jeton change à chaque écriture). Par pages ; lève une exception en cas
 * de refus ou de panne, jamais une liste vide.
 */
XeduProvider.prototype.lister = async function (prefixe, { suffixe = null, valeurs = true } = {}) {
    const resultat = [];
    let apres = null;
    for (let page = 0; page < 1000; page++) {
        const query = { magasin: this._magasin, prefixe: prefixe || '', valeurs: valeurs ? '1' : '0' };
        if (suffixe) query.suffixe = suffixe;
        if (apres) query.apres = apres;
        const r = await this._fetch('GET', 'kv/lister', { query });
        for (const l of (r.lignes || [])) {
            resultat.push(valeurs ? { key: l.key, value: l.value === undefined ? null : l.value } : { key: l.key, jeton: l.jeton || null });
        }
        if (!r.suite) break;
        apres = r.suite;
    }
    return resultat;
};

/**
 * L'état des copies d'un parcours, sans les réponses (etatCopies.js) : { empreinte, copies } ou { empreinte, inchange: true }
 * si rien n'a changé depuis `connu`. null : ce serveur ne connaît pas encore cette lecture.
 */
XeduProvider.prototype.etatsCopies = async function (slug, connu = null) {
    try {
        return await this._fetch('GET', 'copies/etats', { query: Object.assign({ parcours: slug }, connu ? { connu } : {}) });
    } catch (e) {
        if (e.code === 'ROUTE_INCONNUE') return null;
        throw e;
    }
};

/** L'apprenant (slug, jeton) est-il inscrit ? { found, name, class } — l'ancien whoami de student-progress. */
XeduProvider.prototype.eleveMoi = async function (slug, token) {
    const r = await this._fetch('GET', 'eleve/moi', { eleve: { slug, token } });
    return { found: !!r.found, name: r.name || null, class: r.class || null };
};

/**
 * Les parcours en ligne d'un formateur (son nom GitHub), pour la page de connexion ouverte par son lien :
 * [{slug, label}] ; un formateur inconnu lève une Error de code FORMATEUR_INCONNU.
 */
XeduProvider.prototype.parcoursDuFormateur = async function (nom) {
    const r = await this._fetch('GET', 'eleve/parcours', { query: { formateur: nom }, formateur: true });
    return Array.isArray(r.parcours) ? r.parcours : [];
};

/**
 * La veille de l'espace d'un formateur (11/12/2026) : { adresse, depuis, message? } ou null. Par le parcours ou le nom
 * du formateur, sans identité — la page de connexion la lit avant que l'apprenant en ait une (route veille du serveur).
 */
XeduProvider.prototype.veille = async function ({ parcours = null, formateur = null } = {}) {
    const query = parcours ? { parcours } : (formateur ? { formateur } : null);
    if (!query) return null;
    const r = await this._fetch('GET', 'veille', { query, formateur: true });
    return r && r.veille ? r.veille : null;
};

/** Le formateur connecté : { connecte, idGithub, login, statut, admin }. */
XeduProvider.prototype.authMoi = async function () {
    return this._fetch('GET', 'auth/moi', { formateur: true });
};

/** Vers GitHub ; `retour` : la page du site où revenir (chemin absolu sous le site). */
XeduProvider.prototype.connexionGithub = function (retour) {
    window.location.href = this._base() + 'auth/github/debut?retour=' + encodeURIComponent(retour || '');
};

XeduProvider.prototype.sortir = async function () {
    try { await this._fetch('POST', 'auth/sortir', { formateur: true }); } catch (_) { /* déjà sorti */ }
};

/** Les formateurs du serveur (administrateurs) : [{ idGithub, login, statut, admin, creeLe }]. */
XeduProvider.prototype.formateurs = async function () {
    return (await this._fetch('GET', 'formateurs', { formateur: true })).formateurs || [];
};

XeduProvider.prototype.statutFormateur = async function (idGithub, statut) {
    await this._fetch('POST', 'formateurs/' + encodeURIComponent(idGithub) + '/statut', { corps: { statut }, formateur: true });
};

// Export global
window.XeduProvider = XeduProvider;
