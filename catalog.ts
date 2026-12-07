import type { Language } from '@/types/types';

export const posterUrl = (seed: string) => `https://picsum.photos/seed/${seed}/600/900`;
export const backdropUrl = (seed: string) => `https://picsum.photos/seed/${seed}/1600/900`;
export const wideUrl = (seed: string) => `https://picsum.photos/seed/${seed}/900/600`;

export type Localized = Record<Language, string>;

export interface Country {
  code: string;
  name: Localized;
  flag: string;
}

export interface Bouquet {
  id: string;
  name: Localized;
  adult?: boolean;
}

export interface Channel {
  id: string;
  name: string;
  countryCode: string;
  bouquetIds: string[];
  quality: 'SD' | 'HD' | 'FHD' | '4K';
  number: number;
  hue: number;
}

export interface Film {
  id: string;
  title: Localized;
  year: number;
  duration: number;
  rating: number;
  genreIds: string[];
  synopsis: Localized;
  director: string;
  cast: string[];
  poster: string;
  backdrop: string;
  hue: number;
}

export interface Episode {
  id: string;
  number: number;
  title: Localized;
  duration: number;
}

export interface Season {
  number: number;
  episodes: Episode[];
}

export interface Series {
  id: string;
  title: Localized;
  year: number;
  rating: number;
  genreIds: string[];
  synopsis: Localized;
  creator: string;
  cast: string[];
  poster: string;
  backdrop: string;
  hue: number;
  seasons: Season[];
}

export interface Match {
  id: string;
  competition: Localized;
  home: string;
  away: string;
  kickoff: string;
  status: 'live' | 'upcoming';
  score?: string;
  channelId: string;
}

export interface Platform {
  id: string;
  name: string;
  hue: number;
  initials: string;
}

export const genreLabels: Record<string, Localized> = {
  action: { ar: 'أكشن', fr: 'Action', en: 'Action' },
  drama: { ar: 'دراما', fr: 'Drame', en: 'Drama' },
  thriller: { ar: 'إثارة', fr: 'Thriller', en: 'Thriller' },
  scifi: { ar: 'خيال علمي', fr: 'Science-fiction', en: 'Sci-Fi' },
  romance: { ar: 'رومانسي', fr: 'Romance', en: 'Romance' },
  mystery: { ar: 'غموض', fr: 'Mystère', en: 'Mystery' },
  adventure: { ar: 'مغامرة', fr: 'Aventure', en: 'Adventure' },
  war: { ar: 'حرب', fr: 'Guerre', en: 'War' },
  crime: { ar: 'جريمة', fr: 'Policier', en: 'Crime' },
  family: { ar: 'عائلي', fr: 'Familial', en: 'Family' },
  kids: { ar: 'أطفال', fr: 'Jeunesse', en: 'Kids' },
  comedy: { ar: 'كوميديا', fr: 'Comédie', en: 'Comedy' },
};

export const countries: Country[] = [
  { code: 'FR', name: { ar: 'فرنسا', fr: 'France', en: 'France' }, flag: '🇫🇷' },
  { code: 'MA', name: { ar: 'المغرب', fr: 'Maroc', en: 'Morocco' }, flag: '🇲🇦' },
  { code: 'DZ', name: { ar: 'الجزائر', fr: 'Algérie', en: 'Algeria' }, flag: '🇩🇿' },
  { code: 'TN', name: { ar: 'تونس', fr: 'Tunisie', en: 'Tunisia' }, flag: '🇹🇳' },
  { code: 'EG', name: { ar: 'مصر', fr: 'Égypte', en: 'Egypt' }, flag: '🇪🇬' },
  { code: 'SA', name: { ar: 'السعودية', fr: 'Arabie saoudite', en: 'Saudi Arabia' }, flag: '🇸🇦' },
  { code: 'AE', name: { ar: 'الإمارات', fr: 'Émirats', en: 'UAE' }, flag: '🇦🇪' },
  { code: 'QA', name: { ar: 'قطر', fr: 'Qatar', en: 'Qatar' }, flag: '🇶🇦' },
  { code: 'ES', name: { ar: 'إسبانيا', fr: 'Espagne', en: 'Spain' }, flag: '🇪🇸' },
  { code: 'IT', name: { ar: 'إيطاليا', fr: 'Italie', en: 'Italy' }, flag: '🇮🇹' },
  { code: 'DE', name: { ar: 'ألمانيا', fr: 'Allemagne', en: 'Germany' }, flag: '🇩🇪' },
  { code: 'GB', name: { ar: 'بريطانيا', fr: 'Royaume-Uni', en: 'United Kingdom' }, flag: '🇬🇧' },
  { code: 'TR', name: { ar: 'تركيا', fr: 'Turquie', en: 'Turkey' }, flag: '🇹🇷' },
  { code: 'US', name: { ar: 'الولايات المتحدة', fr: 'États-Unis', en: 'United States' }, flag: '🇺🇸' },
];

export const bouquets: Bouquet[] = [
  { id: 'cinema', name: { ar: 'سينما', fr: 'Cinéma', en: 'Cinema' } },
  { id: 'sport', name: { ar: 'رياضة', fr: 'Sport', en: 'Sport' } },
  { id: 'kids', name: { ar: 'أطفال', fr: 'Jeunesse', en: 'Kids' } },
  { id: 'documentary', name: { ar: 'وثائقي', fr: 'Documentaire', en: 'Documentary' } },
  { id: 'news', name: { ar: 'أخبار', fr: 'Actualités', en: 'News' } },
  { id: 'music', name: { ar: 'موسيقى', fr: 'Musique', en: 'Music' } },
  { id: 'entertainment', name: { ar: 'ترفيه', fr: 'Divertissement', en: 'Entertainment' } },
  { id: 'adult', name: { ar: 'للبالغين', fr: 'Adulte', en: 'Adult' }, adult: true },
];

