const de = {
  'recap.title': 'Staffelrückblicke',
  'recap.lead':
    'Was ist in einer Staffel passiert? Mitglieder fassen es in eigenen Worten zusammen, damit andere nach einer Pause schnell wieder hineinfinden. Lesen kann einen Rückblick nur, wer die Folgen schon gesehen hat.',
  'recap.loginText':
    'Melde dich an, um Rückblicke zu lesen und zu schreiben. Welche du siehst, richtet sich nach deinem Fortschritt.',
  'recap.season': 'Rückblick auf die Staffel',
  'recap.until': 'bis {code}',
  'recap.open': 'Zum Rückblick',
  'recap.report': 'Melden',
  'recap.comebackTitle': 'Was bisher geschah',
  'recap.comebackHint': 'Von Mitgliedern geschrieben, nur bis zu Folgen, die du gesehen hast.',
  'recap.earlier': '{count} frühere Staffel anzeigen|{count} frühere Staffeln anzeigen',
  'recap.locked':
    'Zu dieser Staffel gibt es einen Rückblick. Du siehst ihn, sobald du alles bis {code} gesehen hast.',
  'recap.missing': 'Zu dieser Staffel gibt es noch keinen Rückblick.',
  'recap.write': 'Rückblick schreiben',
  'recap.minePending': 'Dein Rückblick auf diese Staffel ist in Prüfung.',
  'recap.mineChanges': 'Zu deinem Rückblick wünscht sich die Moderation Änderungen.',
  'recap.toProposal': 'Zum Vorschlag',
  'recap.toCurrent': 'Zum veröffentlichten Rückblick',
  'recap.current': 'Derzeit veröffentlicht',
  'recap.currentHint': 'Der Vorschlag ersetzt diesen Text, sobald er freigegeben ist.',
  'recap.revealFirst':
    'Zum Prüfen musst du den Text anzeigen. Er verrät, was in diesen Folgen passiert.',
  'recap.archivedText':
    'Die Moderation hat diesen Rückblick entfernt. Nur die Person, die ihn geschrieben hat, und die Moderation sehen ihn noch.',
  'recap.archiveTitle': 'Rückblick entfernen',
  'recap.archiveText':
    'Der Rückblick verschwindet für alle. Die Begründung geht an die Person, die ihn geschrieben hat.',
  'recap.archived': 'Rückblick entfernt',
  'recap.more': 'Weitere laden',
  'recap.gaps': 'Hier fehlt noch einer',
  'recap.gapsHint':
    'Diese Staffeln hast du gesehen, und in deiner Sprache hat sie noch niemand zusammengefasst.',
  'recap.mine': 'Deine Rückblicke',
  'recap.mineEmpty': 'Noch keine eigenen Rückblicke',
  'recap.mineEmptyText':
    'Fass eine Staffel zusammen, die du gesehen hast. Nach der Freigabe hilft dein Text allen, die wieder einsteigen, und zählt für deine Aura.',
  'recap.mod.title': 'Staffelrückblicke prüfen',
  'recap.mod.hint':
    'Die Texte verraten die Handlung. Was du noch nicht gesehen hast, bleibt verdeckt, bis du es anzeigst.',
  'recap.editorLead':
    'Fass zusammen, was passiert ist: Wendepunkte, wer wo steht, was offen bleibt. Schreib in eigenen Worten.',
  'recap.search': 'Serie suchen',
  'recap.otherTitle': 'Andere Serie',
  'recap.limit': 'Reicht bis',
  'recap.limitHint':
    'Schreib nur, was bis {code} passiert. Wer noch nicht so weit ist, bekommt den Text nicht zu sehen.',
  'recap.language': 'Sprache',
  'recap.replaces':
    'In dieser Sprache gibt es schon einen Rückblick. Deiner ersetzt ihn nach der Freigabe.',
  'recap.showCurrent': 'Jetzigen ansehen',
  'recap.text': 'Was ist passiert?',
  'recap.placeholder': 'Am Anfang … Dann … Am Ende der Staffel …',
  'recap.rules': 'Keine kopierten Texte, etwa von TMDB, Wikipedia oder Fanseiten.',
  'recap.characters': '{count} Zeichen|{count} Zeichen',
  'recap.errTitle': 'Wähl zuerst eine Serie aus.',
  'recap.errSeen':
    'Einen Rückblick kannst du schreiben, sobald du die Folgen gesehen und eingetragen hast, ohne Lücken bis dahin.',
  'recap.errOpen': 'Für diese Staffel und Sprache hast du schon einen offenen Vorschlag.',
  'recap.errShort': 'Der Rückblick braucht mindestens {count} Zeichen.',
  'notif.typeRECAP_PROPOSAL': 'Staffelrückblicke',
  'notif.hintRECAP_PROPOSAL':
    'Wenn ein Rückblick von dir veröffentlicht, abgelehnt, entfernt oder zur Überarbeitung zurückgegeben wird.',
  'notif.recap.PUBLISHED': 'hat deinen Rückblick freigegeben',
  'notif.recap.CHANGES_REQUESTED': 'bittet um Änderungen an deinem Rückblick',
  'notif.recap.REJECTED': 'hat deinen Rückblick abgelehnt',
  'notif.recap.ARCHIVED': 'hat deinen Rückblick entfernt',
  'aura.src.recaps': 'Staffelrückblicke',
  'aura.about.recaps': 'Freigegebene Rückblicke, die du geschrieben hast.',
} as const;
type Dictionary = Record<keyof typeof de, string>;

