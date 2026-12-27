/** Anime and manga lists from AniList and MyAnimeList. */
const de = {
  'transfer.sourceFormat.anilist': 'Anime & Manga · JSON',
  'transfer.sourceFormat.myanimelist': 'Anime & Manga · XML',
  'transfer.guide.anilist.1': 'Öffne {link} und melde dich an.',
  'transfer.guide.anilist.2': 'Lade dort unter „GDPR Data Download“ deine Daten als JSON herunter.',
  'transfer.guide.anilist.3':
    'Wähle die Datei hier aus. Sie enthält auch E-Mail-Adresse, Nachrichten und Aktivität: Dein Browser liest nur die Listen heraus, der Rest wird nicht hochgeladen.',
  'transfer.guide.myanimelist.1':
    'Öffne {link} und exportiere die Anime-Liste. Für Manga exportierst du dort noch einmal die Manga-Liste.',
  'transfer.guide.myanimelist.2':
    'Wähle die Datei hier so aus, wie sie heruntergeladen wurde (.xml.gz). Entpackt als .xml geht sie auch.',
  'transfer.fileHintAnilist':
    'Status, Bewertungen, gesehene Folgen, Beginn und Ende, Wiederholungen, Notizen, eigene Listen und Favoriten. Staffeln, die dort eigene Einträge sind, werden zu einer Serie zusammengefasst. Als privat markierte Einträge bleiben privat.',
  'transfer.fileHintMyanimelist':
    'Status, Bewertungen, gesehene Folgen, Beginn und Ende und Wiederholungen; Kommentare und Tags als private Notiz. Staffeln, die dort eigene Einträge sind, werden zu einer Serie zusammengefasst.',
  'transfer.lists.content': 'Was möchtest du importieren?',
  'transfer.lists.anime': 'Anime',
  'transfer.lists.manga': 'Manga',
  'transfer.lists.animeText': 'Filme und Serien',
  'transfer.lists.mangaText': 'Als Bücher, nur teilweise',
  'transfer.lists.entries': '{count} Eintrag|{count} Einträge',
  'transfer.lists.missing': 'Nicht in dieser Datei',
  'transfer.lists.mangaHint':
    'Taleshelf führt einzelne Bände, {name} ganze Reihen. Deshalb steht Band 1 für die Reihe, und wie weit du bist, kommt in deine private Notiz. Bekannte japanische Reihen werden oft gefunden, Webtoons und Manhwa kaum, weil es sie selten als Buch gibt. Was fehlt, überspringst du in der Vorschau.',
  'transfer.lists.dropHintAnilist': 'JSON von AniList',
  'transfer.lists.dropHintMyanimelist': 'XML oder XML.GZ von MyAnimeList',
  'transfer.lists.wrongAnilist':
    'Das ist kein Datenexport von AniList. Bitte die JSON-Datei aus „GDPR Data Download“ auswählen.',
  'transfer.lists.wrongMyanimelist':
    'Das ist kein Listenexport von MyAnimeList. Bitte die Datei .xml.gz oder .xml auswählen.',
  'transfer.lists.empty': 'In dieser Datei stehen keine Einträge.',
  'transfer.lists.size': 'Die Datei ist zu groß.',
  'transfer.lists.reading': 'Datei wird gelesen',
  'transfer.lists.rewatches': 'einmal wiederholt|{count}-mal wiederholt',
};
type Messages = Record<keyof typeof de, string>;
const en: Messages = {
  'transfer.sourceFormat.anilist': 'Anime & manga · JSON',
  'transfer.sourceFormat.myanimelist': 'Anime & manga · XML',
  'transfer.guide.anilist.1': 'Open {link} and sign in.',
  'transfer.guide.anilist.2': 'Download your data as JSON there under “GDPR Data Download”.',
  'transfer.guide.anilist.3':
    'Choose the file here. It also contains your e-mail address, messages and activity: your browser only reads the lists, the rest is not uploaded.',
  'transfer.guide.myanimelist.1':
    'Open {link} and export the anime list. For manga, export the manga list there as well.',
  'transfer.guide.myanimelist.2':
    'Choose the file here as it was downloaded (.xml.gz). Unpacked as .xml works too.',
  'transfer.fileHintAnilist':
    'Status, ratings, watched episodes, start and end, rewatches, notes, custom lists and favorites. Seasons that are separate entries there are combined into one show. Entries marked as private stay private.',
  'transfer.fileHintMyanimelist':
    'Status, ratings, watched episodes, start and end, and rewatches; comments and tags as a private note. Seasons that are separate entries there are combined into one show.',
  'transfer.lists.content': 'What would you like to import?',
  'transfer.lists.anime': 'Anime',
  'transfer.lists.manga': 'Manga',
  'transfer.lists.animeText': 'Films and shows',
  'transfer.lists.mangaText': 'As books, only in part',
  'transfer.lists.entries': '{count} entry|{count} entries',
  'transfer.lists.missing': 'Not in this file',
  'transfer.lists.mangaHint':
    'Taleshelf lists single volumes, {name} whole series. Volume 1 therefore stands for the series, and how far you are goes into your private note. Well-known Japanese series are often found, webtoons and manhwa hardly ever, as they rarely exist as books. Skip what is missing in the preview.',
  'transfer.lists.dropHintAnilist': 'JSON from AniList',
  'transfer.lists.dropHintMyanimelist': 'XML or XML.GZ from MyAnimeList',
  'transfer.lists.wrongAnilist':
    'This is not a data export from AniList. Please choose the JSON file from “GDPR Data Download”.',
  'transfer.lists.wrongMyanimelist':
    'This is not a list export from MyAnimeList. Please choose the .xml.gz or .xml file.',
  'transfer.lists.empty': 'There are no entries in this file.',
  'transfer.lists.size': 'The file is too large.',
  'transfer.lists.reading': 'Reading file',
  'transfer.lists.rewatches': 'rewatched once|rewatched {count} times',
};
const fr: Messages = {
  'transfer.sourceFormat.anilist': 'Animés et mangas · JSON',
  'transfer.sourceFormat.myanimelist': 'Animés et mangas · XML',
  'transfer.guide.anilist.1': 'Ouvre {link} et connecte-toi.',
  'transfer.guide.anilist.2': 'Télécharge tes données en JSON sous « GDPR Data Download ».',
  'transfer.guide.anilist.3':
    'Choisis le fichier ici. Il contient aussi ton adresse e-mail, tes messages et ton activité : ton navigateur n’en lit que les listes, le reste n’est pas envoyé.',
  'transfer.guide.myanimelist.1':
    'Ouvre {link} et exporte la liste d’animés. Pour les mangas, exporte aussi la liste de mangas.',
  'transfer.guide.myanimelist.2':
    'Choisis le fichier tel qu’il a été téléchargé (.xml.gz). Décompressé en .xml, il convient aussi.',
  'transfer.fileHintAnilist':
    'Statuts, notes, épisodes vus, début et fin, revisionnages, remarques, listes personnelles et favoris. Les saisons qui y sont des entrées séparées sont réunies en une série. Les entrées marquées comme privées le restent.',
  'transfer.fileHintMyanimelist':
    'Statuts, notes, épisodes vus, début et fin et revisionnages ; commentaires et tags en note privée. Les saisons qui y sont des entrées séparées sont réunies en une série.',
  'transfer.lists.content': 'Que veux-tu importer ?',
  'transfer.lists.anime': 'Animés',
  'transfer.lists.manga': 'Mangas',
  'transfer.lists.animeText': 'Films et séries',
  'transfer.lists.mangaText': 'Comme livres, en partie seulement',
  'transfer.lists.entries': '{count} entrée|{count} entrées',
  'transfer.lists.missing': 'Absent de ce fichier',
  'transfer.lists.mangaHint':
    'Taleshelf répertorie des tomes, {name} des séries entières. Le tome 1 représente donc la série, et ta progression va dans ta note privée. Les séries japonaises connues sont souvent trouvées, les webtoons et manhwas presque jamais, car ils existent rarement en livre. Ignore ce qui manque dans l’aperçu.',
  'transfer.lists.dropHintAnilist': 'JSON d’AniList',
  'transfer.lists.dropHintMyanimelist': 'XML ou XML.GZ de MyAnimeList',
  'transfer.lists.wrongAnilist':
    'Ce n’est pas un export de données AniList. Choisis le fichier JSON de « GDPR Data Download ».',
  'transfer.lists.wrongMyanimelist':
    'Ce n’est pas un export de liste MyAnimeList. Choisis le fichier .xml.gz ou .xml.',
  'transfer.lists.empty': 'Ce fichier ne contient aucune entrée.',
  'transfer.lists.size': 'Le fichier est trop volumineux.',
  'transfer.lists.reading': 'Lecture du fichier',
  'transfer.lists.rewatches': 'revu une fois|revu {count} fois',
};
const es: Messages = {
  'transfer.sourceFormat.anilist': 'Anime y manga · JSON',
  'transfer.sourceFormat.myanimelist': 'Anime y manga · XML',
  'transfer.guide.anilist.1': 'Abre {link} e inicia sesión.',
  'transfer.guide.anilist.2': 'Descarga allí tus datos en JSON en «GDPR Data Download».',
  'transfer.guide.anilist.3':
    'Elige aquí el archivo. También contiene tu correo, mensajes y actividad: tu navegador solo lee las listas, el resto no se sube.',
  'transfer.guide.myanimelist.1':
    'Abre {link} y exporta la lista de anime. Para el manga, exporta también la lista de manga.',
  'transfer.guide.myanimelist.2':
    'Elige aquí el archivo tal como se descargó (.xml.gz). Descomprimido como .xml también sirve.',
  'transfer.fileHintAnilist':
    'Estados, valoraciones, episodios vistos, inicio y fin, repeticiones, notas, listas propias y favoritos. Las temporadas que allí son entradas separadas se unen en una serie. Las entradas marcadas como privadas siguen siendo privadas.',
  'transfer.fileHintMyanimelist':
    'Estados, valoraciones, episodios vistos, inicio y fin y repeticiones; comentarios y etiquetas como nota privada. Las temporadas que allí son entradas separadas se unen en una serie.',
  'transfer.lists.content': '¿Qué quieres importar?',
  'transfer.lists.anime': 'Anime',
  'transfer.lists.manga': 'Manga',
  'transfer.lists.animeText': 'Películas y series',
  'transfer.lists.mangaText': 'Como libros, solo en parte',
  'transfer.lists.entries': '{count} entrada|{count} entradas',
  'transfer.lists.missing': 'No está en este archivo',
  'transfer.lists.mangaHint':
    'Taleshelf reúne tomos sueltos y {name} series completas. Por eso el tomo 1 representa la serie, y tu progreso va a tu nota privada. Las series japonesas conocidas suelen encontrarse; los webtoons y manhwas casi nunca, porque rara vez existen como libro. Omite lo que falte en la vista previa.',
  'transfer.lists.dropHintAnilist': 'JSON de AniList',
  'transfer.lists.dropHintMyanimelist': 'XML o XML.GZ de MyAnimeList',
  'transfer.lists.wrongAnilist':
    'No es una exportación de datos de AniList. Elige el archivo JSON de «GDPR Data Download».',
  'transfer.lists.wrongMyanimelist':
    'No es una exportación de lista de MyAnimeList. Elige el archivo .xml.gz o .xml.',
  'transfer.lists.empty': 'Este archivo no contiene entradas.',
  'transfer.lists.size': 'El archivo es demasiado grande.',
  'transfer.lists.reading': 'Leyendo el archivo',
  'transfer.lists.rewatches': 'repetida una vez|repetida {count} veces',
};
const it: Messages = {
  'transfer.sourceFormat.anilist': 'Anime e manga · JSON',
  'transfer.sourceFormat.myanimelist': 'Anime e manga · XML',
  'transfer.guide.anilist.1': 'Apri {link} e accedi.',
  'transfer.guide.anilist.2': 'Scarica lì i tuoi dati in JSON alla voce “GDPR Data Download”.',
  'transfer.guide.anilist.3':
    'Scegli il file qui. Contiene anche indirizzo e-mail, messaggi e attività: il tuo browser legge solo le liste, il resto non viene caricato.',
  'transfer.guide.myanimelist.1':
    'Apri {link} ed esporta la lista anime. Per i manga esporta anche la lista manga.',
  'transfer.guide.myanimelist.2':
    'Scegli il file così come è stato scaricato (.xml.gz). Va bene anche estratto come .xml.',
  'transfer.fileHintAnilist':
    'Stati, voti, episodi visti, inizio e fine, nuove visioni, note, liste personali e preferiti. Le stagioni che lì sono voci separate vengono riunite in una serie. Le voci segnate come private restano private.',
  'transfer.fileHintMyanimelist':
    'Stati, voti, episodi visti, inizio e fine e nuove visioni; commenti e tag come nota privata. Le stagioni che lì sono voci separate vengono riunite in una serie.',
  'transfer.lists.content': 'Che cosa vuoi importare?',
  'transfer.lists.anime': 'Anime',
  'transfer.lists.manga': 'Manga',
  'transfer.lists.animeText': 'Film e serie',
  'transfer.lists.mangaText': 'Come libri, solo in parte',
  'transfer.lists.entries': '{count} voce|{count} voci',
  'transfer.lists.missing': 'Non in questo file',
  'transfer.lists.mangaHint':
    'Taleshelf elenca singoli volumi, {name} intere serie. Il volume 1 rappresenta quindi la serie e i tuoi progressi finiscono nella nota privata. Le serie giapponesi note si trovano spesso, webtoon e manhwa quasi mai, perché raramente esistono come libro. Salta ciò che manca nell’anteprima.',
  'transfer.lists.dropHintAnilist': 'JSON di AniList',
  'transfer.lists.dropHintMyanimelist': 'XML o XML.GZ di MyAnimeList',
  'transfer.lists.wrongAnilist':
    'Non è un’esportazione dei dati di AniList. Scegli il file JSON di “GDPR Data Download”.',
  'transfer.lists.wrongMyanimelist':
    'Non è un’esportazione della lista di MyAnimeList. Scegli il file .xml.gz o .xml.',
  'transfer.lists.empty': 'Questo file non contiene voci.',
  'transfer.lists.size': 'Il file è troppo grande.',
  'transfer.lists.reading': 'Lettura del file',
  'transfer.lists.rewatches': 'rivista una volta|rivista {count} volte',
};
export const transferListMessages = { de, en, fr, es, it };