const ch = (
  id: string,
  name: string,
  countryCode: string,
  bouquetIds: string[],
  quality: Channel['quality'],
  number: number,
  hue: number,
): Channel => ({ id, name, countryCode, bouquetIds, quality, number, hue });

export const channels: Channel[] = [
  ch('fr-1', 'Cinéma Première', 'FR', ['cinema'], 'FHD', 101, 38),
  ch('fr-2', 'Hexagone Info', 'FR', ['news'], 'HD', 102, 210),
  ch('fr-3', 'Découverte HD', 'FR', ['documentary'], 'FHD', 103, 160),
  ch('fr-4', 'Radio Mélodie', 'FR', ['music'], 'HD', 104, 300),
  ch('fr-5', 'Petit Monde', 'FR', ['kids'], 'HD', 105, 330),

  ch('ma-1', 'Atlas TV', 'MA', ['entertainment'], 'HD', 201, 20),
  ch('ma-2', 'Medina TV', 'MA', ['cinema', 'entertainment'], 'FHD', 202, 12),
  ch('ma-3', 'Sahara Sport', 'MA', ['sport'], 'FHD', 203, 140),
  ch('ma-4', 'Cinéma Maghreb', 'MA', ['cinema'], 'HD', 204, 350),
  ch('ma-5', 'Nour Kids', 'MA', ['kids'], 'HD', 205, 45),

  ch('dz-1', 'Nour TV', 'DZ', ['entertainment'], 'HD', 301, 190),
  ch('dz-2', 'Casbah Cinema', 'DZ', ['cinema'], 'FHD', 302, 25),
  ch('dz-3', 'Rif Sport', 'DZ', ['sport'], 'HD', 303, 120),

  ch('tn-1', 'Carthage TV', 'TN', ['entertainment'], 'HD', 401, 200),
  ch('tn-2', 'Jasmine Drama', 'TN', ['cinema'], 'FHD', 402, 340),
  ch('tn-3', 'Sousse Sport', 'TN', ['sport'], 'HD', 403, 100),

  ch('eg-1', 'Nile Drama', 'EG', ['cinema', 'entertainment'], 'FHD', 501, 30),
  ch('eg-2', 'Cairo Cinema', 'EG', ['cinema'], 'FHD', 502, 15),
  ch('eg-3', 'Pyramide Info', 'EG', ['news'], 'HD', 503, 215),
  ch('eg-4', 'Delta Sport', 'EG', ['sport'], 'HD', 504, 130),

  ch('sa-1', 'Riyadh One', 'SA', ['entertainment'], 'FHD', 601, 165),
  ch('sa-2', 'Gulf News', 'SA', ['news'], 'HD', 602, 205),
  ch('sa-3', 'Jeddah Cinema', 'SA', ['cinema'], '4K', 603, 5),
  ch('sa-4', 'Falcon Sport', 'SA', ['sport'], '4K', 604, 145),

  ch('ae-1', 'Dubai Life', 'AE', ['entertainment'], 'FHD', 701, 180),
  ch('ae-2', 'Emirates Cinema', 'AE', ['cinema'], '4K', 702, 355),
  ch('ae-3', 'Desert Sport', 'AE', ['sport'], 'FHD', 703, 110),

  ch('qa-1', 'Doha Sport 1', 'QA', ['sport'], '4K', 801, 150),
  ch('qa-2', 'Doha Sport 2', 'QA', ['sport'], 'FHD', 802, 155),

  ch('es-1', 'Iberia Cine', 'ES', ['cinema'], 'FHD', 901, 8),
  ch('es-2', 'Sol TV', 'ES', ['entertainment'], 'HD', 902, 42),
  ch('es-3', 'Liga Sport', 'ES', ['sport'], 'FHD', 903, 135),

  ch('it-1', 'Roma Cinema', 'IT', ['cinema'], 'FHD', 1001, 22),
  ch('it-2', 'Milano Style', 'IT', ['entertainment'], 'HD', 1002, 285),
  ch('it-3', 'Calcio Uno', 'IT', ['sport'], 'FHD', 1003, 125),

  ch('de-1', 'Berlin Kino', 'DE', ['cinema'], 'FHD', 1101, 240),
  ch('de-2', 'Rhein Info', 'DE', ['news'], 'HD', 1102, 220),
  ch('de-3', 'Bundes Sport', 'DE', ['sport'], 'FHD', 1103, 115),

  ch('gb-1', 'Thames TV', 'GB', ['entertainment'], 'FHD', 1201, 250),
  ch('gb-2', 'London Cinema', 'GB', ['cinema'], '4K', 1202, 10),
  ch('gb-3', 'Premier Sport', 'GB', ['sport'], '4K', 1203, 105),
  ch('gb-4', 'Toy Box', 'GB', ['kids'], 'HD', 1204, 320),

  ch('tr-1', 'Bosphore TV', 'TR', ['entertainment'], 'HD', 1301, 195),
  ch('tr-2', 'Anatolia Drama', 'TR', ['cinema'], 'FHD', 1302, 335),
  ch('tr-3', 'Istanbul Sport', 'TR', ['sport'], 'FHD', 1303, 118),
  ch('tr-4', 'Panda Kids', 'TR', ['kids'], 'HD', 1304, 60),

  ch('us-1', 'Liberty Cinema', 'US', ['cinema'], '4K', 1401, 0),
  ch('us-2', 'Pacific News', 'US', ['news'], 'FHD', 1402, 225),
  ch('us-3', 'Star Kids', 'US', ['kids'], 'FHD', 1403, 310),
  ch('us-4', 'Arena Sport', 'US', ['sport'], '4K', 1404, 128),
  ch('us-5', 'Midnight Club', 'US', ['adult'], 'HD', 1405, 350),
  ch('us-6', 'Velvet Lounge', 'US', ['adult'], 'HD', 1406, 345),
];

