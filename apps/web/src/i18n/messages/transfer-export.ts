const de = {
  'transfer.letterboxdLists': 'Filmlisten',
  'transfer.importTitle': 'Bibliothek importieren',
  'transfer.exportTitle': 'Daten exportieren',
  'transfer.exportLead':
    'Lade deine Daten jederzeit herunter: als vollständiges Taleshelf-Archiv zur Wiederherstellung oder als CSV für andere Dienste. Die Datei steht 7 Tage lang bereit.',
  'transfer.exportFormat': 'Dateiformat',
  'transfer.exportSections': 'Daten auswählen',
  'transfer.exportAll': 'Alle auswählen',
  'transfer.exportNone': 'Auswahl leeren',
  'transfer.format.archive': 'Taleshelf-Archiv (JSON + Bibliotheks-CSV)',
  'transfer.format.spreadsheet': 'Bibliothekstabelle (CSV)',
  'transfer.format.letterboxd': 'Letterboxd (CSV)',
  'transfer.format.simkl': 'Simkl (CSV)',
  'transfer.format.goodreads': 'Goodreads, The StoryGraph & Hardcover (CSV)',
  'transfer.hint.archive':
    'Das ZIP enthält die ausgewählten Daten. Filme, Serien samt Episodenverlauf, Listen, Bücher, Planung und Einstellungen lassen sich mit der Quelle „Taleshelf-Archiv“ wiederherstellen, der Rest bleibt archiviert. Mit allen Bereichen ist es eine Kopie deiner Daten nach Art. 15 und 20 DSGVO. Eine beiliegende Datei nennt Zwecke, Empfänger, Speicherdauer, deine Rechte und was nicht enthalten ist.',
  'transfer.hint.spreadsheet':
    'Film- und Serieneinträge, Bewertungen, Sichtungen sowie Folgen und Staffelwertungen (Spalten Season/Episode). In Taleshelf mit „Eigene Tabelle“ und Skala 100 importierbar.',
  'transfer.hint.letterboxd':
    'Filmtagebuch, Watchlist und Filmlisten als separate CSVs. Bewertungen werden auf halbe Sterne gerundet. Öffentliche Rezensionen ohne Spoiler werden übernommen.',
  'transfer.hint.simkl':
    'Film- und Serienstatus, Bewertungen und höchste gesehene Folge. Einzelne Episoden und Wiederholungen bleiben im JSON-Archiv erhalten.',
  'transfer.hint.goodreads':
    'Bücher mit Ausgabe, ISBN, Lesestatus, Bewertungen und Regalen. In The StoryGraph oder Hardcover den Goodreads-Import wählen.',
  'transfer.section.movies': 'Filme',
  'transfer.section.series': 'Serien',
  'transfer.section.books': 'Bücher',
  'transfer.section.lists': 'Listen & Favoriten',
  'transfer.section.social': 'Social & Community',
  'transfer.section.planning': 'Planung & Kalender',
  'transfer.section.profile': 'Profil & Einstellungen',
  'transfer.section.support': 'Support & Feedback',
  'transfer.description.movies': 'Bibliothek, Bewertungen, Rezensionen und Sichtungen',
  'transfer.description.series': 'Serienbibliothek, Staffeln, Episodenfortschritt und Sichtungen',
  'transfer.description.books': 'Lesefortschritt, Ausgaben, Rezensionen, Listen und Leseziele',
  'transfer.description.lists': 'Film- und Serienlisten, Favoriten und gespeicherte Ansichten',
  'transfer.description.social': 'Freunde, Follows, Empfehlungen, Beiträge und Reaktionen',
  'transfer.description.planning': 'Watchpartys, Seriennotizen, Zeitkapseln und Kalender',
  'transfer.description.profile':
    'Profil, E-Mail-Adresse, Bilder, Privatsphäre, Benachrichtigungen, Kontoprotokoll, Verbindungen, Entwicklerzugänge, Verifizierung und Sperren',
  'transfer.description.support': 'Eigene Tickets, Antworten und Verbesserungsvorschläge',
};
type Messages = Record<keyof typeof de, string>;