const en: Dictionary = {
  'recap.title': 'Season recaps',
  'recap.lead':
    'What happened in a season? Members sum it up in their own words, so that others find their way back in after a break. Only people who have seen the episodes can read a recap.',
  'recap.loginText':
    'Sign in to read and write recaps. Which ones you see depends on your progress.',
  'recap.season': 'Season recap',
  'recap.until': 'up to {code}',
  'recap.open': 'Open recap',
  'recap.report': 'Report',
  'recap.comebackTitle': 'The story so far',
  'recap.comebackHint': 'Written by members, only up to episodes you have seen.',
  'recap.earlier': 'Show {count} earlier season|Show {count} earlier seasons',
  'recap.locked':
    'There is a recap of this season. You will see it once you have watched everything up to {code}.',
  'recap.missing': 'There is no recap of this season yet.',
  'recap.write': 'Write a recap',
  'recap.minePending': 'Your recap of this season is in review.',
  'recap.mineChanges': 'The moderation team asks for changes to your recap.',
  'recap.toProposal': 'Open proposal',
  'recap.toCurrent': 'Open the published recap',
  'recap.current': 'Currently published',
  'recap.currentHint': 'The proposal replaces this text once it is approved.',
  'recap.revealFirst':
    'To review it, show the text first. It gives away what happens in these episodes.',
  'recap.archivedText':
    'The moderation team has removed this recap. Only its author and the moderation team still see it.',
  'recap.archiveTitle': 'Remove recap',
  'recap.archiveText': 'The recap disappears for everyone. The reason goes to its author.',
  'recap.archived': 'Recap removed',
  'recap.more': 'Load more',
  'recap.gaps': 'Still missing',
  'recap.gapsHint':
    'You have seen these seasons, and nobody has summed them up in your language yet.',
  'recap.mine': 'Your recaps',
  'recap.mineEmpty': 'No recaps of your own yet',
  'recap.mineEmptyText':
    'Sum up a season you have seen. Once approved, your text helps everyone who gets back in, and it counts towards your Aura.',
  'recap.mod.title': 'Review season recaps',
  'recap.mod.hint':
    'The texts give away the plot. Whatever you have not seen stays hidden until you show it.',
  'recap.editorLead':
    'Sum up what happened: turning points, where everyone stands, what remains open. Use your own words.',
  'recap.search': 'Search for a show',
  'recap.otherTitle': 'Another show',
  'recap.limit': 'Goes up to',
  'recap.limitHint':
    'Only write what happens up to {code}. People who are not there yet will not see the text.',
  'recap.language': 'Language',
  'recap.replaces': 'There already is a recap in this language. Yours replaces it once approved.',
  'recap.showCurrent': 'See the current one',
  'recap.text': 'What happened?',
  'recap.placeholder': 'At first … Then … At the end of the season …',
  'recap.rules': 'No copied texts, for example from TMDB, Wikipedia or fan sites.',
  'recap.characters': '{count} character|{count} characters',
  'recap.errTitle': 'Choose a show first.',
  'recap.errSeen':
    'You can write a recap once you have watched and logged the episodes, with no gaps before them.',
  'recap.errOpen': 'You already have an open proposal for this season and language.',
  'recap.errShort': 'The recap needs at least {count} characters.',
  'notif.typeRECAP_PROPOSAL': 'Season recaps',
  'notif.hintRECAP_PROPOSAL':
    'When a recap of yours is published, declined, removed or sent back for changes.',
  'notif.recap.PUBLISHED': 'approved your recap',
  'notif.recap.CHANGES_REQUESTED': 'asks for changes to your recap',
  'notif.recap.REJECTED': 'declined your recap',
  'notif.recap.ARCHIVED': 'removed your recap',
  'aura.src.recaps': 'Season recaps',
  'aura.about.recaps': 'Approved recaps you wrote.',
};