const ep = (id: string, number: number, ar: string, fr: string, en: string, duration: number): Episode => ({
  id,
  number,
  title: { ar, fr, en },
  duration,
});

const season = (number: number, episodes: Episode[]): Season => ({ number, episodes });

export const films: Film[] = [
  {
    id: 'f1',
    title: { ar: 'ظلال المدينة', fr: 'Ombres de la ville', en: 'Shadows of the City' },
    year: 2024,
    duration: 118,
    rating: 8.4,
    genreIds: ['thriller', 'crime'],
    synopsis: {
      ar: 'محقق متعب يطارد قاتلاً يترك خلفه رسائل مرسومة بالضوء في أزقة المدينة الممطرة.',
      fr: 'Un inspecteur fatigué traque un tueur qui laisse des messages dessinés à la lumière dans les ruelles pluvieuses.',
      en: 'A weary detective hunts a killer who leaves messages drawn in light across the rainy alleys of the city.',
    },
    director: 'Karim Belhadj',
    cast: ['Yassine Amrani', 'Leïla Haddad', 'Marc Delorme'],
    poster: posterUrl('alaasmart-f1'),
    backdrop: backdropUrl('alaasmart-f1'),
    hue: 220,
  },
  {
    id: 'f2',
    title: { ar: 'الرحلة الأخيرة', fr: 'Le dernier voyage', en: 'The Last Journey' },
    year: 2023,
    duration: 132,
    rating: 8.1,
    genreIds: ['adventure', 'drama'],
    synopsis: {
      ar: 'ثلاثة غرباء يعبرون الصحراء الكبرى في شاحنة قديمة بحثاً عن بئر لا يعرف أحد مكانه.',
      fr: 'Trois inconnus traversent le Sahara dans un vieux camion, à la recherche d’un puits dont personne ne connaît la position.',
      en: 'Three strangers cross the Sahara in an old truck, searching for a well whose location nobody knows.',
    },
    director: 'Salma Ould Ali',
    cast: ['Nadia Cherif', 'Omar Ziani', 'Idriss Kane'],
    poster: posterUrl('alaasmart-f2'),
    backdrop: backdropUrl('alaasmart-f2'),
    hue: 32,
  },
  {
    id: 'f3',
    title: { ar: 'بحار الشمال', fr: 'Mers du Nord', en: 'Northern Seas' },
    year: 2022,
    duration: 124,
    rating: 7.9,
    genreIds: ['drama'],
    synopsis: {
      ar: 'قبطانة تعود إلى ميناء طفولتها بعد عشرين عاماً لتواجه عائلة تركتها خلفها.',
      fr: 'Une capitaine revient dans le port de son enfance après vingt ans pour affronter la famille qu’elle a laissée.',
      en: 'A captain returns to her childhood harbour after twenty years to face the family she left behind.',
    },
    director: 'Erik Halvorsen',
    cast: ['Ingrid Solberg', 'Amine Rahal', 'Claire Vasseur'],
    poster: posterUrl('alaasmart-f3'),
    backdrop: backdropUrl('alaasmart-f3'),
    hue: 200,
  },
  {
    id: 'f4',
    title: { ar: 'نبض الصحراء', fr: 'Pouls du désert', en: 'Desert Pulse' },
    year: 2025,
    duration: 109,
    rating: 7.6,
    genreIds: ['action', 'adventure'],
    synopsis: {
      ar: 'سائق سيارات مصفحة يقبل مهمة أخيرة: نقل شاهد إلى المحكمة عبر ألف كيلومتر من الرمال.',
      fr: 'Un chauffeur de voiture blindée accepte une dernière mission : convoyer un témoin au tribunal à travers mille kilomètres de sable.',
      en: 'An armoured-car driver takes one last job: moving a witness to court across a thousand kilometres of sand.',
    },
    director: 'Hicham Berrada',
    cast: ['Sami Louati', 'Rania Fekih', 'Tom Becker'],
    poster: posterUrl('alaasmart-f4'),
    backdrop: backdropUrl('alaasmart-f4'),
    hue: 26,
  },
  {
    id: 'f5',
    title: { ar: 'ليلة في القاهرة', fr: 'Une nuit au Caire', en: 'A Night in Cairo' },
    year: 2023,
    duration: 101,
    rating: 7.8,
    genreIds: ['romance', 'drama'],
    synopsis: {
      ar: 'عازف عود ومهندسة معمارية يلتقيان بالخطأ في مقهى، فتتحول ليلة واحدة إلى عمر كامل.',
      fr: 'Un joueur de oud et une architecte se rencontrent par erreur dans un café, et une nuit devient une vie.',
      en: 'An oud player and an architect meet by mistake in a café, and one night becomes a lifetime.',
    },
    director: 'Mona Fahmy',
    cast: ['Tarek Nabil', 'Hala Mansour', 'Yara Selim'],
    poster: posterUrl('alaasmart-f5'),
    backdrop: backdropUrl('alaasmart-f5'),
    hue: 340,
  },
  {
    id: 'f6',
    title: { ar: 'الحدود', fr: 'La frontière', en: 'The Border' },
    year: 2021,
    duration: 141,
    rating: 8.6,
    genreIds: ['war', 'drama'],
    synopsis: {
      ar: 'قرية على خط التماس بين دولتين، وعائلة تحاول البقاء على قيد الحياة في شتاء لا ينتهي.',
      fr: 'Un village sur la ligne de front entre deux pays, et une famille qui tente de survivre à un hiver sans fin.',
      en: 'A village on the front line between two countries, and a family trying to survive an endless winter.',
    },
    director: 'Andrei Petrov',
    cast: ['Mila Kovac', 'Rachid Amrani', 'Jonas Weber'],
    poster: posterUrl('alaasmart-f6'),
    backdrop: backdropUrl('alaasmart-f6'),
    hue: 210,
  },
  {
    id: 'f7',
    title: { ar: 'ضوء بعيد', fr: 'Lumière lointaine', en: 'Distant Light' },
    year: 2025,
    duration: 136,
    rating: 8.9,
    genreIds: ['scifi', 'drama'],
    synopsis: {
      ar: 'مهندسة اتصالات تلتقط إشارة من قمر صناعي مفقود منذ ثلاثين عاماً — وإشارة تعرف اسمها.',
      fr: 'Une ingénieure télécom capte le signal d’un satellite perdu depuis trente ans — un signal qui connaît son nom.',
      en: 'A telecom engineer picks up a signal from a satellite lost thirty years ago — a signal that knows her name.',
    },
    director: 'Lina Marchetti',
    cast: ['Sofia Rinaldi', 'Adam Kessler', 'Nour Benali'],
    poster: posterUrl('alaasmart-f7'),
    backdrop: backdropUrl('alaasmart-f7'),
    hue: 265,
  },
  {
    id: 'f8',
    title: { ar: 'حكاية شتاء', fr: 'Conte d’hiver', en: 'A Winter Tale' },
    year: 2020,
    duration: 112,
    rating: 7.4,
    genreIds: ['drama', 'family'],
    synopsis: {
      ar: 'جدّ و granddaughter يعيدان بناء بيت قديم في قرية جبلية، فيكتشفان رسائل لم تُقرأ.',
      fr: 'Un grand-père et sa petite-fille reconstruisent une vieille maison de village et découvrent des lettres jamais lues.',
      en: 'A grandfather and his granddaughter rebuild an old village house and discover letters never read.',
    },
    director: 'Béatrice Colin',
    cast: ['Jean Moreau', 'Emma Colin', 'Lucie Fabre'],
    poster: posterUrl('alaasmart-f8'),
    backdrop: backdropUrl('alaasmart-f8'),
    hue: 195,
  },
  {
    id: 'f9',
    title: { ar: 'المطاردة', fr: 'La traque', en: 'The Chase' },
    year: 2024,
    duration: 106,
    rating: 7.2,
    genreIds: ['action', 'thriller'],
    synopsis: {
      ar: 'ساعة واحدة، مدينة كاملة، وسائق تاكسي يحمل حقيبة لا يجب أن تصل.',
      fr: 'Une heure, une ville entière, et un chauffeur de taxi qui transporte une mallette qui ne doit jamais arriver.',
      en: 'One hour, an entire city, and a taxi driver carrying a case that must never arrive.',
    },
    director: 'Marco Bianchi',
    cast: ['Luca Ferri', 'Sara Conti', 'Karim Aziz'],
    poster: posterUrl('alaasmart-f9'),
    backdrop: backdropUrl('alaasmart-f9'),
    hue: 12,
  },
  {
    id: 'f10',
    title: { ar: 'صمت الجبال', fr: 'Le silence des montagnes', en: 'Silence of the Mountains' },
    year: 2022,
    duration: 127,
    rating: 8.0,
    genreIds: ['mystery', 'drama'],
    synopsis: {
      ar: 'قرويون يستيقظون ليجدوا كل ساعات القرية متوقفة عند الثالثة والسبعة عشرة دقيقة.',
      fr: 'Les villageois se réveillent et découvrent que toutes les horloges du village sont arrêtées à 3 h 17.',
      en: 'Villagers wake to find every clock in the village stopped at 3:17.',
    },
    director: 'Ana Duarte',
    cast: ['Pedro Alves', 'Marta Silva', 'Hugo Reis'],
    poster: posterUrl('alaasmart-f10'),
    backdrop: backdropUrl('alaasmart-f10'),
    hue: 170,
  },
  {
    id: 'f11',
    title: { ar: 'مدينة الأوهام', fr: 'Cité des illusions', en: 'City of Illusions' },
    year: 2025,
    duration: 129,
    rating: 8.3,
    genreIds: ['scifi', 'thriller'],
    synopsis: {
      ar: 'في مدينة تُبنى كل ليلة من جديد، مهندس ذاكرة يبحث عن امرأة لم توجد قط.',
      fr: 'Dans une ville reconstruite chaque nuit, un architecte de mémoire cherche une femme qui n’a jamais existé.',
      en: 'In a city rebuilt every night, a memory architect searches for a woman who never existed.',
    },
    director: 'Yuki Tanaka',
    cast: ['Ren Ito', 'Aya Mori', 'Daniel Cross'],
    poster: posterUrl('alaasmart-f11'),
    backdrop: backdropUrl('alaasmart-f11'),
    hue: 285,
  },
  {
    id: 'f12',
    title: { ar: 'آخر قطار', fr: 'Le dernier train', en: 'Last Train' },
    year: 2021,
    duration: 98,
    rating: 7.7,
    genreIds: ['thriller', 'mystery'],
    synopsis: {
      ar: 'سبعة ركاب في آخر قطار الليل، ومحطة لا تظهر على أي خريطة.',
      fr: 'Sept passagers dans le dernier train de nuit, et une gare absente de toutes les cartes.',
      en: 'Seven passengers on the last night train, and a station missing from every map.',
    },
    director: 'Nils Andersen',
    cast: ['Freja Lund', 'Omar Haddad', 'Peter Voss'],
    poster: posterUrl('alaasmart-f12'),
    backdrop: backdropUrl('alaasmart-f12'),
    hue: 240,
  },
];