const en: Messages = {
  'transfer.letterboxdLists': 'Film lists',
  'transfer.importTitle': 'Import library',
  'transfer.exportTitle': 'Export data',
  'transfer.exportLead':
    'Download your data at any time: as a complete Taleshelf archive for restoring, or as a CSV for other services. The file stays available for 7 days.',
  'transfer.exportFormat': 'File format',
  'transfer.exportSections': 'Choose data',
  'transfer.exportAll': 'Select all',
  'transfer.exportNone': 'Clear selection',
  'transfer.format.archive': 'Taleshelf archive (JSON + library CSV)',
  'transfer.format.spreadsheet': 'Library spreadsheet (CSV)',
  'transfer.format.letterboxd': 'Letterboxd (CSV)',
  'transfer.format.simkl': 'Simkl (CSV)',
  'transfer.format.goodreads': 'Goodreads, The StoryGraph & Hardcover (CSV)',
  'transfer.hint.archive':
    'The ZIP contains the selected data. Films, shows with their episode history, lists, books, planning and settings can be restored with the “Taleshelf archive” source; the rest stays archived. With all sections, it is a copy of your data under Art. 15 and 20 GDPR. An enclosed file names purposes, recipients, retention, your rights and what is not included.',
  'transfer.hint.spreadsheet':
    'Film and TV entries, ratings, viewings plus episodes and season ratings (Season/Episode columns). Import into Taleshelf using Spreadsheet and scale 100.',
  'transfer.hint.letterboxd':
    'Separate CSVs for film diary, watchlist and film lists. Ratings round to half stars. Includes public reviews without spoilers.',
  'transfer.hint.simkl':
    'Film and TV status, ratings and the highest watched episode. Individual episodes and repeat viewings are preserved in the JSON archive.',
  'transfer.hint.goodreads':
    'Books with edition, ISBN, reading status, ratings and shelves. Choose the Goodreads importer on The StoryGraph or Hardcover.',
  'transfer.section.movies': 'Films',
  'transfer.section.series': 'TV shows',
  'transfer.section.books': 'Books',
  'transfer.section.lists': 'Lists & favourites',
  'transfer.section.social': 'Social & community',
  'transfer.section.planning': 'Planning & calendar',
  'transfer.section.profile': 'Profile & settings',
  'transfer.section.support': 'Support & feedback',
  'transfer.description.movies': 'Library, ratings, reviews and viewing history',
  'transfer.description.series': 'TV library, seasons, episode progress and viewing history',
  'transfer.description.books': 'Reading progress, editions, reviews, lists and reading goals',
  'transfer.description.lists': 'Film and TV lists, favourites and saved views',
  'transfer.description.social': 'Friends, follows, recommendations, posts and reactions',
  'transfer.description.planning': 'Watch parties, TV notes, time capsules and calendar',
  'transfer.description.profile':
    'Profile, e-mail address, images, privacy, notifications, account log, connections, developer access, verification and restrictions',
  'transfer.description.support': 'Your tickets, replies and suggestions',
};