const fr: Dictionary = {
  'recap.title': 'Résumés de saison',
  'recap.lead':
    'Que s’est-il passé dans une saison ? Les membres le résument avec leurs propres mots, pour que les autres s’y retrouvent vite après une pause. Seules les personnes qui ont vu les épisodes peuvent lire un résumé.',
  'recap.loginText':
    'Connecte-toi pour lire et écrire des résumés. Ta progression détermine ceux que tu vois.',
  'recap.season': 'Résumé de la saison',
  'recap.until': 'jusqu’à {code}',
  'recap.open': 'Voir le résumé',
  'recap.report': 'Signaler',
  'recap.comebackTitle': 'Ce qui s’est passé',
  'recap.comebackHint': 'Écrit par des membres, seulement jusqu’aux épisodes que tu as vus.',
  'recap.earlier': 'Afficher {count} saison précédente|Afficher {count} saisons précédentes',
  'recap.locked':
    'Il existe un résumé de cette saison. Tu le verras dès que tu auras tout vu jusqu’à {code}.',
  'recap.missing': 'Il n’y a pas encore de résumé de cette saison.',
  'recap.write': 'Écrire un résumé',
  'recap.minePending': 'Ton résumé de cette saison est en cours de vérification.',
  'recap.mineChanges': 'La modération demande des modifications à ton résumé.',
  'recap.toProposal': 'Voir la proposition',
  'recap.toCurrent': 'Voir le résumé publié',
  'recap.current': 'Actuellement publié',
  'recap.currentHint': 'La proposition remplacera ce texte dès sa validation.',
  'recap.revealFirst':
    'Pour vérifier, affiche d’abord le texte. Il révèle ce qui se passe dans ces épisodes.',
  'recap.archivedText':
    'La modération a retiré ce résumé. Seuls son auteur et la modération le voient encore.',
  'recap.archiveTitle': 'Retirer le résumé',
  'recap.archiveText':
    'Le résumé disparaît pour tout le monde. La raison est transmise à son auteur.',
  'recap.archived': 'Résumé retiré',
  'recap.more': 'Charger la suite',
  'recap.gaps': 'Il en manque encore',
  'recap.gapsHint': 'Tu as vu ces saisons, et personne ne les a encore résumées dans ta langue.',
  'recap.mine': 'Tes résumés',
  'recap.mineEmpty': 'Pas encore de résumé de ta part',
  'recap.mineEmptyText':
    'Résume une saison que tu as vue. Une fois validé, ton texte aide celles et ceux qui reprennent la série et compte pour ton Aura.',
  'recap.mod.title': 'Vérifier les résumés de saison',
  'recap.mod.hint':
    'Les textes révèlent l’intrigue. Ce que tu n’as pas encore vu reste masqué jusqu’à ce que tu l’affiches.',
  'recap.editorLead':
    'Résume ce qui s’est passé : les tournants, où en est chacun, ce qui reste en suspens. Écris avec tes propres mots.',
  'recap.search': 'Rechercher une série',
  'recap.otherTitle': 'Autre série',
  'recap.limit': 'Va jusqu’à',
  'recap.limitHint':
    'N’écris que ce qui se passe jusqu’à {code}. Les personnes qui n’en sont pas là ne verront pas le texte.',
  'recap.language': 'Langue',
  'recap.replaces':
    'Il existe déjà un résumé dans cette langue. Le tien le remplacera après validation.',
  'recap.showCurrent': 'Voir l’actuel',
  'recap.text': 'Que s’est-il passé ?',
  'recap.placeholder': 'Au début… Puis… À la fin de la saison…',
  'recap.rules': 'Pas de textes copiés, par exemple de TMDB, Wikipédia ou de sites de fans.',
  'recap.characters': '{count} caractère|{count} caractères',
  'recap.errTitle': 'Choisis d’abord une série.',
  'recap.errSeen':
    'Tu peux écrire un résumé dès que tu as vu et noté les épisodes, sans trou avant eux.',
  'recap.errOpen': 'Tu as déjà une proposition en cours pour cette saison et cette langue.',
  'recap.errShort': 'Le résumé doit compter au moins {count} caractères.',
  'notif.typeRECAP_PROPOSAL': 'Résumés de saison',
  'notif.hintRECAP_PROPOSAL':
    'Quand un de tes résumés est publié, refusé, retiré ou renvoyé pour modification.',
  'notif.recap.PUBLISHED': 'a validé ton résumé',
  'notif.recap.CHANGES_REQUESTED': 'demande des modifications à ton résumé',
  'notif.recap.REJECTED': 'a refusé ton résumé',
  'notif.recap.ARCHIVED': 'a retiré ton résumé',
  'aura.src.recaps': 'Résumés de saison',
  'aura.about.recaps': 'Résumés validés que tu as écrits.',
};