export const series: Series[] = [
  {
    id: 's1',
    title: { ar: 'أهل الحارة', fr: 'Le quartier', en: 'The Neighbourhood' },
    year: 2023,
    rating: 8.5,
    genreIds: ['drama', 'family'],
    synopsis: {
      ar: 'ثلاث عائلات في حارة واحدة، وثلاثون عاماً من الأفراح والأسرار الصغيرة.',
      fr: 'Trois familles dans une même ruelle, et trente ans de joies et de petits secrets.',
      en: 'Three families in one alley, and thirty years of joys and small secrets.',
    },
    creator: 'Houda Mansouri',
    cast: ['Fatima Zahra', 'Brahim Kaci', 'Nadia Toumi'],
    poster: posterUrl('alaasmart-s1'),
    backdrop: backdropUrl('alaasmart-s1'),
    hue: 30,
    seasons: [
      season(1, [
        ep('s1e1', 1, 'البيت الكبير', 'La grande maison', 'The Big House', 44),
        ep('s1e2', 2, 'عرس ليلى', 'Le mariage de Leïla', 'Leïla’s Wedding', 46),
        ep('s1e3', 3, 'المفتاح المفقود', 'La clé perdue', 'The Lost Key', 43),
        ep('s1e4', 4, 'ليلة الصيف', 'Nuit d’été', 'Summer Night', 45),
      ]),
      season(2, [
        ep('s1e5', 1, 'عودة الغائب', 'Le retour', 'The Return', 47),
        ep('s1e6', 2, 'الرسالة', 'La lettre', 'The Letter', 44),
        ep('s1e7', 3, 'قبل المطر', 'Avant la pluie', 'Before the Rain', 48),
      ]),
    ],
  },
  {
    id: 's2',
    title: { ar: 'المحقق', fr: 'L’inspecteur', en: 'The Inspector' },
    year: 2024,
    rating: 8.8,
    genreIds: ['crime', 'thriller'],
    synopsis: {
      ar: 'محقق يعمل من مكتب لا نافذة له، ويحلّ القضايا عبر مكالمات لا يعرف أصحابها.',
      fr: 'Un inspecteur travaille dans un bureau sans fenêtre et résout des affaires par des appels dont il ignore les auteurs.',
      en: 'An inspector works from a windowless office, solving cases through calls from people he never meets.',
    },
    creator: 'Rachid Ben Omar',
    cast: ['Karim Sellami', 'Ines Bouazizi', 'Paul Mercier'],
    poster: posterUrl('alaasmart-s2'),
    backdrop: backdropUrl('alaasmart-s2'),
    hue: 215,
    seasons: [
      season(1, [
        ep('s2e1', 1, 'المكالمة الأولى', 'Le premier appel', 'The First Call', 52),
        ep('s2e2', 2, 'شاهد بلا اسم', 'Témoin sans nom', 'Nameless Witness', 50),
        ep('s2e3', 3, 'الملف الرابع', 'Le quatrième dossier', 'The Fourth File', 54),
        ep('s2e4', 4, 'ليل طويل', 'Une longue nuit', 'A Long Night', 51),
      ]),
      season(2, [
        ep('s2e5', 1, 'عودة الصوت', 'La voix revient', 'The Voice Returns', 53),
        ep('s2e6', 2, 'الغرفة المغلقة', 'La pièce fermée', 'The Locked Room', 49),
      ]),
    ],
  },
  {
    id: 's3',
    title: { ar: 'أمواج', fr: 'Vagues', en: 'Waves' },
    year: 2022,
    rating: 7.9,
    genreIds: ['romance', 'drama'],
    synopsis: {
      ar: 'مصوّرة بحرية تعود إلى جزيرتها لتجد حبها الأول ينتظر على الرصيف نفسه.',
      fr: 'Une photographe marine revient sur son île et retrouve son premier amour sur le même quai.',
      en: 'A marine photographer returns to her island and finds her first love waiting on the same pier.',
    },
    creator: 'Clara Mendes',
    cast: ['Ana Ribeiro', 'Tiago Costa', 'Sofia Lopes'],
    poster: posterUrl('alaasmart-s3'),
    backdrop: backdropUrl('alaasmart-s3'),
    hue: 190,
    seasons: [
      season(1, [
        ep('s3e1', 1, 'الرصيف', 'Le quai', 'The Pier', 42),
        ep('s3e2', 2, 'المد', 'La marée', 'The Tide', 41),
        ep('s3e3', 3, 'عاصفة صغيرة', 'Petite tempête', 'Small Storm', 44),
      ]),
    ],
  },
  {
    id: 's4',
    title: { ar: 'الواحة', fr: 'L’oasis', en: 'The Oasis' },
    year: 2023,
    rating: 8.2,
    genreIds: ['drama', 'mystery'],
    synopsis: {
      ar: 'عائلة تدير فندقاً في واحة نائية، وضيف يصل في غير موعده كل عام.',
      fr: 'Une famille tient un hôtel dans une oasis isolée, et un invité arrive chaque année hors saison.',
      en: 'A family runs a hotel in a remote oasis, and a guest arrives out of season every year.',
    },
    creator: 'Youssef El Amrani',
    cast: ['Hind Alaoui', 'Mehdi Fassi', 'Layla Nour'],
    poster: posterUrl('alaasmart-s4'),
    backdrop: backdropUrl('alaasmart-s4'),
    hue: 36,
    seasons: [
      season(1, [
        ep('s4e1', 1, 'الضيف', 'L’invité', 'The Guest', 46),
        ep('s4e2', 2, 'البئر', 'Le puits', 'The Well', 45),
        ep('s4e3', 3, 'خريطة الرمل', 'La carte de sable', 'The Sand Map', 47),
      ]),
    ],
  },
  {
    id: 's5',
    title: { ar: 'شيفرة', fr: 'Code', en: 'Cipher' },
    year: 2025,
    rating: 8.7,
    genreIds: ['thriller', 'scifi'],
    synopsis: {
      ar: 'مطوّرة أمن سيبراني تكتشف أن شركتها تبيع ذكريات الناس بالجملة.',
      fr: 'Une développeuse en cybersécurité découvre que son entreprise revend les souvenirs des gens en gros.',
      en: 'A cybersecurity developer discovers her company is selling people’s memories wholesale.',
    },
    creator: 'Dana Levi',
    cast: ['Noa Bar', 'Eitan Rosen', 'Maya Cohen'],
    poster: posterUrl('alaasmart-s5'),
    backdrop: backdropUrl('alaasmart-s5'),
    hue: 275,
    seasons: [
      season(1, [
        ep('s5e1', 1, 'السجل', 'Le journal', 'The Log', 48),
        ep('s5e2', 2, 'النسخة الاحتياطية', 'La sauvegarde', 'The Backup', 46),
        ep('s5e3', 3, 'المفتاح الخاص', 'La clé privée', 'The Private Key', 50),
        ep('s5e4', 4, 'حذف نهائي', 'Suppression définitive', 'Hard Delete', 49),
      ]),
    ],
  },
  {
    id: 's6',
    title: { ar: 'زمن الحرب', fr: 'Temps de guerre', en: 'Wartime' },
    year: 2021,
    rating: 8.4,
    genreIds: ['war', 'drama'],
    synopsis: {
      ar: 'أربع سنوات من حياة مدينة واحدة تحت الحصار، بأصوات من لم يغادروها.',
      fr: 'Quatre ans de la vie d’une ville assiégée, racontés par ceux qui sont restés.',
      en: 'Four years in the life of a besieged city, told by those who stayed.',
    },
    creator: 'Ivan Horvat',
    cast: ['Petra Novak', 'Marko Jurić', 'Elena Babić'],
    poster: posterUrl('alaasmart-s6'),
    backdrop: backdropUrl('alaasmart-s6'),
    hue: 205,
    seasons: [
      season(1, [
        ep('s6e1', 1, 'الخريف الأول', 'Le premier automne', 'The First Autumn', 55),
        ep('s6e2', 2, 'الخبز', 'Le pain', 'The Bread', 53),
        ep('s6e3', 3, 'الراديو', 'La radio', 'The Radio', 56),
      ]),
    ],
  },
  {
    id: 's7',
    title: { ar: 'الوريث', fr: 'L’héritier', en: 'The Heir' },
    year: 2024,
    rating: 7.8,
    genreIds: ['drama', 'family'],
    synopsis: {
      ar: 'وصية غامضة تجمع ثلاثة أشقاء في قصر لم يزوروه منذ الطفولة.',
      fr: 'Un testament mystérieux réunit trois frères et sœurs dans un manoir qu’ils n’ont pas revu depuis l’enfance.',
      en: 'A mysterious will reunites three siblings in a mansion they have not seen since childhood.',
    },
    creator: 'Camille Roux',
    cast: ['Antoine Roux', 'Juliette Blanc', 'Hugo Marchand'],
    poster: posterUrl('alaasmart-s7'),
    backdrop: backdropUrl('alaasmart-s7'),
    hue: 350,
    seasons: [
      season(1, [
        ep('s7e1', 1, 'الوصية', 'Le testament', 'The Will', 45),
        ep('s7e2', 2, 'الغرفة المغلقة', 'La chambre fermée', 'The Closed Room', 44),
        ep('s7e3', 3, 'الاسم الأخير', 'Le dernier nom', 'The Last Name', 46),
      ]),
    ],
  },
  {
    id: 's8',
    title: { ar: 'غرفة 12', fr: 'Chambre 12', en: 'Room 12' },
    year: 2022,
    rating: 8.1,
    genreIds: ['mystery', 'thriller'],
    synopsis: {
      ar: 'فندق صغير، وغرفة لا يستأجرها أحد مرتين، وكل نزيل يترك شيئاً خلفه.',
      fr: 'Un petit hôtel, une chambre que personne ne loue deux fois, et chaque client laisse quelque chose derrière lui.',
      en: 'A small hotel, a room nobody rents twice, and every guest leaves something behind.',
    },
    creator: 'Selin Aydın',
    cast: ['Emre Kaya', 'Zeynep Demir', 'Can Yılmaz'],
    poster: posterUrl('alaasmart-s8'),
    backdrop: backdropUrl('alaasmart-s8'),
    hue: 160,
    seasons: [
      season(1, [
        ep('s8e1', 1, 'المفتاح', 'La clé', 'The Key', 43),
        ep('s8e2', 2, 'المرآة', 'Le miroir', 'The Mirror', 42),
        ep('s8e3', 3, 'الضيف الأخير', 'Le dernier client', 'The Last Guest', 45),
      ]),
    ],
  },
];