const fr: Messages = {
  'transfer.letterboxdLists': 'Listes de films',
  'transfer.importTitle': 'Importer la bibliothèque',
  'transfer.exportTitle': 'Exporter les données',
  'transfer.exportLead':
    'Télécharge tes données à tout moment : en archive Taleshelf complète pour la restauration ou en CSV pour d’autres services. Le fichier reste disponible 7 jours.',
  'transfer.exportFormat': 'Format de fichier',
  'transfer.exportSections': 'Choisir les données',
  'transfer.exportAll': 'Tout sélectionner',
  'transfer.exportNone': 'Effacer la sélection',
  'transfer.format.archive': 'Archive Taleshelf (JSON + CSV)',
  'transfer.format.spreadsheet': 'Tableur de bibliothèque (CSV)',
  'transfer.format.letterboxd': 'Letterboxd (CSV)',
  'transfer.format.simkl': 'Simkl (CSV)',
  'transfer.format.goodreads': 'Goodreads, The StoryGraph et Hardcover (CSV)',
  'transfer.hint.archive':
    'Le ZIP contient les données choisies. Films, séries avec l’historique des épisodes, listes, livres, planification et réglages se restaurent avec la source « Archive Taleshelf » ; le reste demeure archivé. Avec toutes les rubriques, c’est une copie de tes données au sens des art. 15 et 20 du RGPD. Un fichier joint indique finalités, destinataires, durée de conservation, tes droits et ce qui n’est pas inclus.',
  'transfer.hint.spreadsheet':
    'Films, séries, notes, visionnages ainsi qu’épisodes et notes de saisons (colonnes Season/Episode). Dans Taleshelf, choisissez Tableur et l’échelle 100.',
  'transfer.hint.letterboxd':
    'CSV distincts pour le journal, la liste à voir et les listes de films. Notes arrondies au demi-point. Inclut les critiques publiques sans spoilers.',
  'transfer.hint.simkl':
    'Statuts, notes et épisode le plus avancé. Le JSON conserve les épisodes individuels et les revisionnages.',
  'transfer.hint.goodreads':
    'Livres avec édition, ISBN, statut, notes et étagères. Choisissez l’import Goodreads sur The StoryGraph ou Hardcover.',
  'transfer.section.movies': 'Films',
  'transfer.section.series': 'Séries',
  'transfer.section.books': 'Livres',
  'transfer.section.lists': 'Listes et favoris',
  'transfer.section.social': 'Social et communauté',
  'transfer.section.planning': 'Planning et calendrier',
  'transfer.section.profile': 'Profil et paramètres',
  'transfer.section.support': 'Assistance et retours',
  'transfer.description.movies': 'Bibliothèque, notes, critiques et visionnages',
  'transfer.description.series': 'Séries, saisons, progression et visionnages',
  'transfer.description.books': 'Progression, éditions, critiques, listes et objectifs',
  'transfer.description.lists': 'Listes de films et séries, favoris et vues enregistrées',
  'transfer.description.social': 'Amis, abonnements, recommandations, publications et réactions',
  'transfer.description.planning': 'Séances, notes de séries, capsules et calendrier',
  'transfer.description.profile':
    'Profil, adresse e-mail, images, confidentialité, notifications, journal du compte, connexions, accès développeur, vérification et restrictions',
  'transfer.description.support': 'Vos tickets, réponses et suggestions',
};

const es: Messages = {
  'transfer.letterboxdLists': 'Listas de películas',
  'transfer.importTitle': 'Importar biblioteca',
  'transfer.exportTitle': 'Exportar datos',
  'transfer.exportLead':
    'Descarga tus datos cuando quieras: como archivo completo de Taleshelf para restaurar o como CSV para otros servicios. El archivo está disponible durante 7 días.',
  'transfer.exportFormat': 'Formato de archivo',
  'transfer.exportSections': 'Elegir datos',
  'transfer.exportAll': 'Seleccionar todo',
  'transfer.exportNone': 'Borrar selección',
  'transfer.format.archive': 'Archivo de Taleshelf (JSON + CSV)',
  'transfer.format.spreadsheet': 'Tabla de biblioteca (CSV)',
  'transfer.format.letterboxd': 'Letterboxd (CSV)',
  'transfer.format.simkl': 'Simkl (CSV)',
  'transfer.format.goodreads': 'Goodreads, The StoryGraph y Hardcover (CSV)',
  'transfer.hint.archive':
    'El ZIP contiene los datos seleccionados. Películas, series con el historial de episodios, listas, libros, planificación y ajustes se restauran con la fuente «Archivo de Taleshelf»; el resto queda archivado. Con todas las secciones es una copia de tus datos según los arts. 15 y 20 del RGPD. Un archivo adjunto indica fines, destinatarios, plazos, tus derechos y lo que no se incluye.',
  'transfer.hint.spreadsheet':
    'Películas, series, valoraciones, visionados y también episodios y puntuaciones de temporadas (columnas Season/Episode). En Taleshelf usa Tabla y escala 100.',
  'transfer.hint.letterboxd':
    'CSV separados para diario, pendientes y listas de películas. Las notas se redondean a media estrella. Incluye reseñas públicas sin spoilers.',
  'transfer.hint.simkl':
    'Estados, valoraciones y episodio más avanzado. El JSON conserva episodios individuales y repeticiones.',
  'transfer.hint.goodreads':
    'Libros con edición, ISBN, estado, puntuación y estantes. Elige la importación de Goodreads en The StoryGraph o Hardcover.',
  'transfer.section.movies': 'Películas',
  'transfer.section.series': 'Series',
  'transfer.section.books': 'Libros',
  'transfer.section.lists': 'Listas y favoritos',
  'transfer.section.social': 'Social y comunidad',
  'transfer.section.planning': 'Planificación y calendario',
  'transfer.section.profile': 'Perfil y ajustes',
  'transfer.section.support': 'Soporte y comentarios',
  'transfer.description.movies': 'Biblioteca, valoraciones, reseñas y visionados',
  'transfer.description.series': 'Series, temporadas, progreso y visionados',
  'transfer.description.books': 'Progreso, ediciones, reseñas, listas y metas',
  'transfer.description.lists': 'Listas de películas y series, favoritos y vistas guardadas',
  'transfer.description.social': 'Amistades, seguidos, recomendaciones, publicaciones y reacciones',
  'transfer.description.planning': 'Sesiones, notas de series, cápsulas y calendario',
  'transfer.description.profile':
    'Perfil, correo, imágenes, privacidad, notificaciones, registro de la cuenta, conexiones, accesos de desarrollador, verificación y restricciones',
  'transfer.description.support': 'Tus tickets, respuestas y sugerencias',
};

