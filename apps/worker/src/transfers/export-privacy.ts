import { isLocale, type Locale } from '@taleshelf/contracts';

/**
 * What a copy of the data has to say beyond the data itself (Art. 15 GDPR): what is inside, what is
 * not and why, who receives it, how long it is kept and which rights there are. Short on purpose;
 * the privacy policy (/privacy) stays the full and binding text.
 */
const texts: Record<Locale, { name: string; text: string }> = {
  de: {
    name: 'DATENSCHUTZ.txt',
    text: `Deine Daten bei Taleshelf

In diesem Archiv
- taleshelf.json enthält die Bereiche, die du ausgewählt hast. Für eine vollständige Kopie wähle beim Export alle Bereiche.
- Der Bereich „Profil & Einstellungen“ enthält Profil, E-Mail-Adresse, Bilder, Benachrichtigungen, Aktivitätsprotokoll des Kontos, Verbindungen zu anderen Diensten, Entwicklerzugänge, Verifizierungsanträge sowie Verwarnungen und Sperren mit Begründung.

Nicht in diesem Archiv
- Passwort, zweiter Faktor, Passkeys und Anmeldesitzungen. Sie liegen beim Anmeldedienst (Keycloak); dein Passwort ist dort nur als Hash gespeichert. Du verwaltest sie unter Einstellungen > Konto.
- Zugangsschlüssel, Einladungslinks und deren Prüfwerte. In falschen Händen gäben sie Zugriff auf dein Konto.
- Interne Notizen des Teams und die Namen der Personen, die entschieden haben, denn sie betreffen auch andere. Eine Auskunft dazu kannst du beim Support anfragen.
- Dateianhänge von Supportanfragen: Du kannst sie in der jeweiligen Anfrage herunterladen.
- Technische Zwischenstände, etwa vorberechnete Statistiken und Abgleichsstände. Sie entstehen aus den enthaltenen Daten.

Wozu und auf welcher Grundlage
Taleshelf verarbeitet diese Daten, um dir dein Konto und die genutzten Funktionen bereitzustellen (Art. 6 Abs. 1 lit. b DSGVO). Sicherheit und Moderation beruhen auf berechtigtem Interesse (lit. f), freiwillige Funktionen wie Benachrichtigungen per E-Mail auf deiner Einwilligung (lit. a). Es gibt keine Werbung und keine automatisierten Entscheidungen mit rechtlicher Wirkung.

Woher die Daten kommen
Von dir selbst, aus Importen und Verbindungen, die du gestartet hast, und von Mitgliedern, die mit dir zu tun haben (etwa Einladungen, Empfehlungen oder Moderation).

Wer sie erhält
Der Hosting-Anbieter und der Versanddienst für E-Mails im Auftrag, verbundene Dienste und Apps nur nach deiner Freigabe und andere Mitglieder nach deinen Einstellungen zur Sichtbarkeit. Namen und Orte stehen in der Datenschutzerklärung.

Wie lange
Bis du Inhalte oder dein Konto löschst. Gelesene Benachrichtigungen 90 Tage, abgeschlossene Supportanfragen 180 Tage, Übertragungen wie dieser Export 7 Tage.

Deine Rechte
Auskunft, Berichtigung, Löschung, Einschränkung, Übertragbarkeit, Widerspruch und Widerruf von Einwilligungen (Art. 15 bis 21 und 7 DSGVO) sowie Beschwerde bei einer Datenschutz-Aufsichtsbehörde (Art. 77 DSGVO).

Die vollständige Erklärung mit Kontakt steht in Taleshelf unter „Datenschutz“ (/privacy). Bewahre dieses Archiv sicher auf.
`,
  },
  en: {
    name: 'PRIVACY.txt',
    text: `Your data at Taleshelf

In this archive
- taleshelf.json contains the sections you selected. For a complete copy, select all sections when exporting.
- The section "Profile & settings" contains your profile, e-mail address, images, notifications, the activity log of your account, connections to other services, developer access, verification requests, and warnings and restrictions with their reason.

Not in this archive
- Password, second factor, passkeys and sign-in sessions. They are kept by the identity service (Keycloak), your password only as a hash. You manage them under Settings > Account.
- Access keys, invitation links and their check values. In the wrong hands they would give access to your account.
- Internal notes of the team and the names of the people who decided, as they concern others too. You can ask support for information about them.
- File attachments of support requests: you can download them in the request itself.
- Technical intermediate states such as precomputed statistics and sync positions. They derive from the data included here.

Why and on what basis
Taleshelf processes this data to provide your account and the features you use (Art. 6(1)(b) GDPR). Security and moderation rest on legitimate interests (point (f)), optional features such as notifications by e-mail on your consent (point (a)). There are no ads and no automated decisions with legal effect.

Where the data comes from
From you, from imports and connections you started, and from members who deal with you (such as invitations, recommendations or moderation).

Who receives it
The hosting provider and the e-mail delivery service on our behalf, connected services and apps only after you allow it, and other members according to your visibility settings. The privacy policy lists names and places.

How long
Until you delete content or your account. Read notifications 90 days, closed support requests 180 days, transfers such as this export 7 days.

Your rights
Access, rectification, erasure, restriction, portability, objection and withdrawal of consent (Art. 15 to 21 and 7 GDPR), and a complaint to a data protection authority (Art. 77 GDPR).

The full policy with contact details is on Taleshelf under "Privacy" (/privacy). Keep this archive in a safe place.
`,
  },
  fr: {
    name: 'CONFIDENTIALITE.txt',
    text: `Tes données chez Taleshelf

Dans cette archive
- taleshelf.json contient les rubriques que tu as choisies. Pour une copie complète, sélectionne toutes les rubriques lors de l’export.
- La rubrique « Profil et paramètres » contient ton profil, ton adresse e-mail, tes images, tes notifications, le journal d’activité du compte, les connexions à d’autres services, les accès développeur, les demandes de vérification ainsi que les avertissements et restrictions avec leur motif.

Pas dans cette archive
- Mot de passe, second facteur, clés d’accès et sessions. Ils sont gérés par le service d’identité (Keycloak), qui ne conserve ton mot de passe que sous forme de hachage. Tu les gères dans Paramètres > Compte.
- Clés d’accès, liens d’invitation et leurs valeurs de contrôle. Entre de mauvaises mains, ils donneraient accès à ton compte.
- Notes internes de l’équipe et noms des personnes ayant décidé, car ils concernent aussi d’autres personnes. Tu peux demander des informations au support.
- Pièces jointes des demandes de support : tu peux les télécharger dans la demande concernée.
- États techniques intermédiaires, comme les statistiques précalculées et les positions de synchronisation. Ils découlent des données présentes ici.

Pourquoi et sur quelle base
Taleshelf traite ces données pour fournir ton compte et les fonctions que tu utilises (art. 6, par. 1, point b du RGPD). La sécurité et la modération reposent sur l’intérêt légitime (point f), les fonctions facultatives comme les notifications par e-mail sur ton consentement (point a). Il n’y a ni publicité ni décision automatisée produisant des effets juridiques.

D’où viennent les données
De toi, des imports et connexions que tu as lancés, et des membres en relation avec toi (par exemple invitations, recommandations ou modération).

Qui les reçoit
L’hébergeur et le service d’envoi d’e-mails pour notre compte, les services et applications connectés uniquement avec ton accord, et les autres membres selon tes réglages de visibilité. Les noms et lieux figurent dans la politique de confidentialité.

Combien de temps
Jusqu’à ce que tu supprimes des contenus ou ton compte. Notifications lues : 90 jours, demandes de support closes : 180 jours, transferts comme cet export : 7 jours.

Tes droits
Accès, rectification, effacement, limitation, portabilité, opposition et retrait du consentement (art. 15 à 21 et 7 du RGPD), ainsi que réclamation auprès d’une autorité de protection des données (art. 77 du RGPD).

La politique complète avec les coordonnées se trouve sur Taleshelf sous « Confidentialité » (/privacy). Garde cette archive en lieu sûr.
`,
  },
  es: {
    name: 'PRIVACIDAD.txt',
    text: `Tus datos en Taleshelf

En este archivo
- taleshelf.json contiene las secciones que has elegido. Para una copia completa, selecciona todas las secciones al exportar.
- La sección «Perfil y ajustes» contiene tu perfil, tu correo electrónico, imágenes, notificaciones, el registro de actividad de la cuenta, conexiones con otros servicios, accesos de desarrollador, solicitudes de verificación y advertencias y restricciones con su motivo.

No está en este archivo
- Contraseña, segundo factor, claves de acceso y sesiones. Los guarda el servicio de identidad (Keycloak); tu contraseña, solo como hash. Los gestionas en Ajustes > Cuenta.
- Claves de acceso, enlaces de invitación y sus valores de comprobación. En malas manos darían acceso a tu cuenta.
- Notas internas del equipo y nombres de quienes decidieron, porque también afectan a otras personas. Puedes pedir información al soporte.
- Archivos adjuntos de solicitudes de soporte: puedes descargarlos en la propia solicitud.
- Estados técnicos intermedios, como estadísticas precalculadas y posiciones de sincronización. Se derivan de los datos incluidos aquí.

Para qué y con qué base
Taleshelf trata estos datos para ofrecerte tu cuenta y las funciones que usas (art. 6.1.b del RGPD). La seguridad y la moderación se basan en el interés legítimo (letra f); las funciones opcionales, como los avisos por correo, en tu consentimiento (letra a). No hay publicidad ni decisiones automatizadas con efectos jurídicos.

De dónde vienen los datos
De ti, de importaciones y conexiones que has iniciado y de miembros que tienen relación contigo (por ejemplo, invitaciones, recomendaciones o moderación).

Quién los recibe
El proveedor de alojamiento y el servicio de envío de correos por encargo nuestro, los servicios y aplicaciones conectados solo si lo autorizas, y otros miembros según tus ajustes de visibilidad. Los nombres y lugares figuran en la política de privacidad.

Cuánto tiempo
Hasta que borres contenidos o tu cuenta. Notificaciones leídas: 90 días; solicitudes de soporte cerradas: 180 días; transferencias como esta exportación: 7 días.

Tus derechos
Acceso, rectificación, supresión, limitación, portabilidad, oposición y retirada del consentimiento (arts. 15 a 21 y 7 del RGPD), y reclamación ante una autoridad de protección de datos (art. 77 del RGPD).

La política completa con los datos de contacto está en Taleshelf, en «Privacidad» (/privacy). Guarda este archivo en un lugar seguro.
`,
  },
  it: {
    name: 'PRIVACY.txt',
    text: `I tuoi dati su Taleshelf

In questo archivio
- taleshelf.json contiene le sezioni che hai scelto. Per una copia completa, seleziona tutte le sezioni durante l’esportazione.
- La sezione “Profilo e impostazioni” contiene profilo, indirizzo e-mail, immagini, notifiche, registro delle attività dell’account, collegamenti ad altri servizi, accessi per sviluppatori, richieste di verifica e avvertimenti e restrizioni con la motivazione.

Non in questo archivio
- Password, secondo fattore, passkey e sessioni. Li conserva il servizio di identità (Keycloak); la password solo come hash. Li gestisci in Impostazioni > Account.
- Chiavi di accesso, link di invito e relativi valori di controllo. Nelle mani sbagliate darebbero accesso al tuo account.
- Note interne del team e nomi di chi ha deciso, perché riguardano anche altre persone. Puoi chiedere informazioni all’assistenza.
- Allegati delle richieste di assistenza: puoi scaricarli nella richiesta stessa.
- Stati tecnici intermedi, come statistiche precalcolate e posizioni di sincronizzazione. Derivano dai dati inclusi qui.

Perché e su quale base
Taleshelf tratta questi dati per fornirti l’account e le funzioni che usi (art. 6, par. 1, lett. b GDPR). Sicurezza e moderazione si basano sul legittimo interesse (lett. f), le funzioni facoltative come le notifiche via e-mail sul tuo consenso (lett. a). Non ci sono pubblicità né decisioni automatizzate con effetti giuridici.

Da dove vengono i dati
Da te, da importazioni e collegamenti che hai avviato e da membri che hanno a che fare con te (ad esempio inviti, consigli o moderazione).

Chi li riceve
Il fornitore di hosting e il servizio di invio e-mail per nostro conto, i servizi e le app collegati solo con il tuo consenso e altri membri secondo le tue impostazioni di visibilità. Nomi e luoghi sono indicati nell’informativa sulla privacy.

Per quanto tempo
Finché non elimini i contenuti o l’account. Notifiche lette 90 giorni, richieste di assistenza chiuse 180 giorni, trasferimenti come questa esportazione 7 giorni.

I tuoi diritti
Accesso, rettifica, cancellazione, limitazione, portabilità, opposizione e revoca del consenso (artt. da 15 a 21 e 7 GDPR), oltre al reclamo a un’autorità di protezione dei dati (art. 77 GDPR).

L’informativa completa con i contatti si trova su Taleshelf alla voce “Privacy” (/privacy). Conserva questo archivio in un luogo sicuro.
`,
  },
};

export function privacyNote(locale: unknown) {
  return texts[isLocale(locale) ? locale : 'en'];
}