export const kidsFilms: Film[] = [
  {
    id: 'k1',
    title: { ar: 'مغامرات نور', fr: 'Les aventures de Nour', en: 'Nour’s Adventures' },
    year: 2024,
    duration: 82,
    rating: 8.2,
    genreIds: ['kids', 'adventure'],
    synopsis: {
      ar: 'فتاة صغيرة تكتشف أن نجمتها المفضلة تهبط كل ليلة في حديقة منزلها.',
      fr: 'Une petite fille découvre que son étoile préférée descend chaque nuit dans le jardin.',
      en: 'A little girl discovers her favourite star comes down to her garden every night.',
    },
    director: 'Studio Nour',
    cast: ['Nour', 'Lumi', 'Kiko'],
    poster: posterUrl('alaasmart-k1'),
    backdrop: backdropUrl('alaasmart-k1'),
    hue: 320,
  },
  {
    id: 'k2',
    title: { ar: 'فريق النجوم', fr: 'L’équipe des étoiles', en: 'Star Team' },
    year: 2023,
    duration: 88,
    rating: 8.0,
    genreIds: ['kids', 'adventure'],
    synopsis: {
      ar: 'أربعة أصدقاء يبنون صاروخاً من صناديق الكرتون ويطيرون إلى القمر.',
      fr: 'Quatre amis construisent une fusée en carton et s’envolent vers la Lune.',
      en: 'Four friends build a cardboard rocket and fly to the Moon.',
    },
    director: 'Studio Lumen',
    cast: ['Milo', 'Tara', 'Bibo', 'Zaza'],
    poster: posterUrl('alaasmart-k2'),
    backdrop: backdropUrl('alaasmart-k2'),
    hue: 250,
  },
  {
    id: 'k3',
    title: { ar: 'دبدوب والصحراء', fr: 'Doudou et le désert', en: 'Teddy and the Desert' },
    year: 2022,
    duration: 76,
    rating: 7.9,
    genreIds: ['kids', 'comedy'],
    synopsis: {
      ar: 'دبدوب يبحث عن ظله المفقود في الصحراء ويلتقي بجمل حكيم.',
      fr: 'Doudou cherche son ombre perdue dans le désert et rencontre un chameau sage.',
      en: 'Teddy searches for his lost shadow in the desert and meets a wise camel.',
    },
    director: 'Studio Sable',
    cast: ['Doudou', 'Jamal', 'Soleil'],
    poster: posterUrl('alaasmart-k3'),
    backdrop: backdropUrl('alaasmart-k3'),
    hue: 40,
  },
  {
    id: 'k4',
    title: { ar: 'أصدقاء الغابة', fr: 'Les amis de la forêt', en: 'Forest Friends' },
    year: 2024,
    duration: 79,
    rating: 8.1,
    genreIds: ['kids', 'family'],
    synopsis: {
      ar: 'ثعلب صغير يتعلم أن الشجاعة ليست في الصوت العالي.',
      fr: 'Un petit renard apprend que le courage n’est pas une question de volume.',
      en: 'A little fox learns that courage is not about being loud.',
    },
    director: 'Studio Verde',
    cast: ['Rex', 'Plume', 'Noisette'],
    poster: posterUrl('alaasmart-k4'),
    backdrop: backdropUrl('alaasmart-k4'),
    hue: 130,
  },
  {
    id: 'k5',
    title: { ar: 'روبوت صغير', fr: 'Petit robot', en: 'Little Robot' },
    year: 2025,
    duration: 85,
    rating: 8.4,
    genreIds: ['kids', 'scifi'],
    synopsis: {
      ar: 'روبوت بحجم كف اليد يبحث عن عائلة في مدينة كبيرة جداً.',
      fr: 'Un robot de la taille d’une main cherche une famille dans une ville bien trop grande.',
      en: 'A hand-sized robot searches for a family in a city that is far too big.',
    },
    director: 'Studio Bolt',
    cast: ['Bolt', 'Mina', 'Chip'],
    poster: posterUrl('alaasmart-k5'),
    backdrop: backdropUrl('alaasmart-k5'),
    hue: 185,
  },
  {
    id: 'k6',
    title: { ar: 'حكايات جدتي', fr: 'Les contes de grand-mère', en: 'Grandma’s Tales' },
    year: 2021,
    duration: 72,
    rating: 7.7,
    genreIds: ['kids', 'family'],
    synopsis: {
      ar: 'كل ليلة حكاية جديدة، وكل حكاية تفتح باباً في بيت جدتي.',
      fr: 'Chaque soir un nouveau conte, et chaque conte ouvre une porte dans la maison de grand-mère.',
      en: 'A new tale every night, and every tale opens a door in grandma’s house.',
    },
    director: 'Studio Hikayat',
    cast: ['Jaddati', 'Layla', 'Sami'],
    poster: posterUrl('alaasmart-k6'),
    backdrop: backdropUrl('alaasmart-k6'),
    hue: 300,
  },
];

