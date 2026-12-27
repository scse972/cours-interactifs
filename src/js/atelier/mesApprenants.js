// ============================================================================
// mesApprenants.js — « Mes apprenants » dans l'appli XEdu du téléphone (src/html/mesApprenants.html, 27/12/2026)
// ============================================================================
// Le suivi des apprenants du fichier .xspro du formateur, en consultation : classes, ce qui reste à faire, bilan d'une
// période, message « reste à faire » prêt à envoyer. Voir, dans XSpro, docs/etude-xedu-de-poche-inscription.md.
//
// - LE FICHIER est choisi au téléphone (Google Drive ou la mémoire du téléphone), lu ici, JAMAIS modifié.
// - RIEN DU FICHIER NE PART SUR LE RÉSEAU : ni au serveur XEdu, ni ailleurs. La page le garantit par sa politique de
//   sécurité (Content-Security-Policy : seul le site lui-même est joignable) et ce fichier ne fait aucun fetch. Seules
//   partent les remarques que le formateur écrit ici, chiffrées, vers la salle de son fichier : remarquesClasse.js.
// - LA DERNIÈRE LECTURE reste dans ce téléphone (IndexedDB « xedu-suivi »), pour s'ouvrir sans réseau : les seules
//   colonnes lues par extraire(), jamais le fichier, ni ses jetons ni la clé de sa salle ; la clé des remarques y est non
//   extractible. « Oublier ce fichier » l'efface.
//   localStorage « xedu_suivi_v1 » en garde le nom, l'identité et la date, pour l'accueil (appliXedu.js).
// - HORS PARCOURS (lot 4 de docs/etude-correction-au-telephone.md) : « Correction » ouvre ici une activité (#act=…&cl=…), ses élèves
//   puis la remarque de chacun. Elle en lit la liste dans localStorage « xedu_hors_parcours_v1 » (publier) : intitulés,
//   classes et nombres, aucun nom d'apprenant.
// - LES RÈGLES ET LES TEXTES sont ceux de XEdu au bureau : reglesSuivi.js, produit depuis XSpro. Ne rien recopier ici.
// ============================================================================
(function () {
    'use strict';
    const $ = (s) => document.querySelector(s),
        vue = $('#vue'),
        dlg = $('#dlg');
    const { S, E, P, M, C, T, L, N } = window.XR;
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const svg = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    const D = {
        horloge: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        coche: '<path d="M4 12l5 5L20 6"/>',
        crayon: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
        envoi: '<path d="M3 11l18-8-8 18-2-8z"/>',
        croix: '<path d="M6 6l12 12M18 6L6 18"/>',
        livre: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/>',
        rond: '<circle cx="12" cy="12" r="8"/>',
        plume: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M12 8v5M9.5 10.5h5"/>',
        suite: '<path d="M9 5l7 7-7 7"/>',
        loupe: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
        cadenas: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    };
    // état d'un apprenant ou d'une classe, puis d'une ligne : [dessin, couleur] ; les textes viennent des règles de XEdu
    const IT = {
        TravailAEvaluer: ['crayon', 'moi'],
        TravailAPublier: ['envoi', 'moi'],
        TravailEnRetard: ['horloge', 'red'],
        TravailARendreCeJour: ['horloge', 'or'],
        TravailARendre: ['horloge', 'ok'],
        AJour: ['coche', 'ok'],
        SansTravail: ['rond', 'gris'],
    };
    const IL = {
        aJour: ['coche', 'ok'],
        renduHorsDelai: ['coche', 'or'],
        AEvaluer: ['crayon', 'moi'],
        aRendre: ['horloge', 'ok'],
        aRendreCeJour: ['horloge', 'or'],
        enRetard: ['horloge', 'red'],
        nonRendu: ['croix', 'red'],
        nonRenduFacultatif: ['croix', 'gris'],
        indetermine: ['rond', 'gris'],
        aPublier: ['envoi', 'moi'],
        aReporter: ['envoi', 'moi'],
        nonSuivi: ['livre', 'gris'],
        rienARendre: ['cadenas', 'gris'],
    };
    const ic = ([d, c]) => `<i class="ic ${c}">${svg(D[d])}</i>`;
    const jma = (d) => (/^\d{4}-\d\d-\d\d/.test(d || '') ? d.slice(0, 10).split('-').reverse().join('/') : '');
    const fd = (d) => d.toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    const txt = (v) =>
        String(v ?? '')
            .replace(/<br\s*\/?>/gi, '\n')
            .trim();

    const CLE_RESUME = 'xedu_suivi_v1',
        CLE_HORS = 'xedu_hors_parcours_v1';
    let base = null,
        cl = null,
        act = null, // l'activité dont on fait le tour, ouverte depuis « Correction »
        brouillons = {}, // { <fichier|activité|apprenant> : texte commencé, pas envoyé }
        el = null,
        filtre = 'tous',
        bilan = false,
        conseil = false,
        cherche = '',
        avis = '';

    // ── La dernière lecture, gardée dans ce téléphone
    const magasin = () =>
        new Promise((ok, non) => {
            const r = indexedDB.open('xedu-suivi', 1);
            r.onupgradeneeded = () => r.result.createObjectStore('k');
            r.onsuccess = () => ok(r.result);
            r.onerror = () => non(r.error);
        });
    async function garder(faire, mode = 'readonly') {
        const d = await magasin();
        try {
            return await new Promise((ok, non) => {
                const t = d.transaction('k', mode),
                    r = faire(t.objectStore('k'));
                t.oncomplete = () => ok(r && r.result);
                t.onerror = t.onabort = () => non(t.error);
            });
        } finally {
            d.close();
        }
    }
    const lireGarde = (k) => garder((s) => s.get(k)).catch(() => undefined);
    const poserGarde = (k, v) => garder((s) => s.put(v, k), 'readwrite');
    const R = window.RemarquesClasse({ lire: lireGarde, poser: poserGarde, change: (tout) => (tout ? !dlg.open && rendre() : majRemarques()) });

    // ── Lire le fichier. SQLite n'est chargé qu'à ce moment : revoir la dernière lecture n'en a pas besoin.
    let moteur = null;
    function chargerMoteur() {
        return (
            moteur ||
            (moteur = new Promise((ok, non) => {
                const s = document.createElement('script');
                s.src = '../js/vendor/sql-asm.js';
                s.onload = () => ok(window.initSqlJs());
                s.onerror = () => {
                    moteur = null;
                    s.remove();
                    non(Error('Le lecteur de fichiers n’a pas pu être chargé : il faut Internet la première fois.'));
                };
                document.head.append(s);
            }))
        );
    }
    // Seules ces colonnes sortent du fichier. Ni jeton, ni clé de salle. L'adresse sert au seul brouillon de courriel ;
    // `cleBrute`, qui chiffre les remarques, est aussitôt remplacée par une clé non extractible (lireFichier).
    function extraire(SQL, octets) {
        const d = new SQL.Database(octets);
        try {
            const q = (s) => {
                const st = d.prepare(s),
                    r = [];
                while (st.step()) r.push(st.getAsObject());
                st.free();
                return r;
            };
            const lireT = (t, cols) => {
                const la = q(`pragma table_info(${t})`).map((c) => c.name);
                if (!la.length) throw Error('table ' + t);
                const ok = cols.filter((c) => la.includes(c));
                return q(`select ${ok.join()} from ${t}${la.includes('idLigne') ? ' order by idLigne' : ''}`);
            };
            const contexte = (k) => {
                try {
                    return JSON.parse(q(`select ${k} v from contexte limit 1`)[0].v) || {};
                } catch {
                    return {};
                }
            };
            let parcours = [];
            try {
                parcours = lireT('listeParcours', ['idParcours', 'numero']);
            } catch {}
            let periodes = [];
            try {
                periodes = P.lireDepuisPreferences(contexte('JSONcontextPreferencesDocument'));
            } catch {}
            const stockage = contexte('JSONcontextStockageFichiers');
            return {
                idDocument: stockage.idDocument || '',
                cleBrute: (stockage.salleXedu || {}).cleRemarques || '',
                periodes,
                parcours,
                classes: lireT('listeClasses', ['idClasse', 'classe', 'statut', 'enseignant']),
                eleves: lireT('listeEleves', ['id', 'idClasse', 'nomPrenom', 'nom', 'prenom', 'groupe', 'aEvaluer', 'lienContact1']),
                activites: lireT('listeActivites', ['idActivite', 'intitule', 'lienParcours', 'nonSuivi']),
                journal: lireT('journalEleve', [
                    'idJournal',
                    'idEleve',
                    'idActivite',
                    'dateDiffusion',
                    'dateLimite',
                    'dateRendu',
                    'nonRendu',
                    'evaluation',
                    'appreciation',
                    'periode',
                    'masque',
                    'note',
                    'noteAuto',
                    'intitule',
                    'contenu',
                    'suiviEvaluations',
                    'enSuspens',
                    'chapitresARendre',
                ]),
            };
        } finally {
            d.close();
        }
    }
    // Une classe archivée (statut 2) n'est ni montrée, ni gardée dans le téléphone, avec ses apprenants et leur journal.
    function sansArchives(lu) {
        const id = (l, k) => new Set(l.map((x) => String(x[k]))),
            classes = lu.classes.filter((c) => Number(c.statut) !== 2),
            c = id(classes, 'idClasse'),
            eleves = lu.eleves.filter((e) => c.has(String(e.idClasse))),
            e = id(eleves, 'id');
        return { ...lu, classes, eleves, journal: lu.journal.filter((l) => e.has(String(l.idEleve))) };
    }
    // Les états sont recalculés à chaque ouverture : « en retard » dépend du jour, pas de la lecture.
    function poser(lu) {
        lu = sansArchives(lu); // une lecture gardée avant ce tri en contient encore
        const act = new Map(lu.activites.map((a) => [String(a.idActivite), a])),
            num = new Map(lu.parcours.map((p) => [String(p.idParcours), p.numero])),
            jour = E.dateDuJourJournal();
        const lignes = lu.journal.map((l) => {
            const a = act.get(String(l.idActivite)) || {};
            const x = { ...l, listeActivites_lienParcours: a.lienParcours, listeActivites_nonSuivi: a.nonSuivi };
            x.titre = txt(l.intitule) || txt(a.intitule) || 'Sans intitulé';
            if (S.estLigneParcours(x)) x.titre = S.intituleAvecNumeroParcours(x.titre, num.get(String(a.lienParcours).trim()));
            return { ...x, ...S.statutLigneJournal(x, jour), app: S.statutCoteApprenant(x, jour) };
        });
        const eleves = lu.eleves
            .map((e) => ({ ...e, nomv: txt(e.nomPrenom) || (txt(e.nom) + ' ' + txt(e.prenom)).trim() }))
            .filter((e) => e.nomv);
        // XEdu peut retenir plusieurs périodes à la fois, le téléphone une seule : la première du filtre.
        base = { lu, classes: lu.classes, eleves, lignes, periodes: lu.periodes.slice(0, 1), jour };
        etats();
    }
    const etats = () =>
        (base.etats = E.etatsDepuisLignes(
            base.classes.map((c) => String(c.idClasse)),
            base.eleves,
            base.lignes,
            { dateDuJour: base.jour, periodes: base.periodes },
        ));
    const siennes = (e) =>
        base.lignes.filter((l) => String(l.idEleve) === String(e.id) && !Number(l.masque) && P.retenue(l.periode, base.periodes));
    const etat = (e) => S.etatTravail(siennes(e), base.jour, { aEvaluer: !!Number(e.aEvaluer), periodes: base.periodes });
    const nomPer = (p = base.periodes) => (p.length ? p.map((i) => P.libelles()[i]).join(', ') : 'Toutes les périodes');
    const choixPer = () => {
        const l = [
                [],
                ...[...new Set(base.lignes.map((x) => Number(x.periode) || 0))]
                    .filter(Boolean)
                    .sort((a, b) => a - b)
                    .map((i) => [i]),
            ],
            k = base.periodes.join();
        if (!l.some((x) => x.join() === k)) l.push(base.periodes); // la période du filtre, même sans travail
        return `<label for="per">Période</label><select id="per">${l.map((x) => `<option value="${x.join()}" ${x.join() === k ? 'selected' : ''}>${esc(nomPer(x))}</option>`).join('')}</select>`;
    };
    // Ce que l'apprenant a encore à rendre : son état seul, même si une autre partie du travail attend le formateur.
    const aRendre = (l) => S.filtreRapide(l.app.statut, 'apprenants'),
        aMoi = (l) => S.filtreRapide(l.statut, 'formateur');

    // Une note peut être une formule (« (12+15)/2 ») : petit calculateur, sinon la valeur telle quelle.
    function calcul(v) {
        const s = String(v ?? '').trim();
        if (!s) return '';
        const t =
            s
                .replace(/^=/, '')
                .replace(/,/g, '.')
                .match(/\d*\.?\d+|[-+*/()]|\S/g) || [];
        let i = 0;
        const a = () => {
                const x = t[i++];
                if (x === '(') {
                    const r = e();
                    if (t[i++] !== ')') throw 0;
                    return r;
                }
                if (x === '-') return -a();
                if (!/^[\d.]+$/.test(x)) throw 0;
                return +x;
            },
            m = () => {
                let r = a();
                while (t[i] === '*' || t[i] === '/') r = t[i++] === '*' ? r * a() : r / a();
                return r;
            },
            e = () => {
                let r = m();
                while (t[i] === '+' || t[i] === '-') r = t[i++] === '+' ? r + m() : r - m();
                return r;
            };
        try {
            const r = e();
            if (i < t.length || !isFinite(r)) throw 0;
            return r.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
        } catch {
            return s;
        }
    }

    // ── Écrans
    const ligneC = (c) => {
        const t = base.etats.get(String(c.idClasse));
        return `<button class="row" data-c="${esc(c.idClasse)}">${ic(IT[t.cle] || IT.AJour)}<span><strong>${esc(txt(c.classe) || 'Classe sans nom')}</strong><small>${esc(t.detail)}</small></span></button>`;
    };
    function classes() {
        return `<h2>Mes classes</h2>${R.disponible() ? '' : '<p class="s">Lecture seule.</p>'}${choixPer()}${base.classes.map(ligneC).join('') || '<p>Aucune classe en cours dans ce fichier.</p>'}`;
    }
    const FI = {
        tous: ['Tous', () => true],
        moi: ['À faire par moi', (e) => Number(e.aEvaluer) || siennes(e).some(aMoi)],
        eux: ['À rendre', (e) => siennes(e).some(aRendre)],
        retard: ['En retard', (e) => siennes(e).some((l) => l.app.cleIcone === 'enRetard')],
    };
    const deClasse = () => base.eleves.filter((e) => String(e.idClasse) === cl),
        classe = () => base.classes.find((c) => String(c.idClasse) === cl);
    function compte(e) {
        const l = siennes(e),
            m = l.filter(aMoi).length,
            x = l.filter(aRendre).length,
            r = l.filter((k) => k.app.cleIcone === 'enRetard').length,
            q = R.liste(e.id).length;
        return (
            ([m && `${m} à faire par moi`, x && `${x} à rendre${r ? ` dont ${r} en retard` : ''}`].filter(Boolean).join(' · ') ||
                E.ICONES_TRAVAIL.fr[etat(e).cle].title) + (q ? ` · ⏳ ${q} remarque${q > 1 ? 's' : ''}` : '')
        );
    }
    // Une recherche ne tient compte ni des accents, ni de la casse, ni de l'ordre du nom et du prénom.
    const plat = (v) => txt(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(),
        trouve = (e, q) => plat(q).split(/\s+/).every((m) => plat(e.nomv).includes(m));
    const retenus = () => deClasse().filter((e) => trouve(e, cherche) && FI[filtre][1](e));
    const rangees = () =>
        retenus()
            .map((e) => {
                const r = `<button class="row" data-e="${esc(e.id)}">${ic(IT[etat(e).cle])}<span><strong>${esc(e.nomv)}</strong><small>${esc(compte(e))}</small></span></button>`;
                return R.disponible() && activites(e).length
                    ? `<div class="rr">${r}<button class="plus" data-q="${esc(e.id)}" aria-label="Remarque pour ${esc(e.nomv)}">${svg(D.plume)}</button></div>`
                    : r;
            })
            .join('') || '<p>Aucun apprenant ici.</p>';
    const liste = () =>
        `<div class="act"><button data-m="classe">Envoyer le reste à faire</button><button class="alt" data-k="1">Bilan pour le conseil</button></div>${choixPer()}<div class="ch" role="group" aria-label="Filtrer">${Object.entries(
            FI,
        )
            .map(([k, f]) => `<button data-f="${k}" aria-pressed="${k === filtre}">${f[0]} ${deClasse().filter(f[1]).length}</button>`)
            .join(
                '',
            )}</div><label for="ch">Chercher un nom</label><input id="ch" type="search" autocomplete="off" value="${esc(cherche)}">${R.aEnregistrer() ? '<p class="info">Pour écrire des remarques d’ici : enregistrez ce fichier une fois dans XEdu, puis « Mon fichier », « Actualiser ».</p>' : ''}<div id="rg">${rangees()}</div>`;
    const enSus = (l) => {
        const n = (k) => +(new RegExp(k + ':(\\d+)').exec(l.enSuspens || '') || [])[1] || 0;
        return [
            ['aCorriger', 'à corriger'],
            ['aPublier', 'à publier'],
            ['aReporter', 'à reporter'],
        ]
            .filter(([k]) => n(k))
            .map(([k, t]) => `${n(k)} chap. ${t}`)
            .join(', ');
    };
    // Les chapitres que XEdu a relevés dans le fichier ; null = pas encore relevés (fichier enregistré avant cet ajout).
    const chapitres = (l, avant) => (S.estLigneParcours(l) ? L(l.chapitresARendre, base.jour, avant || undefined) : null);
    const RET = { enRetard: ['en retard', 'red'], aRendreCeJour: ['à rendre aujourd’hui', 'or'] };
    const detail = (l) => {
        if (!S.estLigneParcours(l)) return '';
        const c = chapitres(l);
        return !c
            ? '<p class="s cp">Chapitres pas encore relevés : ouvrez cette classe dans XEdu, puis enregistrez.</p>'
            : c.length
              ? `<ul class="cp">${c.map((x) => `<li>${esc([x.numero, x.titre].filter(Boolean).join(' '))}<small>${x.limite ? 'pour le ' + jma(x.limite) : 'sans date limite'}${RET[x.etat] ? ` · <span class="${RET[x.etat][1]}">${RET[x.etat][0]}</span>` : ''}</small></li>`).join('')}</ul>`
              : '';
    };
    const travail = (l, cle, sus) => {
        const d = jma(l.dateLimite),
            r = jma(l.dateRendu);
        return `<div class="row">${ic(IL[cle])}<span><strong>${esc(l.titre)}</strong><small>${esc([S.ICONES_LIGNE.fr[cle].title, sus, d && 'pour le ' + d, r && 'rendu le ' + r].filter(Boolean).join(' · '))}</small></span></div>`;
    };
    const parLimite = (a, b) => (a.dateLimite || '9').localeCompare(b.dateLimite || '9');
    // ── D'un apprenant à l'autre : la barre qui reste en haut (‹ nom ›), le glissement du doigt, et les pastilles.
    // Pour le conseil, toute la classe ; dans une fiche, ceux que montrait la liste (filtre, recherche).
    function suite() {
        const l = act ? deActivite() : conseil ? deClasse() : retenus();
        return l.some((e) => String(e.id) === el) ? l : deClasse();
    }
    const voisin = (pas) => {
        const l = suite();
        return l[l.findIndex((e) => String(e.id) === el) + pas];
    };
    function barre(e) {
        const l = suite(),
            i = l.indexOf(e),
            choisis = !conseil && !act && l.length < deClasse().length;
        const pas = (n, signe, mot) =>
            `<button class="pas" data-v="${n}" aria-label="${mot}${voisin(n) ? ' : ' + esc(voisin(n).nomv) : ''}" ${voisin(n) ? '' : 'disabled'}>${signe}</button>`;
        return `<div class="nav">${pas(-1, '‹', 'Précédent')}<button class="qui" data-p="1" aria-haspopup="dialog"><h2>${esc(e.nomv)} ▾</h2><small>${i + 1} sur ${l.length}${choisis ? (filtre === 'tous' ? ' trouvés' : ' · ' + esc(FI[filtre][0])) : ''}</small></button>${pas(1, '›', 'Suivant')}</div>`;
    }
    const initiales = (n) => {
        const m = n.split(/\s+/).filter(Boolean);
        return ((m[0] || '')[0] + (m.length > 1 ? m[m.length - 1][0] : '')).toUpperCase();
    };
    function pastilles() {
        const de = (q) =>
            (act ? deActivite() : deClasse())
                .filter((e) => trouve(e, q))
                .map(
                    (e) =>
                        `<button type="button" class="pa" data-p="${esc(e.id)}" ${String(e.id) === el ? 'aria-current="true" autofocus' : ''}><i aria-hidden="true">${esc(initiales(e.nomv))}</i>${esc(e.nomv)}</button>`,
                )
                .join('') || '<p>Aucun apprenant à ce nom.</p>';
        dlg.innerHTML = `<h2>${esc(txt(classe().classe))}</h2><form id="pf"><label for="pq">Chercher un nom</label><input id="pq" type="search" autocomplete="off" enterkeyhint="go"></form><div class="pas-l" id="pl">${de('')}</div><div class="act"><button type="button" class="alt" id="px">Fermer</button></div>`;
        const vers = (id) => {
            dlg.close();
            changer(id);
        };
        $('#pq').oninput = (e) => ($('#pl').innerHTML = de(e.target.value));
        // « Entrée » ouvre le premier trouvé.
        $('#pf').onsubmit = (e) => {
            e.preventDefault();
            const b = $('#pl').querySelector('[data-p]');
            if (b) vers(b.dataset.p);
        };
        $('#pl').onclick = (e) => {
            const b = e.target.closest('[data-p]');
            if (b) vers(b.dataset.p);
        };
        $('#px').onclick = () => dlg.close();
        dlg.showModal(); // le doigt arrive sur la pastille en cours (autofocus), pas dans la recherche : le clavier cacherait tout
    }
    // Le bilan déplié d'une fiche le reste chez le suivant ; et si l'on était descendu jusqu'à lui, on y arrive.
    function changer(id) {
        const ouvert = bilan,
            b = $('#bil'),
            auBilan = ouvert && b && b.getBoundingClientRect().top < innerHeight / 2;
        aller({ cl, el: id, conseil, act }, true);
        if (!ouvert) return;
        bilan = true;
        rendre();
        if (auBilan) $('#bil').scrollIntoView();
    }
    function passer(pas) {
        const e = voisin(pas);
        if (!e) return;
        changer(String(e.id));
        const c = $('#corps');
        if (c.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches)
            c.animate([{ transform: `translateX(${pas * 48}px)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' });
    }

    function fiche() {
        const e = base.eleves.find((x) => String(x.id) === el),
            l = siennes(e).sort(parLimite),
            m = l.filter(aMoi),
            x = l.filter(aRendre);
        return `${barre(e)}<div id="corps"><p class="s">${txt(e.groupe) ? `Groupe ${esc(txt(e.groupe))} · ` : ''}${esc(nomPer())}</p><div id="rq">${remarques(e)}</div>
  <h3>À rendre par l’apprenant</h3>${x.map((k) => travail(k, k.app.cleIcone) + detail(k)).join('') || '<p class="s">Rien.</p>'}${x.length ? '<div class="act"><button data-m="eleve">Envoyer le reste à faire</button></div>' : ''}
  <h3>À faire par moi</h3>${Number(e.aEvaluer) ? `<div class="row">${ic(IT.TravailAEvaluer)}<span><strong>Marqué « à évaluer » dans la liste</strong></span></div>` : ''}${m.map((k) => travail(k, k.cleIcone, enSus(k))).join('') || (Number(e.aEvaluer) ? '' : '<p class="s">Rien.</p>')}
  <h3 id="bil">Bilan des évaluations</h3>${!bilan ? `<div class="act"><button class="alt" data-b="1">Afficher le bilan</button></div>` : `<div class="act"><button class="alt" data-b="0">Masquer le bilan</button></div>${bilanDe(e)}`}</div>`;
    }
    // ── Les remarques en classe : envoyées à XEdu, qui les ajoute au journal (remarquesClasse.js)
    const CHAMPS = { suiviEvaluations: 'Suivi des évaluations', appreciation: 'Appréciation' };
    const dit = (r) =>
        r.tropTard
            ? ['XEdu l’avait déjà reprise : à corriger dans XEdu', 'or']
            : r.etat === 'aEnvoyer'
              ? [r.erreur ? 'Pas envoyée : ' + r.erreur : '⏳ Partira dès que le réseau revient', r.erreur ? 'red' : 'or']
              : r.etat === 'refus'
                ? [r.refus === 'LIGNE_DISPARUE' ? 'XEdu ne trouve plus cette activité pour cet apprenant : actualisez votre fichier, puis modifiez ou supprimez' : 'XEdu n’a pas pu la lire : actualisez votre fichier, puis modifiez ou supprimez', 'red']
                : r.etat === 'attente'
                  ? ['⏳ Pas encore dans XEdu', 's']
                  : [r.etat === 'prise' ? 'Dans XEdu, fichier pas encore enregistré' : 'Dans XEdu. Visible ici après « Actualiser »', 'ok'];
    const titreDe = (r) => (base.lignes.find((l) => String(l.idActivite) === r.idActivite) || {}).titre || 'Activité retirée';
    function remarques(e) {
        if (!R.disponible()) return '';
        return `${activites(e).length ? `<div class="act"><button data-q="${esc(e.id)}">+ Remarque</button></div>` : ''}${envoyees(R.liste(e.id))}`;
    }
    const envoyees = (l) =>
        l
            .map((r) => {
                const [t, c] = dit(r),
                    libre = ['aEnvoyer', 'attente', 'refus'].includes(r.etat);
                return `<div class="rq"><p>${esc(r.texte)}</p>${act && r.champ !== 'appreciation' ? '' : `<p class="s">${esc(titreDe(r))}${r.champ === 'appreciation' ? ' · Appréciation' : ''}</p>`}<p class="s"><span class="${c}">${esc(t)}</span></p>${libre ? `<button class="lien" data-qm="${r.id}">Modifier</button><button class="lien" data-qs="${r.id}">Supprimer</button>` : ''}</div>`;
            })
            .join('');
    // Seule la zone des remarques est refaite : une saisie, une recherche, le défilement restent.
    function majRemarques() {
        if (!base) return;
        publier();
        if (conseil) return;
        const e = el && base.eleves.find((x) => String(x.id) === el);
        if (e && $('#rq')) $('#rq').innerHTML = act ? envoyeesIci(e) : remarques(e);
        else if ($('#rg')) $('#rg').innerHTML = act ? tour() : rangees();
    }
    // Ses activités sur la période, une fois chacune : les dernières utilisées dans la classe, celles en cours, les autres.
    // Aucune n'est connue de l'appli : attitude, projet ou parcours, elles viennent du fichier.
    function activites(e) {
        const vues = new Set(),
            rec = R.recents(String(e.idClasse)),
            rang = (l) => {
                const i = rec.indexOf(String(l.idActivite));
                return i >= 0 ? i : aRendre(l) || aMoi(l) || Number(l.listeActivites_nonSuivi) ? 100 : 200;
            };
        return siennes(e)
            .sort((a, b) => rang(a) - rang(b) || String(b.dateDiffusion || '').localeCompare(String(a.dateDiffusion || '')))
            .filter((l) => !vues.has(String(l.idActivite)) && vues.add(String(l.idActivite)));
    }
    // Les phrases déjà écrites pour cette activité, dans cette colonne, sans leur date : les plus fréquentes d'abord.
    function phrases(idActivite, champ) {
        const n = new Map();
        const compter = (t) =>
            txt(t)
                .replace(/🔗[\s\S]*?🔗/g, '\n')
                .split('\n')
                .map((x) => x.replace(/\s*\(?\s*(?:le\s+)?\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b\s*\)?/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s:,;.-]+|[\s:,;-]+$/g, ''))
                .filter((x) => x.length > 2 && x.length <= 80)
                .forEach((x) => n.set(plat(x), { x: (n.get(plat(x)) || { x }).x, k: (n.get(plat(x)) || { k: 0 }).k + 1 }));
        base.lignes.filter((l) => String(l.idActivite) === idActivite).forEach((l) => compter(l[champ]));
        R.liste()
            .filter((r) => r.idActivite === idActivite && r.champ === champ)
            .forEach((r) => compter(r.texte));
        return [...n.values()].sort((a, b) => b.k - a.k).slice(0, 8).map((v) => v.x);
    }
    function remarque(id, r) {
        const e = base.eleves.find((x) => String(x.id) === id),
            c = String(e.idClasse),
            l = activites(e),
            derniere = R.recents(c)[0];
        let act = r ? r.idActivite : l.length === 1 ? String(l[0].idActivite) : derniere,
            champ = r ? r.champ : R.champ();
        if (!l.some((x) => String(x.idActivite) === act)) act = null;
        dlg.innerHTML = `<h2>${esc(e.nomv)}</h2><div id="ra"></div><label for="rt">Remarque</label><textarea id="rt" maxlength="500">${esc(r ? r.texte : '')}</textarea><div class="ch ph" id="rp"></div><div class="ch" role="group" aria-label="Où l’écrire">${Object.entries(CHAMPS)
            .map(([k, t]) => `<button type="button" data-ch="${k}">${t}</button>`)
            .join('')}</div><p id="re" class="err" role="status"></p><div class="act"><button type="button" id="ro">Envoyer</button><button type="button" class="alt" id="rf">Fermer</button></div>`;
        const t = $('#rt');
        const faire = () => {
            const x = l.find((k) => String(k.idActivite) === act),
                absente = !act && !r && derniere && base.lignes.find((k) => String(k.idActivite) === derniere);
            $('#ra').innerHTML = x
                ? `<div class="choix"><strong>${esc(x.titre)}</strong>${l.length > 1 ? '<button type="button" class="lien" data-a="">Changer</button>' : ''}</div>`
                : `<p class="s">${absente ? `N’a pas « ${esc(absente.titre)} ». ` : ''}Pour quelle activité ?</p><div class="ch ph">${l.map((k) => `<button type="button" data-a="${esc(k.idActivite)}">${esc(k.titre)}</button>`).join('')}</div>`;
            $('#rp').innerHTML = x
                ? phrases(act, champ)
                      .map((p) => `<button type="button" data-ph="${esc(p)}">${esc(p)}</button>`)
                      .join('')
                : '';
            $('#re').textContent = '';
            dlg.querySelectorAll('[data-ch]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ch === champ));
        };
        dlg.onclick = (ev) => {
            const b = ev.target.closest('button');
            if (!b) return;
            const d = b.dataset;
            if (d.a !== undefined) act = d.a || null;
            else if (d.ch) champ = d.ch;
            else if (d.ph) return void (t.value = (t.value.trim() ? t.value.trim() + ', ' : '') + d.ph);
            else return;
            faire();
        };
        $('#rf').onclick = () => dlg.close();
        $('#ro').onclick = () => {
            const x = l.find((k) => String(k.idActivite) === act);
            let texte = t.value.trim();
            if (!x || !texte) return void ($('#re').textContent = x ? 'Écrivez la remarque, ou touchez une phrase.' : 'Choisissez l’activité.');
            if (!r && champ === 'suiviEvaluations') texte = datee(texte);
            R.retenir(c, act, champ);
            R.ecrire({ ...(r ? { id: r.id } : {}), idEleve: id, idJournal: String(x.idJournal), idActivite: act, champ, texte });
            dlg.close();
            majRemarques();
        };
        dlg.onclose = () => (dlg.onclick = dlg.onclose = null);
        faire();
        dlg.showModal();
        dlg.scrollTop = 0;
    }
    // La date du jour, pour le suivi seulement : une appréciation ne se date pas.
    const datee = (texte) => {
        const jour = jma(base.jour).slice(0, 5);
        return texte.includes(jour) ? texte : `${texte} (${jour})`;
    };

    // ── Le tour de la classe sur une activité hors parcours : ouvert depuis « Correction », qui en montre la liste.
    // Une remarque dans « Suivi des évaluations », rien d'autre : ni note, ni appréciation. On ajoute ; ce qui est déjà écrit
    // se corrige dans XEdu.
    const HORS = 'suiviEvaluations';
    const deLActivite = (l) => String(l.idActivite) === act && !S.estLigneParcours(l);
    const ligneDe = (e) =>
        siennes(e)
            .filter(deLActivite)
            .sort((a, b) => String(b.dateDiffusion || '').localeCompare(String(a.dateDiffusion || '')))[0];
    const deActivite = () => deClasse().filter(ligneDe);
    // Le texte porte-t-il la date du jour ? « 27/12 », « 27/12/2026 », pas « 27/12/2025 ».
    const duJour = (texte) => {
        const [j, m, a] = jma(base.jour).split('/');
        return new RegExp(`(^|\\D)${j}/${m}(?!/(?!${a}|${a.slice(2)}(?!\\d))|\\d)`).test(txt(texte));
    };
    const envoyeeCeJour = (r) => r.champ === HORS && r.etat !== 'refus' && new Date(r.le).toLocaleDateString('sv') === base.jour.slice(0, 10);
    const lignesEcrites = (l) =>
        txt(l[HORS])
            .replace(/🔗/g, '')
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean);
    const deSaMain = (e) => R.liste(e.id).filter((r) => r.idActivite === act);
    const faitCeJour = (e) => duJour(ligneDe(e)[HORS]) || deSaMain(e).some(envoyeeCeJour);

    /** Pour « Correction » : les activités hors parcours du fichier, par classe, et où en est le tour du jour. */
    function publier() {
        if (!base || !base.lu.idDocument) return;
        const classeDe = new Map(base.eleves.map((e) => [String(e.id), String(e.idClasse)])),
            noms = new Map(base.classes.map((c) => [String(c.idClasse), txt(c.classe)])),
            ici = new Set(R.liste().filter(envoyeeCeJour).map((r) => r.idEleve + '|' + r.idActivite)),
            m = new Map();
        for (const l of base.lignes) {
            const e = String(l.idEleve),
                c = classeDe.get(e),
                a = String(l.idActivite);
            if (!noms.has(c) || Number(l.masque) || S.estLigneParcours(l) || !P.retenue(l.periode, base.periodes)) continue;
            const x = m.get(c + '|' + a) || { cl: c, act: a, titre: l.titre, classe: noms.get(c), eleves: new Set(), faits: new Set(), finie: true, le: '' };
            m.set(c + '|' + a, x);
            x.eleves.add(e);
            if (duJour(l[HORS]) || ici.has(e + '|' + a)) x.faits.add(e);
            if (aRendre(l) || aMoi(l) || Number(l.listeActivites_nonSuivi)) x.finie = false;
            if (String(l.dateDiffusion || '') > x.le) x.le = String(l.dateDiffusion);
        }
        // La dernière utilisée de chaque classe d'abord, puis celles en cours ou « non suivies », les plus récentes devant.
        const rang = (x) => {
            const i = R.recents(x.cl).indexOf(x.act);
            return i >= 0 ? i : x.finie ? 200 : 100;
        };
        const activites = [...m.values()]
            .sort((a, b) => rang(a) - rang(b) || b.le.localeCompare(a.le) || a.titre.localeCompare(b.titre, 'fr') || a.classe.localeCompare(b.classe, 'fr'))
            .map((x) => ({ cl: x.cl, act: x.act, titre: x.titre, classe: x.classe, n: x.eleves.size, faits: x.faits.size, finie: rang(x) === 200 }));
        try {
            localStorage.setItem(CLE_HORS, JSON.stringify({ idDocument: base.lu.idDocument, jour: base.jour.slice(0, 10), ecrire: R.disponible(), activites }));
        } catch {}
    }

    /** Les élèves qui l'ont, leur dernière remarque, et une coche pour ceux qui en ont reçu une aujourd'hui. */
    function tour() {
        const tous = deActivite(),
            faits = tous.filter(faitCeJour).length;
        const rang = (e) => {
            const sienne = deSaMain(e)
                    .filter((r) => r.champ === HORS)
                    .sort((a, b) => a.le - b.le)
                    .pop(),
                ecrites = lignesEcrites({ [HORS]: txt(ligneDe(e)[HORS]).replace(/🔗[\s\S]*?🔗/g, '\n') }),
                derniere = sienne ? (sienne.etat === 'refus' ? 'Pas écrite : ' : '') + sienne.texte : ecrites[ecrites.length - 1];
            return `<button class="rang" data-e="${esc(e.id)}"><span><strong>${esc(e.nomv)}</strong><small${sienne && sienne.etat === 'refus' ? ' class="red"' : ''}>${esc(derniere || 'Aucune remarque')}</small></span>${faitCeJour(e) ? `<i class="fait" role="img" aria-label="Remarque aujourd’hui">${svg(D.coche)}</i>` : `<i class="suite">${svg(D.suite)}</i>`}</button>`;
        };
        const l = tous.filter((e) => trouve(e, cherche));
        return `<p class="compte"><span>Remarques aujourd’hui</span><span><b>${faits}</b> / ${tous.length}</span></p><div class="jauge"><i style="width:${tous.length ? (100 * faits) / tous.length : 0}%"></i></div>${l.length ? `<div class="carte">${l.map(rang).join('')}</div>` : '<p>Aucun apprenant à ce nom.</p>'}`;
    }
    const ecranActivite = () =>
        `<div class="cherche">${svg(D.loupe)}<input id="ch" type="search" autocomplete="off" placeholder="Chercher un nom" aria-label="Chercher un nom" value="${esc(cherche)}"></div><div id="rg">${tour()}</div>`;

    const envoyeesIci = (e) => {
        const l = envoyees(deSaMain(e));
        return l && `<h3>Envoyé d’ici</h3><div class="carte">${l}</div>`;
    };
    const cleBrouillon = () => [base.lu.idDocument, act, el].join('|');
    function noterBrouillon(texte) {
        if (texte.trim()) brouillons[cleBrouillon()] = texte;
        else delete brouillons[cleBrouillon()];
        poserGarde('brouillons', brouillons).catch(() => {});
    }
    function ecranRemarque() {
        const e = base.eleves.find((x) => String(x.id) === el),
            deja = lignesEcrites(ligneDe(e)),
            dernier = !voisin(1);
        return `${barre(e)}<div id="corps"><h3>Déjà écrit <small>Lecture seule</small></h3><div class="lu">${deja.length ? esc(deja.join('\n')) : '<span class="s">Rien pour le moment.</span>'}</div><p class="s">${base.lu.enregistre ? 'Lu dans votre' : 'Votre'} fichier, ${esc(quand())}.</p><div id="rq">${envoyeesIci(e)}</div>
  ${!R.disponible() ? '<p class="info">Pour écrire des remarques d’ici : enregistrez ce fichier une fois dans XEdu, puis « Apprenants », « Mon fichier », « Actualiser ».</p>' : `<label for="ht">Ajouter une remarque</label><textarea id="ht" maxlength="500">${esc(brouillons[cleBrouillon()] || '')}</textarea><div class="ch" role="group" aria-label="Phrases déjà employées">${phrases(act, HORS)
      .map((p) => `<button type="button" data-hp="${esc(p)}">${esc(p)}</button>`)
      .join('')}</div><p class="s">La date s’ajoute seule.</p><p id="he" class="err" role="alert"></p><div class="envoi"><button type="button" class="blanc" data-h="ici">Envoyer</button><button type="button" data-h="${dernier ? 'fin' : 'suivant'}">${dernier ? 'Envoyer et terminer' : 'Envoyer et suivant'}</button></div>`}</div>`;
    }
    function envoyer(puis) {
        const e = base.eleves.find((x) => String(x.id) === el),
            l = ligneDe(e),
            texte = $('#ht').value.trim();
        if (!texte) return void ($('#he').textContent = 'Écrivez la remarque, ou touchez une phrase.');
        R.retenir(cl, act, R.champ()); // la dernière activité de la classe ; le choix « où l'écrire » de « + Remarque » ne bouge pas
        R.ecrire({ idEleve: el, idJournal: String(l.idJournal), idActivite: act, champ: HORS, texte: datee(texte) });
        noterBrouillon('');
        publier();
        if (puis === 'suivant') passer(1);
        else if (puis === 'fin') history.back();
        else rendre();
    }
    // Vers « Correction » : l'écran d'où l'on vient, sinon son adresse.
    function versCorrection() {
        if (/suiviAtelier/.test(document.referrer) && history.length > 1) return history.back();
        const x = window.SessionAgent.salles().find((s) => s.salle.idSalle === base.lu.idDocument);
        location.replace(x ? window.SessionAgent.adressePage('suiviAtelier.html', x.api, x.salle.idSalle) : 'appli.html');
    }

    // Le bilan imprimé de XEdu : toutes les lignes de la période, par période puis date de diffusion. Sans moyenne, comme lui.
    const bilanDe = (e) =>
        siennes(e)
            .sort(
                (a, b) =>
                    (Number(a.periode) || 99) - (Number(b.periode) || 99) || (a.dateDiffusion || '9').localeCompare(b.dateDiffusion || '9'),
            )
            .map(evalu)
            .join('') || '<p>Aucune activité sur cette période.</p>';
    // Un chapitre d'examen : 📝 posé par le report des notes, ou « Examen » dans son nom (reports plus anciens). La règle du
    // bilan imprimé de XEdu (modelBilanEvaluations.html, ficheExamen) ; test-mesApprenants.js vérifie qu'elles s'accordent.
    const estExamen = (nom) => nom.startsWith('📝') || /\bexamen\b/i.test(nom);
    // En tête et bien visible : « 📝 Bases de données : 12/20 » ; le reste de sa fiche (bonus, appréciation) en petit dessous.
    const examen = ([nom, note, ...reste]) =>
        `<p class="ex"><strong>📝 ${esc(nom.replace(/^📝\s*/, ''))}${note ? ' : ' + esc(note.replace(/\s*\(Corrigé\)$/, '')) : ''}</strong>${reste.length ? `<small>${esc(reste.join(' · '))}</small>` : ''}</p>`;
    // Pas de note : où en est le travail, plutôt qu'un tiret (règle et mots de XEdu, communs avec le bilan imprimé).
    const sansNote = (l) => {
        const x = S.etatSansNote(l, base.jour);
        return { ...x, html: `<b class="et ${IL[x.cle][1]}">${svg(D[IL[x.cle][0]])}${esc(x.mot)}</b>` };
    };
    const evalu = (l) => {
        const n = calcul(l.note),
            au = calcul(l.noteAuto),
            v = M.listeEvaluations.fr[l.evaluation] || '',
            et = /^\d+$/.test(v) ? v + '/20' : v,
            p = P.libelles()[l.periode] || '',
            det = (x) => (/[+*/()]|.-/.test(String(x ?? '').replace(/^=/, '')) ? String(x).replace(/^=/, '') : '');
        const su = txt(l.suiviEvaluations)
            .split(/\n\s*\n/)
            .map((f) =>
                f
                    .split('\n')
                    .map((k) => k.trim())
                    .filter((k) => k && k !== '🔗'),
            )
            .filter((f) => f.length),
            autres = su.filter((f) => !estExamen(f[0])),
            sn = n || au || et ? null : sansNote(l);
        return `<div class="ev"><div><strong>${esc(l.titre)}</strong>${sn ? sn.html : `<b>${esc(n || au || et)}</b>`}</div>${su.filter((f) => estExamen(f[0])).map(examen).join('')}<p class="s">${esc([p, n ? det(l.note) && 'calcul ' + det(l.note) : au && 'note auto' + (det(l.noteAuto) ? ', calcul ' + det(l.noteAuto) : ''), n && au && 'note auto ' + au, (n || au) && et && 'évaluation ' + et, sn && sn.date, sn && sn.attente].filter(Boolean).join(' · '))}</p>${txt(l.appreciation) ? `<p>${esc(txt(l.appreciation))}</p>` : ''}${autres.length ? `<ul class="s">${autres.map((k) => `<li>${esc(k.join(' · '))}</li>`).join('')}</ul>` : ''}</div>`;
    };
    function ecranConseil() {
        const e = base.eleves.find((x) => String(x.id) === el);
        return `${barre(e)}<div id="corps"><p class="s">Bilan des évaluations</p>${choixPer()}${bilanDe(e)}</div>`;
    }

    // ── Le message « reste à faire » : les textes des courriels de XEdu, prêts à envoyer. La page n'envoie rien elle-même.
    function message(qui) {
        const un = qui === 'eleve',
            gens = un ? base.eleves.filter((e) => String(e.id) === el) : deClasse();
        dlg.innerHTML = `<h2>Envoyer le reste à faire</h2><p class="s">${esc(un ? gens[0].nomv : 'Toute la classe, ' + txt(classe().classe))} · ${esc(nomPer())}</p>
  <label class="ck"><input type="checkbox" id="mb">Seulement avant une date</label><input type="date" id="md" aria-label="Avant le" value="${S.avantLeParDefaut()}" hidden>
  ${un ? '<label class="ck"><input type="checkbox" id="mn">Joindre notes et appréciations</label>' : '<label class="ck"><input type="checkbox" id="ms" checked>Sans les noms</label><p class="s" id="mx"></p><p class="or" id="ma" role="status" hidden></p>'}
  <label for="mt">Message, modifiable</label><textarea id="mt"></textarea><p class="s" id="mi" role="status"></p>
  <div class="act"><a class="bt" id="mw" target="_blank" rel="noopener">WhatsApp</a><a class="bt" id="mm" target="_blank" rel="noopener">Courriel</a><button class="alt" id="mc">Copier</button><button class="alt" id="mf">Fermer</button></div>`;
        const adr = C.adressesValides(gens.map((e) => e.lienContact1)),
            t = $('#mt'),
            dit = (x) => ($('#mi').textContent = x);
        let court = true,
            rien = false;
        const copier = async () => {
            try {
                await navigator.clipboard.writeText(t.value);
                dit('Message copié.');
            } catch {
                t.focus();
                t.select();
                dit('Copie refusée par le navigateur : le texte est sélectionné, copiez-le.');
            }
        };
        const liens = () => {
            const m = C.construireMailto({
                adresses: adr,
                sujet: un ? 'Point sur vos activités' : 'Suivi des activités, ' + txt(classe().classe),
                corps: t.value,
            });
            court = !m.tronque;
            $('#mm').href = m.url;
            $('#mw').href = 'https://wa.me/?text=' + encodeURIComponent(t.value);
            for (const i of ['#mw', '#mm', '#mc']) $(i).hidden = !t.value;
            dit(
                !t.value
                    ? 'Message vide : écrivez-le pour pouvoir l’envoyer.'
                    : (rien ? 'Rien à rendre : le message le dit. ' : '') + (adr.length
                      ? `Courriel : ${adr.length} adresse${adr.length > 1 ? 's, en copie cachée' : ''}.`
                      : 'Aucune adresse dans le fichier : à ajouter dans le courriel.'),
            );
        };
        const faire = () => {
            const avant = $('#mb').checked && $('#md').value,
                notes = un && $('#mn').checked;
            $('#md').hidden = !$('#mb').checked;
            const l = gens.map((e) => ({
                nomPrenom: e.nomv,
                journal: siennes(e)
                    .filter((x) => (avant ? S.resteAFaireAvantLe(x, avant, base.jour) : aRendre(x)))
                    .sort(parLimite)
                    .map((x) => ({
                        idActivite: x.idActivite,
                        intitule: x.titre,
                        contenu: x.contenu,
                        parcours: S.estLigneParcours(x),
                        indexStatut: x.app.statut,
                        statut: M.listeStatutJournalActivite.fr[x.app.statut],
                        dateLimite: (x.dateLimite || '').slice(0, 10),
                        chapitresOuverts: chapitres(x, avant),
                        ...(notes ? { note: x.note, appreciation: x.appreciation, suiviEvaluations: x.suiviEvaluations } : {}),
                    })),
            }));
            if (un) t.value = l[0].journal.length ? T.individuel(l[0].nomPrenom, l[0].journal) : '';
            else {
                const sans = $('#ms').checked,
                    m = sans
                        ? N(l, { classe: txt(classe().classe), enseignant: txt(classe().enseignant), dateDuJour: base.jour })
                        : { texte: T.groupe(l, txt(classe().enseignant)), rares: [] };
                t.value = m.texte;
                $('#mx').textContent = sans
                    ? 'Le travail à rendre, sans dire par qui. Aucune note.'
                    : 'Le message nomme chaque apprenant et ses retards : toute personne qui le reçoit les lit. Il ne contient aucune note.';
                $('#ma').hidden = !m.rares.length;
                $('#ma').textContent = m.rares.length
                    ? `Attention, la classe peut deviner de qui il s’agit. Un ou deux élèves seulement doivent encore rendre : ${m.rares.join(' ; ')}.`
                    : '';
            }
            // Rien à rendre : le message le dit, au lieu d'être vide (on croyait le texte joint, 27/12/2026).
            rien = !t.value;
            if (rien) {
                const jour = jma(base.jour),
                    signe = un ? '' : txt(classe().enseignant);
                t.value = `Bonjour${un ? ' ' + gens[0].nomv : ''},\n\n${avant ? `Vous n’avez aucun travail à rendre avant le ${jma(avant)} (point fait le ${jour}).` : `Vous êtes à jour au ${jour} : aucun travail à rendre.`}\n\nCordialement${signe ? ',\n' + signe : '.'}`;
                if (!un) $('#mx').textContent = 'Personne n’a de travail à rendre. Aucun nom, aucune note.';
            }
            liens();
        };
        $('#mb').onchange = $('#md').onchange = faire;
        $(un ? '#mn' : '#ms').onchange = faire;
        t.oninput = liens;
        $('#mc').onclick = copier;
        $('#mf').onclick = () => dlg.close();
        $('#mm').onclick = () => {
            if (!court) copier();
        };
        faire();
        dlg.showModal();
        dlg.scrollTop = 0;
    }

    // ── Choisir et actualiser le fichier
    // showOpenFilePicker (Chrome) rend une « poignée » que l'on garde : Actualiser relit alors le même fichier sans le
    // rechoisir. Ailleurs, ou si elle échoue, le champ de fichier ordinaire : il faut le rechoisir, rien d'autre ne change.
    // Android trie par TYPE de fichier, pas par extension : « .xspro », qu'il ne connaît pas, se présente comme un fichier
    // binaire, ou comme la base SQLite qu'il est. On ne demande que ceux-là (images, PDF et documents sont écartés) ; si le
    // fichier reste grisé, « Montrer tous les fichiers » lève le tri.
    const TYPES = ['application/octet-stream', 'application/vnd.sqlite3', 'application/x-sqlite3'];
    const PROGRESSIF = typeof window.showOpenFilePicker === 'function';
    let poignee = null,
        ordinaire = !PROGRESSIF;
    const salleVoulue = () => new URLSearchParams(location.search).get('salle');
    const nomSalle = () => {
        const s = window.SessionAgent.salles().find((x) => x.salle.idSalle === salleVoulue());
        return s ? s.salle.nom : '';
    };
    const dire = (t, err) => {
        const z = $('#fe');
        if (z) {
            z.textContent = t;
            z.className = err ? 'err' : 's';
        }
    };
    async function lireFichier(f, h) {
        dire('Lecture de « ' + f.name + ' »…');
        let octets;
        try {
            octets = new Uint8Array(await f.arrayBuffer());
        } catch {
            throw Error(
                'Le téléphone n’a pas pu ouvrir ce fichier. S’il est dans Drive, vérifiez le réseau, ou téléchargez-le d’abord sur le téléphone.',
            );
        }
        if (String.fromCharCode(...octets.slice(0, 15)) !== 'SQLite format 3') throw Error('Ce n’est pas un fichier .xspro.');
        const SQL = await chargerMoteur();
        let lu;
        try {
            lu = sansArchives(extraire(SQL, octets));
        } catch {
            throw Error('Ce fichier ne contient pas de suivi des apprenants lisible.');
        }
        // Certains téléphones donnent l'heure de l'ouverture au lieu de celle de l'enregistrement : on ne l'affiche pas alors.
        const mtn = Date.now();
        lu.nom = f.name;
        lu.luLe = mtn;
        lu.enregistre = f.lastModified && mtn - f.lastModified > 120000 ? f.lastModified : null;
        lu.cleRemarques = await R.importer(lu.cleBrute);
        delete lu.cleBrute;
        const meme = base && base.lu.idDocument && base.lu.idDocument === lu.idDocument,
            per = meme ? base.periodes : null;
        poser(lu);
        if (per) {
            base.periodes = per;
            etats();
        }
        if (!meme || (cl && !classe()) || (el && !base.eleves.some((e) => String(e.id) === el))) {
            cl = el = act = null;
            conseil = false;
            history.replaceState(null, '');
        }
        bilan = false;
        filtre = 'tous';
        cherche = '';
        poignee = h || null;
        const s = salleVoulue();
        avis = s && s !== lu.idDocument ? `Ce fichier n’est pas celui de la salle${nomSalle() ? ' « ' + nomSalle() + ' »' : ''}.` : '';
        if (dlg.open) dlg.close();
        await R.ouvrir(lu);
        rendre();
        try {
            await poserGarde('lecture', lu);
            await poserGarde('poignee', poignee);
            localStorage.setItem(
                CLE_RESUME,
                JSON.stringify({ nom: lu.nom, idDocument: lu.idDocument, enregistre: lu.enregistre, luLe: lu.luLe }),
            );
        } catch (e) {
            avis = 'Ce téléphone n’a pas pu garder la lecture : il faudra rouvrir le fichier la prochaine fois.';
            rendre();
        }
    }
    async function choisir(tout) {
        if (ordinaire) {
            $('#fi').value = '';
            $('#fi').accept = tout ? '' : [...TYPES, '.xspro'].join();
            $('#fi').click();
            return;
        }
        let h;
        try {
            [h] = await window.showOpenFilePicker(
                tout
                    ? {}
                    : {
                          id: 'xspro',
                          types: [{ description: 'Fichier XEdu', accept: Object.fromEntries(TYPES.map((t) => [t, ['.xspro']])) }],
                          ...(poignee ? { startIn: poignee } : {}), // rouvre le dossier du fichier déjà choisi, là où c'est permis
                      },
            );
        } catch (e) {
            if (e.name === 'AbortError') return;
            if (e.name === 'TypeError' && !tout) return choisir(true); // un navigateur qui refuse ce tri
            ordinaire = true;
            fenetre();
            dire('Touchez de nouveau « Choisir mon fichier ».');
            return;
        }
        let f;
        try {
            f = await h.getFile();
        } catch {
            ordinaire = true;
            fenetre();
            dire('Ce fichier n’a pas pu être ouvert ainsi. Touchez de nouveau « Choisir mon fichier ».', true);
            return;
        }
        try {
            await lireFichier(f, h);
        } catch (e) {
            if (!dlg.open) fenetre();
            dire(e.message, true);
        }
    }
    async function actualiser() {
        if (!poignee) {
            choisir();
            return;
        }
        try {
            if (poignee.requestPermission && (await poignee.requestPermission({ mode: 'read' })) !== 'granted') {
                dire('Accès au fichier refusé.', true);
                return;
            }
            await lireFichier(await poignee.getFile(), poignee);
        } catch {
            poignee = null;
            fenetre();
            dire('Le fichier n’a pas pu être relu. Choisissez-le de nouveau.', true);
        }
    }
    async function oublier() {
        base = poignee = null;
        R.ouvrir(null);
        cl = el = act = null;
        conseil = bilan = false;
        avis = '';
        brouillons = {};
        history.replaceState(null, '');
        try {
            localStorage.removeItem(CLE_RESUME);
            localStorage.removeItem(CLE_HORS);
            await garder((s) => s.clear(), 'readwrite');
            if (dlg.open) dlg.close();
            rendre();
        } catch {
            rendre();
            dire('La lecture gardée n’a pas pu être effacée. Réessayez.', true);
        }
    }
    const AIDE_CHOIX =
        '<p class="s">Dans Drive (menu ☰ de la fenêtre qui s’affiche), touchez la loupe et tapez « xspro » : il ne reste que vos fichiers.</p><p class="s"><button class="lien" data-tout="1">Il n’apparaît pas ou reste grisé ? Montrer tous les fichiers</button></p>';
    const prive = () =>
        window.SessionAgent.salles().some((x) => x.salle.remarques)
            ? 'Le téléphone ne modifie jamais le fichier. Seules partent les remarques que vous écrivez, chiffrées : le serveur ne peut pas les lire.'
            : 'Le fichier n’est jamais modifié et rien ne part sur Internet.';
    const quand = () => (base.lu.enregistre ? 'enregistré le ' + fd(new Date(base.lu.enregistre)) : 'lu le ' + fd(new Date(base.lu.luLe)));
    function fenetre() {
        dlg.innerHTML = `<h2>Mon fichier</h2><p>${esc(base.lu.nom)}, ${esc(quand())}.</p><p class="s">Dernière lecture le ${esc(fd(new Date(base.lu.luLe)))}. Le suivi date du dernier enregistrement dans XEdu.</p><p id="fe" role="status"></p><div class="act">${poignee ? '<button id="fa">Actualiser</button><button class="alt" id="fc">Choisir mon fichier</button>' : '<button id="fc">Choisir mon fichier</button>'}</div>${poignee ? '<p class="s">« Actualiser » relit le même fichier, sans le chercher.</p>' : '<p class="s">Pour actualiser, choisissez-le de nouveau.</p>'}${AIDE_CHOIX}<p class="s">${prive()} La dernière lecture, notes comprises, reste dans ce téléphone.</p><div class="act"><button class="alt" id="fo">Oublier ce fichier</button><button class="alt" id="ff">Fermer</button></div>`;
        if (poignee) $('#fa').onclick = actualiser;
        $('#fc').onclick = () => choisir();
        dlg.querySelector('[data-tout]').onclick = () => choisir(true);
        $('#ff').onclick = () => dlg.close();
        $('#fo').onclick = (e) => {
            const b = e.target;
            if (b.dataset.sur) oublier();
            else {
                b.dataset.sur = 1;
                const n = R.nonEnvoyees();
                b.textContent = 'Confirmer : effacer de ce téléphone' + (n ? ` et perdre ${n} remarque${n > 1 ? 's' : ''} pas envoyée${n > 1 ? 's' : ''}` : '');
            }
        };
        if (!dlg.open) dlg.showModal();
    }
    const accueil = () =>
        `<h2>Ouvrir votre fichier</h2><p>Voyez ce qui reste à faire, préparez le message pour un apprenant ou la classe, consultez le bilan d’une période.</p>${nomSalle() ? `<p>Choisissez le fichier de « ${esc(nomSalle())} ».</p>` : ''}<div class="act"><button id="ouvrir">Choisir mon fichier</button></div><p id="fe" role="status"></p>${AIDE_CHOIX}<p class="s">${prive()} La dernière lecture, notes comprises, reste dans ce téléphone pour s’ouvrir sans réseau.</p>`;

    // ── Affichage et navigation. Le bouton Retour du téléphone remonte d'un écran.
    function rendre() {
        if (!base) act = null;
        document.body.classList.toggle('hp', !!act);
        $('#src').textContent = act ? txt(classe().classe) : base ? base.lu.nom + ' · ' + quand() : '';
        $('#fichier').hidden = !base || !!act;
        publier();
        // Où l'on est, et « ‹ » : l'écran parent est toujours l'entrée précédente de l'historique (barreAppli.js).
        $('#ou').textContent = act ? base.lignes.find(deLActivite).titre : base && cl && classe() ? txt(classe().classe) : 'Mes apprenants';
        window.BarreAppli.retour(act && !el ? versCorrection : base && cl ? () => history.back() : null, { parHistorique: false });
        vue.innerHTML = !base
            ? accueil()
            : (avis ? `<p class="info or" role="status">${esc(avis)}</p>` : '') +
              (act ? (el ? ecranRemarque() : ecranActivite()) : el && conseil ? ecranConseil() : el ? fiche() : cl ? liste() : classes());
        if (!base) {
            $('#ouvrir').onclick = () => choisir();
            vue.querySelector('[data-tout]').onclick = () => choisir(true);
        }
    }
    const haut = () => scrollTo(0, 0);
    const aller = (e, remplace) => {
        ({ cl = null, el = null, conseil = false, act = null } = e);
        bilan = false;
        history[remplace ? 'replaceState' : 'pushState']({ cl, el, conseil, act }, '');
        rendre();
        haut();
    };
    window.addEventListener('popstate', (e) => {
        if (!base) return;
        ({ cl = null, el = null, conseil = false, act = null } = e.state || {});
        if ((cl && !classe()) || (el && !base.eleves.some((x) => String(x.id) === el)) || (act && !deActivite().length)) cl = el = act = null;
        bilan = false;
        if (dlg.open) dlg.close();
        rendre();
        haut();
    });
    $('#fichier').onclick = fenetre;
    $('#fi').onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
            await lireFichier(f);
        } catch (x) {
            dire(x.message, true);
        }
    };
    vue.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b || !base) return;
        const d = b.dataset;
        if (d.m) message(d.m);
        else if (d.q) remarque(d.q);
        else if (d.qm) {
            const r = R.liste(el).find((x) => x.id === d.qm);
            if (r) remarque(el, r);
        } else if (d.qs) {
            R.retirer(d.qs);
            majRemarques();
        }
        else if (d.h) envoyer(d.h);
        else if (d.hp) {
            const t = $('#ht');
            t.value = (t.value.trim() ? t.value.trim() + ', ' : '') + d.hp;
            noterBrouillon(t.value);
        } else if (d.p) pastilles();
        else if (d.v) passer(Number(d.v));
        else if (d.k) {
            const l = deClasse();
            if (l.length) aller({ cl, el: String(l[0].id), conseil: true });
        } else if (d.f) {
            filtre = d.f;
            rendre();
        } else if (d.b) {
            bilan = d.b === '1';
            rendre();
        } else if (d.c) {
            filtre = 'tous';
            cherche = '';
            aller({ cl: d.c });
        } else if (d.e) aller({ cl, el: d.e, act });
    });
    // Glisser vers la gauche : le suivant ; vers la droite : le précédent. Franc et horizontal seulement ; rien depuis le bord
    // de l'écran (le geste Retour du téléphone), à deux doigts, sur une page agrandie ou dans un champ.
    let doigt = null;
    vue.addEventListener(
        'touchstart',
        (e) => {
            const t = e.touches[0];
            doigt =
                e.touches.length === 1 &&
                el &&
                e.target.closest('#corps') &&
                !e.target.closest('input,select,textarea') &&
                t.clientX > 28 &&
                t.clientX < innerWidth - 28 &&
                !(window.visualViewport && visualViewport.scale > 1.01)
                    ? { x: t.clientX, y: t.clientY, t: e.timeStamp }
                    : null;
        },
        { passive: true },
    );
    vue.addEventListener('touchcancel', () => (doigt = null), { passive: true });
    vue.addEventListener(
        'touchend',
        (e) => {
            const d = doigt,
                t = e.changedTouches[0];
            doigt = null;
            if (!d || e.touches.length || String(getSelection())) return;
            const x = t.clientX - d.x,
                y = t.clientY - d.y;
            if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y) && e.timeStamp - d.t < 700) passer(x < 0 ? 1 : -1);
        },
        { passive: true },
    );
    document.addEventListener('keydown', (e) => {
        if (!el || dlg.open || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input,select,textarea')) return;
        if (e.key === 'ArrowRight') passer(1);
        else if (e.key === 'ArrowLeft') passer(-1);
    });
    vue.addEventListener('input', (e) => {
        if (e.target.id === 'ch') {
            cherche = e.target.value;
            $('#rg').innerHTML = act ? tour() : rangees();
        } else if (e.target.id === 'ht') {
            noterBrouillon(e.target.value);
            $('#he').textContent = '';
        }
    });
    vue.addEventListener('change', (e) => {
        if (e.target.id === 'per') {
            base.periodes = P.normaliser(e.target.value.split(','));
            etats();
            rendre();
        }
    });
    // Quitter l'appli remasque les notes ; y revenir un autre jour recalcule les retards.
    document.addEventListener('visibilitychange', () => {
        if (!base) return;
        if (document.hidden) {
            if (conseil) {
                if (dlg.open) dlg.close();
                aller({ cl }, true);
            }
            else if (bilan) {
                bilan = false;
                rendre();
            }
        } else if (base.jour !== E.dateDuJourJournal()) {
            const p = base.periodes;
            poser(base.lu);
            base.periodes = p;
            etats();
            rendre();
        }
    });

    (async () => {
        const avant = history.state; // page rechargée : l'écran où l'on était
        history.replaceState(null, '');
        brouillons = (await lireGarde('brouillons')) || {};
        const lu = await lireGarde('lecture');
        if (lu) {
            try {
                poser(lu);
                poignee = (await lireGarde('poignee')) || null;
                await R.ouvrir(lu);
            } catch {
                base = null;
            }
        }
        const s = salleVoulue(),
            h = new URLSearchParams(location.hash.slice(1));
        if (base && s && s !== base.lu.idDocument)
            avis = `Ce fichier n’est pas celui de la salle${nomSalle() ? ' « ' + nomSalle() + ' »' : ''}.`;
        else if (base && h.get('act')) {
            cl = h.get('cl');
            act = h.get('act');
            if (!classe() || !deActivite().length) {
                cl = act = null;
                avis = 'Cette activité n’est plus dans votre fichier.';
            } else if (avant && avant.act === act && deActivite().some((e) => String(e.id) === avant.el)) el = avant.el;
            history.replaceState({ cl, el, act }, '');
        }
        rendre();
    })();
})();
