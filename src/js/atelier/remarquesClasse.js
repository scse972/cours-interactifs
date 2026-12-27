// ============================================================================
// remarquesClasse.js — une remarque en classe, depuis « Mes apprenants » (27/12/2026)
// ============================================================================
// Le téléphone ne touche jamais au fichier : il dépose la remarque dans la salle de CE fichier sur le serveur XEdu, et XEdu
// l'ajoute au journal (dans XSpro : src/assist/xedu/remarquesXedu.js, xedu/api/lib/routes_remarques.php,
// docs/etude-remarque-en-classe.md). Ici : le chiffrement, la file gardée dans le téléphone, l'état de chaque remarque.
// L'écran est dans mesApprenants.js.
//
// - CHIFFRÉE ICI, avec une clé lue dans le .xspro : le serveur ne sait ni de qui ni de quoi il s'agit. La clé gardée dans le
//   téléphone n'est pas extractible.
// - SANS RÉSEAU, elle attend ici et part seule. Le même identifiant renvoyé ne fait pas de doublon.
// - TANT QUE XEDU NE L'A PAS PRISE, elle se corrige et se retire ; ensuite, c'est dans XEdu.
//
// Une remarque : { id, idEleve, idJournal, idActivite, champ, texte, le, etat, refus?, repriseLe?, envoye?, aRetirer? }
//   etat : aEnvoyer → attente → prise → reprise ; refus : XEdu n'a pas pu l'écrire.
// ============================================================================
window.RemarquesClasse = function (outils) {
    'use strict';
    const { lire, poser, change } = outils;
    const CLE = 'remarques',
        FINIES = ['reprise', 'refus'];
    let tout = {}, // { <idDocument> : { liste, recents: { <idClasse> : [idActivite] }, champ } }
        lu = null,
        enVol = null;

    const ici = () => (tout[lu.idDocument] = tout[lu.idDocument] || { liste: [], recents: {}, champ: 'suiviEvaluations' });
    const garder = () => poser(CLE, tout).catch(() => {});

    // ── La salle de ce fichier : sur le serveur qui sert cette page (la politique de sécurité n'en permet pas d'autre), et
    // qui reçoit les remarques. En mode Personnel il n'y a pas de salle, donc pas de remarque.
    const salle = () =>
        (lu &&
            lu.idDocument &&
            window.SessionAgent.salles().find(
                (x) => x.salle.idSalle === lu.idDocument && x.salle.remarques && new URL(x.api).origin === location.origin,
            )) ||
        null;
    const disponible = () => !!(salle() && lu.cleRemarques);
    // La salle est là, mais le fichier n'a pas encore été enregistré par un XEdu qui connaît les remarques.
    const aEnregistrer = () => !!(salle() && !lu.cleRemarques);

    // ── Le chiffrement, le même que celui de XEdu : AES-256-GCM, base64(iv 12 | chiffré et sceau), lié à l'identifiant.
    const octets = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    async function importer(b64) {
        try {
            return b64 ? await crypto.subtle.importKey('raw', octets(b64), 'AES-GCM', false, ['encrypt']) : null;
        } catch {
            return null;
        }
    }
    async function chiffrer(cle, r) {
        const t = new TextEncoder(),
            iv = crypto.getRandomValues(new Uint8Array(12)),
            { idJournal, idEleve, idActivite, champ, texte, le } = r;
        const c = new Uint8Array(
            await crypto.subtle.encrypt(
                { name: 'AES-GCM', iv, additionalData: t.encode(r.id) },
                cle,
                t.encode(JSON.stringify({ idJournal, idEleve, idActivite, champ, texte, le })),
            ),
        );
        return btoa(String.fromCharCode(...iv, ...c));
    }
    const nouvelId = () =>
        crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map((o) => o.toString(16).padStart(2, '0')).join('');

    // ── La file
    const liste = (idEleve) => (lu ? ici().liste.filter((r) => !r.aRetirer && (idEleve === undefined || r.idEleve === String(idEleve))) : []);
    const nonEnvoyees = () => Object.values(tout).reduce((n, d) => n + d.liste.filter((r) => r.etat === 'aEnvoyer' && !r.aRetirer).length, 0);
    function ecrire(r) {
        const l = ici().liste,
            i = l.findIndex((x) => x.id === r.id);
        const x = { ...(i < 0 ? { id: nouvelId(), le: Date.now() } : l[i]), ...r, etat: 'aEnvoyer', refus: null };
        if (i < 0) l.push(x);
        else l[i] = x;
        garder();
        pousser();
        return x;
    }
    function retirer(id) {
        const r = ici().liste.find((x) => x.id === id);
        if (!r) return;
        r.aRetirer = true;
        garder();
        pousser();
    }

    // ── La dernière activité choisie vaut pour toute la classe (décision de l'utilisateur : tous travaillent sur la même),
    // et reste choisie appli fermée.
    const recents = (cl) => ici().recents[cl] || [];
    function retenir(cl, idActivite, champ) {
        const d = ici();
        d.recents[cl] = [String(idActivite), ...recents(cl).filter((a) => a !== String(idActivite))].slice(0, 6);
        d.champ = champ;
        garder();
    }

    // ── Ce que la lecture du fichier contient déjà n'est plus à montrer. Retirée au bureau après coup, une remarque reprise
    // disparaît aussi, dès qu'une lecture plus récente arrive (ou au bout d'une semaine).
    function nettoyer() {
        const d = ici(),
            j = new Map(lu.journal.map((l) => [String(l.idJournal), l]));
        d.liste = d.liste.filter((r) => {
            if (r.etat !== 'prise' && r.etat !== 'reprise') return true;
            if (String((j.get(r.idJournal) || {})[r.champ] || '').includes(r.texte)) return false;
            const reprise = r.etat === 'reprise' && Date.parse(r.repriseLe || '');
            return !(reprise && ((lu.enregistre && lu.enregistre > reprise - 300000) || Date.now() - reprise > 7 * 86400000));
        });
    }

    // ── L'envoi : ce qui est à envoyer, à retirer, puis l'état des autres. Un seul passage à la fois.
    function pousser() {
        if (enVol) return enVol.then(() => (reste() ? pousser() : undefined));
        enVol = passage()
            .catch(() => {})
            .finally(() => (enVol = null));
        return enVol;
    }
    const reste = () => disponible() && ici().liste.some((r) => !r.erreur && (r.aRetirer || r.etat === 'aEnvoyer'));
    async function passage() {
        const s = disponible() && salle();
        if (!s) return;
        const d = ici(),
            cle = lu.cleRemarques,
            avant = JSON.stringify(d.liste);
        const agent = window.SessionAgent._lire()[s.api];
        const appel = (m, route, corps) =>
            window.SessionAgent.appel(s.api, m, route + '?salle=' + encodeURIComponent(s.salle.idSalle), { corps, agent });
        const oublier = (r) => (d.liste = d.liste.filter((x) => x.id !== r.id));
        try {
            for (const r of [...d.liste]) {
                if (!r.aRetirer && r.etat !== 'aEnvoyer') continue;
                const { texte, champ, idJournal } = r;
                try {
                    if (r.aRetirer) {
                        await appel('POST', 'remarques/retirer', { idRemarque: r.id });
                        oublier(r);
                        continue;
                    }
                    await appel('POST', 'remarques', { idRemarque: r.id, contenu: await chiffrer(cle, r) });
                    // Corrigée ou retirée pendant l'envoi (l'objet a pu être remplacé) : elle repartira.
                    const x = d.liste.find((k) => k.id === r.id);
                    if (!x) continue;
                    x.envoye = { texte, champ, idJournal };
                    delete x.erreur;
                    if (x.texte === texte && x.champ === champ && x.idJournal === idJournal) x.etat = 'attente';
                } catch (e) {
                    if (e.injoignable) throw e;
                    const x = d.liste.find((k) => k.id === r.id) || r;
                    // XEdu l'a prise entre-temps : c'est la version envoyée qui y est.
                    if (e.code === 'REMARQUE_PRISE') Object.assign(x, x.envoye, { etat: 'prise', aRetirer: false, tropTard: true });
                    else x.erreur = e.message;
                }
            }
            if (d.liste.some((r) => !FINIES.includes(r.etat) && r.etat !== 'aEnvoyer')) {
                const e = new Map((await appel('GET', 'remarques')).remarques.map((r) => [r.idRemarque, r]));
                for (const r of d.liste) {
                    const x = e.get(r.id);
                    if (x && r.etat !== 'aEnvoyer') Object.assign(r, { etat: x.etat, refus: x.refus, repriseLe: x.repriseLe });
                }
                nettoyer();
            }
        } finally {
            if (JSON.stringify(d.liste) !== avant) {
                garder();
                change();
            }
        }
    }
    const enCours = () => disponible() && ici().liste.some((r) => r.aRetirer || !FINIES.includes(r.etat));
    const relance = () => {
        if (document.hidden || !lu || !enCours()) return;
        ici().liste.forEach((r) => delete r.erreur);
        pousser();
    };
    window.addEventListener('online', relance);
    document.addEventListener('visibilitychange', relance);
    setInterval(relance, 30000);

    /** Le fichier lu (ou la dernière lecture gardée) ; null : oublié. */
    async function ouvrir(l) {
        lu = l;
        if (!lu) return void (tout = {});
        if (!Object.keys(tout).length) tout = (await lire(CLE)) || {};
        nettoyer();
        garder();
        // Une salle mise à jour depuis la dernière visite de l'accueil : on redemande, sans attendre la réponse.
        const s = window.SessionAgent.salles().find((x) => x.salle.idSalle === lu.idDocument && new URL(x.api).origin === location.origin);
        if (s && !s.salle.remarques)
            window.SessionAgent.rafraichir(s.api)
                .then(() => salle() && change(true))
                .catch(() => {});
        pousser();
    }

    return { importer, ouvrir, disponible, aEnregistrer, liste, nonEnvoyees, ecrire, retirer, recents, retenir, champ: () => ici().champ, pousser };
};