export const matches: Match[] = [
  {
    id: 'm1',
    competition: { ar: 'الدوري المغربي', fr: 'Botola Pro', en: 'Botola Pro' },
    home: 'Atlas United',
    away: 'Casbah FC',
    kickoff: '20:00',
    status: 'live',
    score: '1 - 1',
    channelId: 'ma-3',
  },
  {
    id: 'm2',
    competition: { ar: 'دوري أبطال أوروبا', fr: 'Ligue des champions', en: 'Champions League' },
    home: 'Iberia CF',
    away: 'Milano Nord',
    kickoff: '21:00',
    status: 'live',
    score: '0 - 2',
    channelId: 'es-3',
  },
  {
    id: 'm3',
    competition: { ar: 'الدوري الإنجليزي', fr: 'Premier League', en: 'Premier League' },
    home: 'Thames Rovers',
    away: 'North Harbour',
    kickoff: '22:15',
    status: 'upcoming',
    channelId: 'gb-3',
  },
  {
    id: 'm4',
    competition: { ar: 'الدوري السعودي', fr: 'Saudi Pro League', en: 'Saudi Pro League' },
    home: 'Riyadh Falcons',
    away: 'Jeddah Waves',
    kickoff: '19:30',
    status: 'upcoming',
    channelId: 'sa-4',
  },
  {
    id: 'm5',
    competition: { ar: 'الدوري المصري', fr: 'Egyptian Premier League', en: 'Egyptian Premier League' },
    home: 'Nile Stars',
    away: 'Delta Club',
    kickoff: '18:00',
    status: 'upcoming',
    channelId: 'eg-4',
  },
  {
    id: 'm6',
    competition: { ar: 'الدوري التركي', fr: 'Süper Lig', en: 'Süper Lig' },
    home: 'Bosphore SK',
    away: 'Anatolia FC',
    kickoff: '20:45',
    status: 'upcoming',
    channelId: 'tr-3',
  },
];