const it: Messages = {
  'transfer.letterboxdLists': 'Liste di film',
  'transfer.importTitle': 'Importa la libreria',
  'transfer.exportTitle': 'Esporta dati',
  'transfer.exportLead':
    'Scarica i tuoi dati quando vuoi: come archivio Taleshelf completo per il ripristino o come CSV per altri servizi. Il file resta disponibile per 7 giorni.',
  'transfer.exportFormat': 'Formato del file',
  'transfer.exportSections': 'Scegli i dati',
  'transfer.exportAll': 'Seleziona tutto',
  'transfer.exportNone': 'Azzera selezione',
  'transfer.format.archive': 'Archivio Taleshelf (JSON + CSV)',
  'transfer.format.spreadsheet': 'Tabella della libreria (CSV)',
  'transfer.format.letterboxd': 'Letterboxd (CSV)',
  'transfer.format.simkl': 'Simkl (CSV)',
  'transfer.format.goodreads': 'Goodreads, The StoryGraph e Hardcover (CSV)',
  'transfer.hint.archive':
    'Lo ZIP contiene i dati scelti. Film, serie con la cronologia degli episodi, liste, libri, pianificazione e impostazioni si ripristinano con la fonte «Archivio Taleshelf»; il resto rimane archiviato. Con tutte le sezioni è una copia dei tuoi dati ai sensi degli artt. 15 e 20 GDPR. Un file allegato indica finalità, destinatari, conservazione, i tuoi diritti e ciò che non è incluso.',
  'transfer.hint.spreadsheet':
    'Film, serie, valutazioni, visioni e inoltre episodi e voti delle stagioni (colonne Season/Episode). In Taleshelf usa Tabella e scala 100.',
  'transfer.hint.letterboxd':
    'CSV distinti per diario, lista da vedere ed elenchi di film. Voti arrotondati a mezza stella. Include recensioni pubbliche senza spoiler.',
  'transfer.hint.simkl':
    'Stati, voti ed episodio più avanzato. Il JSON conserva singoli episodi e visioni ripetute.',
  'transfer.hint.goodreads':
    'Libri con edizione, ISBN, stato, voti e scaffali. Scegli l’importazione Goodreads su The StoryGraph o Hardcover.',
  'transfer.section.movies': 'Film',
  'transfer.section.series': 'Serie TV',
  'transfer.section.books': 'Libri',
  'transfer.section.lists': 'Liste e preferiti',
  'transfer.section.social': 'Social e community',
  'transfer.section.planning': 'Pianificazione e calendario',
  'transfer.section.profile': 'Profilo e impostazioni',
  'transfer.section.support': 'Supporto e feedback',
  'transfer.description.movies': 'Libreria, voti, recensioni e visioni',
  'transfer.description.series': 'Serie, stagioni, progressi e visioni',
  'transfer.description.books': 'Progressi, edizioni, recensioni, liste e obiettivi',
  'transfer.description.lists': 'Liste di film e serie, preferiti e viste salvate',
  'transfer.description.social': 'Amici, seguiti, consigli, post e reazioni',
  'transfer.description.planning': 'Watch party, note sulle serie, capsule e calendario',
  'transfer.description.profile':
    'Profilo, indirizzo e-mail, immagini, privacy, notifiche, registro dell’account, collegamenti, accessi per sviluppatori, verifica e restrizioni',
  'transfer.description.support': 'I tuoi ticket, risposte e suggerimenti',
};

export const transferExportMessages = { de, en, fr, es, it };
