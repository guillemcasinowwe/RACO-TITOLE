/* ============================================================
   CONFIGURACIÓ — El Racó d'en Titole
   ------------------------------------------------------------
   Aquest és el fitxer que normalment tocaràs. Hi és tot:
   contrasenya, diaris (fonts), seccions, ràdio i veus de X.
   ============================================================ */

window.BARCA_CONFIG = {

  /* === ACCÉS PRIVAT ======================================
     Contrasenya per entrar. Canvia-la per la que vulguis.
     Per treure-la del tot: requireLogin: false              */
  requireLogin: false,
  password: "titole",

  /* === IDENTITAT ========================================= */
  siteTitle: "El Racó d'en Titole",
  siteSubtitle: "Tota l'actualitat del FC Barcelona i el seu entorn",

  /* === SALUTACIÓ EN ENTRAR =============================== */
  greetingEnabled: true,
  greetingName: "Titole",
  greetingMotto: "Visca el Barça i visca Catalunya!",

  /* === CINTA D'ÚLTIMA HORA (a dalt) ===================== */
  tickerEnabled: true,

  /* === WIDGET DE PARTITS (a la barra esquerra) ==========
     Dades de TheSportsDB. teamId del FC Barcelona = 133739. */
  matchWidget: { enabled: true, teamId: "133739", teamName: "Barça" },

  /* === EL CHIRINGUITO ===================================
     Mur de vídeos (YouTube Shorts del canal) + piulades de X.
     channelId = canal de YouTube d'El Chiringuito de Jugones. */
  chiringuito: { enabled: true, channelId: "UCS6Y-E3Rwm3XXOfSi4RDnBQ", xUser: "elchiringuitotv" },

  /* === ACTUALITZACIÓ AUTOMÀTICA =========================
     La web es refresca sola cada 'autoRefreshMinutes' i quan
     tornes a la pestanya. Les notícies més noves, a dalt.    */
  cacheMinutes: 5,
  autoRefreshMinutes: 5,
  maxAgeDays: 7,           // descarta notícies més velles d'aquests dies
  lang: "ca",
  region: "ES",

  /* === DIARIS / FONTS ====================================
     Aquests feeds (amb foto) alimenten les seccions del primer
     equip. 'filter:true' = conserva només el relacionat amb el
     Barça (útil en diaris generalistes).                     */
  sources: [
    { name: "Mundo Deportivo", url: "https://www.mundodeportivo.com/rss/futbol/fc-barcelona.xml", filter: false      },
    { name: "SPORT",           q:   '("FC Barcelona" OR Barça) site:sport.es',                    filter: false      },
    { name: "Marca",           url: "https://www.marca.com/rss/futbol/barcelona.xml",              filter: false      },
    { name: "El Periódico",    url: "https://www.elperiodico.com/es/rss/barca/rss.xml",            filter: false      },
    { name: "La Vanguardia",   url: "https://www.lavanguardia.com/rss/deportes.xml",               filter: "futbol"   },
    { name: "Diari ARA",       url: "https://www.ara.cat/rss/esports",                             filter: "futbol"   }
  ],

  /* Repartiment a la portada: com a màxim 'maxPerSource' notícies seguides
     del mateix diari, perquè cap diari ompli tota la pàgina.              */
  maxRunPerSource: 2,

  /* === SECCIONS (prestatgeries) =========================
     'match'  = paraules clau per filtrar els diaris.
     'query'  = cerca extra a Google Notícies (amplia).
     'feeds'  = diaris propis d'aquesta secció (p. ex. bàsquet).
     'divider'= separador visual amb 'label'.                 */
  sections: [
    /* --- PRINCIPAL: primer equip + club/institució --- */
    { id: "portada",   name: "Portada",        icon: "home" },
    { id: "mundial",   name: "Mundial",        icon: "globe",
      boost: ["espanya","españa","selecció","seleccion","selección","spain","la roja","yamal","lamine","morata","de la fuente","cucurella","rodri","nico williams","oyarzabal"],
      feeds: [
        { name: "Mundo Deportivo", url: "https://www.mundodeportivo.com/rss/futbol/mundial.xml", filter: false },
        { name: "Marca",           url: "https://www.marca.com/rss/futbol/mundial.xml",           filter: false },
        { name: "SPORT",           url: "https://www.sport.es/es/rss/futbol-internacional/rss.xml", filter: false }
      ],
      query: '(Mundial 2026 OR "Copa del Mundo 2026" OR "World Cup 2026" OR Mundial) (futbol OR fútbol OR selecció OR selección OR FIFA OR Yamal)' },
    { id: "club",      name: "Club i institució", icon: "institution",
      match: ["laporta","deco","junta","directiva","presiden","soci","socis","economia","econòmic","econom","espai barça","camp nou","abonament","abono","assemblea","patrocini","pressupost","fair play"],
      query: '("Joan Laporta" OR "junta directiva" OR "Espai Barça" OR socis OR economia) (Barça OR Barcelona)' },

    { divider: true, label: "Primer equip" },
    { id: "fichajes",  name: "Fitxatges",       icon: "swap",
      match: ["fitxatg","fichaj","mercado","mercat","traspàs","traspaso","renovaci","fichar","fitxar","oferta","clàusula","clausula","refuerzo","reforç","acord","acuerdo","negociaci"],
      query: '("FC Barcelona" OR Barça) (fitxatge OR fichaje OR mercat OR traspàs OR renovació)' },
    { id: "laliga",    name: "LaLiga",          icon: "trophy", match: ["liga","lliga","laliga"] },
    { id: "champions", name: "Champions",       icon: "star",  match: ["champions","lliga de campions","liga de campeones","europa"],
      query: '"FC Barcelona" (Champions OR "Lliga de Campions")' },
    { id: "plantilla", name: "Plantilla",       icon: "shirt",
      match: ["lamine","yamal","pedri","lewandowski","raphinha","cubarsí","cubarsi","ter stegen","olmo","gavi","de jong","koundé","kounde","balde","araújo","araujo","casadó","casado","ferran","christensen","szczesny","joan garcía","joan garcia"] },
    { id: "flick",     name: "Hansi Flick",     icon: "clipboard", match: ["flick"],
      query: '("Hansi Flick" OR Flick) (Barça OR Barcelona)' },
    { id: "leyendas",  name: "Llegendes",       icon: "medal",  match: ["messi","xavi","guardiola","iniesta","puyol","ronaldinho"],
      query: '(Messi OR Xavi OR Guardiola OR Iniesta OR Puyol) (Barça OR Barcelona)' },

    { divider: true, label: "Seccions del club" },
    { id: "femeni",    name: "Femení",          icon: "venus",  match: ["femen","femení","aitana","alexia","putellas","graham","paredes"],
      query: '("Barça femení" OR "FC Barcelona femenino" OR "Barça femenino")' },
    { id: "basquet",   name: "Bàsquet",         icon: "ball",
      feeds: [ { name: "MD Bàsquet", url: "https://www.mundodeportivo.com/rss/baloncesto.xml", filter: "barca" } ],
      query: '(Barça OR Barcelona) bàsquet' },
    { id: "esports",   name: "Altres esports",  icon: "rings",
      query: '(Barça OR Barcelona) (handbol OR futsal OR "hoquei patins" OR balonmano OR "fútbol sala")' },
    { id: "masia",     name: "La Masia",        icon: "house",  match: ["masia","masía","cantera","planter","juvenil","atlètic","atletic","filial"],
      query: '("La Masia" OR planter OR "Barça Atlètic") (Barça OR Barcelona)' }
  ],

  /* === RÀDIO I PODCASTS CULERS ===========================
     'stream' (opcional) = àudio en directe dins la web.
     'link'   = pàgina oficial per escoltar / programes.     */
  radio: [
    { name: "Què t'hi jugues!", station: "Cadena SER", desc: "El programa del Barça de la SER, amb Lluís Flaquer i companyia.",
      schedule: "DL-DV nit", site: "cadenaser.com",
      link: "https://cadenaser.com/programa/que_t_hi_jugues/" },
    { name: "Primer Toc", station: "RAC1", desc: "L'espai d'esports de RAC1, molt centrat en el Barça.",
      schedule: "DL-DV 15:00", site: "rac1.cat",
      link: "https://www.rac1.cat/programes/primer-toc" },
    { name: "Tu diràs", station: "RAC1", desc: "Les nits d'esport i Barça a RAC1.",
      schedule: "Nits", site: "rac1.cat",
      link: "https://www.rac1.cat/programes/tu-diras" },
    { name: "Jijantes FC", station: "Gerard Romero (YouTube/Twitch)", desc: "Directes, fitxatges i última hora del Barça de Gerard Romero.",
      schedule: "Directes diaris", site: "youtube.com",
      link: "https://www.youtube.com/@JijantesFC" },
    { name: "El Larguero", station: "Cadena SER", desc: "El clàssic late de l'esport espanyol.",
      schedule: "DL-DV 23:30", site: "cadenaser.com",
      link: "https://cadenaser.com/programa/el_larguero/",
      stream: "https://playerservices.streamtheworld.com/api/livestream-redirect/CADENASER.mp3" },
    { name: "El Partidazo de COPE", station: "COPE", desc: "Esport nocturn amb tota l'anàlisi del dia.",
      schedule: "DL-DV 23:30", site: "cope.es",
      link: "https://www.cope.es/programas/el-partidazo-de-cope" },
    { name: "Tiempo de Juego", station: "COPE", desc: "El futbol del cap de setmana, partit a partit.",
      schedule: "Caps de setmana", site: "cope.es",
      link: "https://www.cope.es/programas/tiempo-de-juego" },
    { name: "La Sotana", station: "Podcast", desc: "Humor i actualitat culer en format podcast.",
      schedule: "Setmanal", site: "youtube.com",
      link: "https://www.youtube.com/@lasotana" }
  ],

  /* === VEUS FIABLES (Twitter / X) ========================
     Comptes de periodistes i mitjans de confiança del Barça. */
  voices: [
    { user: "gerardromero",   name: "Gerard Romero" },
    { user: "sique_rodriguez",name: "Sique Rodríguez" },
    { user: "lluis_mascaro",  name: "Lluís Mascaró" },
    { user: "MatteoMoretto",  name: "Matteo Moretto" },
    { user: "FabrizioRomano", name: "Fabrizio Romano" },
    { user: "mundodeportivo", name: "Mundo Deportivo" },
    { user: "sport",          name: "Diari SPORT" },
    { user: "JijantesFC",     name: "Jijantes FC" }
  ]
};