export const platforms: Platform[] = [
  { id: 'p1', name: 'ALAA+', hue: 40, initials: 'R+' },
  { id: 'p2', name: 'CinéMax', hue: 0, initials: 'CM' },
  { id: 'p3', name: 'SportLive', hue: 145, initials: 'SL' },
  { id: 'p4', name: 'KidsWorld', hue: 320, initials: 'KW' },
  { id: 'p5', name: 'DocuOne', hue: 200, initials: 'D1' },
  { id: 'p6', name: 'MusicBox', hue: 275, initials: 'MB' },
];

export const homeBackdrops = [
  backdropUrl('alaasmart-bd1'),
  backdropUrl('alaasmart-bd2'),
  backdropUrl('alaasmart-bd3'),
  backdropUrl('alaasmart-bd4'),
  backdropUrl('alaasmart-bd5'),
  backdropUrl('alaasmart-bd6'),
];

export function channelInitials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function findChannel(id: string): Channel | undefined {
  return channels.find((c) => c.id === id);
}

export function findFilm(id: string): Film | undefined {
  return [...films, ...kidsFilms].find((f) => f.id === id);
}

export function findSeries(id: string): Series | undefined {
  return series.find((s) => s.id === id);
}

export function seriesEpisodeCount(s: Series): number {
  return s.seasons.reduce((total, seasonItem) => total + seasonItem.episodes.length, 0);
}