const es: Dictionary = {
  'recap.title': 'Resúmenes de temporada',
  'recap.lead':
    '¿Qué pasó en una temporada? Los miembros lo cuentan con sus propias palabras para que otros retomen la serie rápido tras una pausa. Solo puede leer un resumen quien ya ha visto los episodios.',
  'recap.loginText': 'Inicia sesión para leer y escribir resúmenes. Tu progreso decide cuáles ves.',
  'recap.season': 'Resumen de la temporada',
  'recap.until': 'hasta {code}',
  'recap.open': 'Ver el resumen',
  'recap.report': 'Denunciar',
  'recap.comebackTitle': 'Lo que ha pasado',
  'recap.comebackHint': 'Escrito por miembros, solo hasta episodios que ya has visto.',
  'recap.earlier': 'Mostrar {count} temporada anterior|Mostrar {count} temporadas anteriores',
  'recap.locked':
    'Hay un resumen de esta temporada. Lo verás en cuanto hayas visto todo hasta {code}.',
  'recap.missing': 'Esta temporada aún no tiene resumen.',
  'recap.write': 'Escribir un resumen',
  'recap.minePending': 'Tu resumen de esta temporada está en revisión.',
  'recap.mineChanges': 'La moderación pide cambios en tu resumen.',
  'recap.toProposal': 'Ver la propuesta',
  'recap.toCurrent': 'Ver el resumen publicado',
  'recap.current': 'Publicado actualmente',
  'recap.currentHint': 'La propuesta sustituirá este texto cuando se apruebe.',
  'recap.revealFirst':
    'Para revisarlo, muestra antes el texto. Desvela lo que pasa en estos episodios.',
  'recap.archivedText':
    'La moderación ha retirado este resumen. Solo lo ven quien lo escribió y la moderación.',
  'recap.archiveTitle': 'Retirar el resumen',
  'recap.archiveText': 'El resumen desaparece para todos. El motivo se envía a quien lo escribió.',
  'recap.archived': 'Resumen retirado',
  'recap.more': 'Cargar más',
  'recap.gaps': 'Aún faltan',
  'recap.gapsHint': 'Has visto estas temporadas y nadie las ha resumido todavía en tu idioma.',
  'recap.mine': 'Tus resúmenes',
  'recap.mineEmpty': 'Aún no has escrito resúmenes',
  'recap.mineEmptyText':
    'Resume una temporada que hayas visto. Cuando se apruebe, tu texto ayudará a quienes retoman la serie y contará para tu Aura.',
  'recap.mod.title': 'Revisar resúmenes de temporada',
  'recap.mod.hint':
    'Los textos desvelan la trama. Lo que no hayas visto queda oculto hasta que lo muestres.',
  'recap.editorLead':
    'Resume lo que ha pasado: los giros, en qué punto está cada uno, qué queda abierto. Escribe con tus propias palabras.',
  'recap.search': 'Buscar una serie',
  'recap.otherTitle': 'Otra serie',
  'recap.limit': 'Llega hasta',
  'recap.limitHint':
    'Cuenta solo lo que pasa hasta {code}. Quien aún no haya llegado no verá el texto.',
  'recap.language': 'Idioma',
  'recap.replaces': 'Ya hay un resumen en este idioma. El tuyo lo sustituirá cuando se apruebe.',
  'recap.showCurrent': 'Ver el actual',
  'recap.text': '¿Qué ha pasado?',
  'recap.placeholder': 'Al principio… Después… Al final de la temporada…',
  'recap.rules': 'Nada de textos copiados, por ejemplo de TMDB, Wikipedia o webs de fans.',
  'recap.characters': '{count} carácter|{count} caracteres',
  'recap.errTitle': 'Elige primero una serie.',
  'recap.errSeen':
    'Podrás escribir un resumen cuando hayas visto y registrado los episodios, sin huecos antes de ellos.',
  'recap.errOpen': 'Ya tienes una propuesta abierta para esta temporada e idioma.',
  'recap.errShort': 'El resumen necesita al menos {count} caracteres.',
  'notif.typeRECAP_PROPOSAL': 'Resúmenes de temporada',
  'notif.hintRECAP_PROPOSAL':
    'Cuando se publica, rechaza, retira o devuelve para cambios un resumen tuyo.',
  'notif.recap.PUBLISHED': 'ha aprobado tu resumen',
  'notif.recap.CHANGES_REQUESTED': 'pide cambios en tu resumen',
  'notif.recap.REJECTED': 'ha rechazado tu resumen',
  'notif.recap.ARCHIVED': 'ha retirado tu resumen',
  'aura.src.recaps': 'Resúmenes de temporada',
  'aura.about.recaps': 'Resúmenes aprobados que escribiste.',
};

const it: Dictionary = {
  'recap.title': 'Riassunti delle stagioni',
  'recap.lead':
    'Che cosa è successo in una stagione? I membri lo raccontano con parole proprie, così chi riprende dopo una pausa si ritrova subito. Un riassunto lo può leggere solo chi ha già visto gli episodi.',
  'recap.loginText':
    'Accedi per leggere e scrivere riassunti. Quali vedi dipende dai tuoi progressi.',
  'recap.season': 'Riassunto della stagione',
  'recap.until': 'fino a {code}',
  'recap.open': 'Apri il riassunto',
  'recap.report': 'Segnala',
  'recap.comebackTitle': 'Che cosa è successo finora',
  'recap.comebackHint': 'Scritto dai membri, solo fino agli episodi che hai visto.',
  'recap.earlier': 'Mostra {count} stagione precedente|Mostra {count} stagioni precedenti',
  'recap.locked':
    'C’è un riassunto di questa stagione. Lo vedrai appena avrai visto tutto fino a {code}.',
  'recap.missing': 'Questa stagione non ha ancora un riassunto.',
  'recap.write': 'Scrivi un riassunto',
  'recap.minePending': 'Il tuo riassunto di questa stagione è in revisione.',
  'recap.mineChanges': 'La moderazione chiede modifiche al tuo riassunto.',
  'recap.toProposal': 'Apri la proposta',
  'recap.toCurrent': 'Apri il riassunto pubblicato',
  'recap.current': 'Attualmente pubblicato',
  'recap.currentHint': 'La proposta sostituirà questo testo appena approvata.',
  'recap.revealFirst':
    'Per la revisione mostra prima il testo. Rivela che cosa succede in questi episodi.',
  'recap.archivedText':
    'La moderazione ha rimosso questo riassunto. Lo vedono ancora solo chi l’ha scritto e la moderazione.',
  'recap.archiveTitle': 'Rimuovi il riassunto',
  'recap.archiveText': 'Il riassunto scompare per tutti. La motivazione va a chi l’ha scritto.',
  'recap.archived': 'Riassunto rimosso',
  'recap.more': 'Carica altri',
  'recap.gaps': 'Mancano ancora',
  'recap.gapsHint': 'Hai visto queste stagioni e nessuno le ha ancora riassunte nella tua lingua.',
  'recap.mine': 'I tuoi riassunti',
  'recap.mineEmpty': 'Ancora nessun riassunto tuo',
  'recap.mineEmptyText':
    'Riassumi una stagione che hai visto. Dopo l’approvazione il tuo testo aiuta chi riprende la serie e conta per la tua Aura.',
  'recap.mod.title': 'Rivedi i riassunti delle stagioni',
  'recap.mod.hint':
    'I testi rivelano la trama. Ciò che non hai visto resta nascosto finché non lo mostri.',
  'recap.editorLead':
    'Riassumi che cosa è successo: le svolte, a che punto sono i personaggi, che cosa resta aperto. Scrivi con parole tue.',
  'recap.search': 'Cerca una serie',
  'recap.otherTitle': 'Altra serie',
  'recap.limit': 'Arriva fino a',
  'recap.limitHint':
    'Scrivi solo che cosa succede fino a {code}. Chi non è ancora arrivato lì non vedrà il testo.',
  'recap.language': 'Lingua',
  'recap.replaces':
    'In questa lingua c’è già un riassunto. Il tuo lo sostituirà dopo l’approvazione.',
  'recap.showCurrent': 'Vedi quello attuale',
  'recap.text': 'Che cosa è successo?',
  'recap.placeholder': 'All’inizio… Poi… Alla fine della stagione…',
  'recap.rules': 'Niente testi copiati, ad esempio da TMDB, Wikipedia o siti di fan.',
  'recap.characters': '{count} carattere|{count} caratteri',
  'recap.errTitle': 'Scegli prima una serie.',
  'recap.errSeen':
    'Puoi scrivere un riassunto appena hai visto e segnato gli episodi, senza buchi prima di essi.',
  'recap.errOpen': 'Hai già una proposta aperta per questa stagione e lingua.',
  'recap.errShort': 'Il riassunto deve avere almeno {count} caratteri.',
  'notif.typeRECAP_PROPOSAL': 'Riassunti delle stagioni',
  'notif.hintRECAP_PROPOSAL':
    'Quando un tuo riassunto viene pubblicato, rifiutato, rimosso o rimandato per modifiche.',
  'notif.recap.PUBLISHED': 'ha approvato il tuo riassunto',
  'notif.recap.CHANGES_REQUESTED': 'chiede modifiche al tuo riassunto',
  'notif.recap.REJECTED': 'ha rifiutato il tuo riassunto',
  'notif.recap.ARCHIVED': 'ha rimosso il tuo riassunto',
  'aura.src.recaps': 'Riassunti delle stagioni',
  'aura.about.recaps': 'Riassunti approvati che hai scritto.',
};

export const seasonRecapMessages = { de: de as Dictionary, en, fr, es, it };