export interface Device {
  id: string;
  icon: 'tv' | 'box' | 'phone' | 'tablet' | 'desktop';
  name: Localized;
  note: Localized;
}

export const devices: Device[] = [
  {
    id: 'android-tv',
    icon: 'tv',
    name: { ar: 'Android TV', fr: 'Android TV', en: 'Android TV' },
    note: {
      ar: 'واجهة كاملة مع التنقل بالريموت وملء الشاشة.',
      fr: 'Interface complète, navigation à la télécommande et plein écran.',
      en: 'Full interface, remote navigation and fullscreen playback.',
    },
  },
  {
    id: 'android-box',
    icon: 'box',
    name: { ar: 'Android TV Box', fr: 'Android TV Box', en: 'Android TV Box' },
    note: {
      ar: 'يعمل على أجهزة الاستقبال بنظام أندرويد.',
      fr: 'Fonctionne sur les box et récepteurs sous Android.',
      en: 'Works on Android-based boxes and receivers.',
    },
  },
  {
    id: 'phone',
    icon: 'phone',
    name: { ar: 'الهاتف', fr: 'Téléphone', en: 'Phone' },
    note: {
      ar: 'مشاهدة وتفعيل الاشتراك عبر رمز QR.',
      fr: "Lecture et ajout d'abonnement via QR code.",
      en: 'Playback and subscription pairing via QR code.',
    },
  },
  {
    id: 'tablet',
    icon: 'tablet',
    name: { ar: 'الجهاز اللوحي', fr: 'Tablette', en: 'Tablet' },
    note: {
      ar: 'تخطيط متجاوب للشاشات المتوسطة.',
      fr: 'Mise en page adaptée aux écrans intermédiaires.',
      en: 'Layout adapted to medium screens.',
    },
  },
  {
    id: 'desktop',
    icon: 'desktop',
    name: { ar: 'الكمبيوتر', fr: 'Ordinateur', en: 'Desktop' },
    note: {
      ar: 'يعمل في المتصفح مع دعم لوحة المفاتيح.',
      fr: 'Fonctionne dans le navigateur avec support clavier.',
      en: 'Runs in the browser with keyboard support.',
    },
  },
  {
    id: 'smart-tv',
    icon: 'tv',
    name: { ar: 'Samsung / LG', fr: 'Samsung / LG', en: 'Samsung / LG' },
    note: {
      ar: 'حسب نظام التشغيل وإمكانية التثبيت على الجهاز.',
      fr: "Selon le système de la TV et l'installation possible.",
      en: 'Depending on the TV OS and installation support.',
    },
  },
];
