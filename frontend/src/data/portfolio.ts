export type SectionId = 'home' | 'projects' | 'about' | 'contact';
export type StackTileSurface = 'glass' | 'cream' | 'coral';
export type CredentialIssuer = 'cisco' | 'nasa' | 'datacamp';

export interface NavItem { readonly id: SectionId; readonly label: string; readonly href: `#${SectionId}` }
export interface ProjectMetric { readonly value: string; readonly label: string }
export interface Frame2Tile {
  readonly kicker: string;
  readonly title: string;
  readonly detail?: string;
  readonly imageUrl?: string;
  readonly imageWidth?: number;
  readonly imageHeight?: number;
  readonly imageAlt?: string;
  readonly motionUrl?: string;
  readonly motionDurationMs?: number;
}
export interface ProjectFrame2 {
  readonly leftTiles: readonly [Frame2Tile, Frame2Tile, Frame2Tile, Frame2Tile];
  readonly leftShowcase: {
    readonly imageUrl?: string;
    readonly imageWidth?: number;
    readonly imageHeight?: number;
    readonly imageAlt?: string;
    readonly motionUrl?: string;
    readonly motionDurationMs?: number;
    readonly kicker: string;
    readonly title: string;
    readonly detail: string;
  };
  readonly rightTall: readonly [Frame2Tile, Frame2Tile];
  readonly rightMid: readonly [Frame2Tile, Frame2Tile];
  readonly rightBar: Frame2Tile;
}
export interface ProjectItem {
  readonly id: string;
  readonly toneClass: 'tone-1' | 'tone-2' | 'tone-3' | 'tone-4';
  readonly category: string;
  readonly name: string;
  readonly liveUrl?: string;
  readonly liveLabel?: 'site' | 'repo';
  readonly repoUrl: string;
  readonly logoUrl: string;
  readonly logoWidth: number;
  readonly logoHeight: number;
  readonly metrics: readonly [ProjectMetric, ProjectMetric, ProjectMetric];
  readonly tags: readonly string[];
  readonly description: string;
  readonly frame2: ProjectFrame2;
}
export interface StackTile {
  readonly id: string;
  readonly label: string;
  readonly items: string;
  readonly surface: StackTileSurface;
  readonly row: 1 | 2;
  readonly hero: boolean;
  readonly delayMs: number;
}
export interface CredentialItem {
  readonly id: string;
  readonly title: string;
  readonly issuer: string;
  readonly issuerKey: CredentialIssuer;
  readonly date: string;
  readonly url: string;
}
export interface ExperienceItem {
  readonly id: string;
  readonly organization: string;
  readonly role: string;
  readonly dates: string;
  readonly location: string;
  readonly logoUrl: string;
  readonly summary: string;
  readonly tags: readonly string[];
  readonly delayMs: number;
}
export interface AboutBriefItem {
  readonly id: string;
  readonly key: string;
  readonly sub: string;
}

export const PROFILE = {
  firstNameLine: 'josh bernard',
  lastNameLine: 'magsipoc',
  workTitles: ['full-stack engineer', 'data engineer', 'software engineer'] as const,
  contactLabel: "let's talk",
  email: 'joshmags12@gmail.com',
  discordHandle: '_joexd_',
  linkedinUrl: 'https://www.linkedin.com/in/josh-bernard-magsipoc-12b78a2b1',
  githubUrl: 'https://github.com/Jbpm3',
  githubHandle: '@jbpm3',
  githubContributionsUrl: 'https://github-contributions-api.jogruber.de/v4/Jbpm3?y=last',
  resumeUrl: '/resume.pdf',
  aboutHeading: 'about',
  aboutBrief: [
    { id: 'degree', key: 'bs computer science', sub: ' — usc cebu (jun 2027)' },
    { id: 'apps', key: 'full-stack web & mobile apps', sub: '' },
    { id: 'data', key: 'python & postgresql data pipelines', sub: '' },
    { id: 'ojt', key: 'seeking software / full-stack / data ojt', sub: '' },
  ] satisfies readonly AboutBriefItem[],
  copyright: `${new Date().getFullYear()} © — Josh Bernard Magsipoc`,
} as const;

export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'home', label: 'home', href: '#home' },
  { id: 'projects', label: 'projects', href: '#projects' },
  { id: 'about', label: 'about', href: '#about' },
  { id: 'contact', label: 'contact', href: '#contact' },
] as const;

// Verified late-delivery rate from PostgreSQL Olist audit (ABOUT_ME.MD).
const OLIST_LATE_RATE_PCT = 6.77;

export const PROJECTS: readonly ProjectItem[] = [
  {
    id: 'roshan-pit', toneClass: 'tone-1', category: 'dota 2 match analytics web app', name: 'roshan pit',
    liveUrl: 'https://roshanpit.vercel.app/', liveLabel: 'site', repoUrl: 'https://github.com/Jbpm3/roshanpit',
    logoUrl: '/logos/roshan-pit.png', logoWidth: 897, logoHeight: 162,
    metrics: [
      { value: '4 views', label: 'Overview, heroes, matches, insights' },
      { value: 'daily sync', label: 'Fresh match history on demand' },
      { value: 'live web', label: 'Instant player search online' },
    ],
    tags: ['python', 'postgresql', 'psycopg 3', 'fastapi', 'react', 'typescript', 'vercel'],
    description: 'Web app for looking up Dota 2 players and tracking match history, hero performance, and trends.',
    frame2: {
      leftTiles: [
        { kicker: 'views', title: '4 core screens' },
        { kicker: 'search', title: 'player lookup' },
        { kicker: 'updates', title: 'daily match refresh' },
        { kicker: 'tracking', title: 'hero trend charts' },
      ],
      leftShowcase: {
        imageUrl: '/projects/roshanpit.jpg', imageWidth: 1270, imageHeight: 1265,
        imageAlt: 'Roshan Pit live web interface showing player search and analytics views',
        kicker: 'live app', title: 'roshanpit.vercel.app',
        detail: 'Explore player stats across Overview, Heroes, Matches, and Insights',
      },
      rightTall: [
        {
          kicker: 'heroes view', title: 'hero & win tracking',
          detail: 'Compare favorite heroes, games played, and win-rate trends over 90 days',
          imageUrl: '/projects/roshanpit-heroes.jpg', imageWidth: 1270, imageHeight: 4235,
          imageAlt: 'Roshan Pit Heroes view displaying hero performance and win rates',
        },
        {
          kicker: 'matches view', title: 'recent match log',
          detail: 'Browse recent Dota 2 games automatically synced from OpenDota',
          imageUrl: '/projects/roshanpit-matches.jpg', imageWidth: 1270, imageHeight: 2017,
          imageAlt: 'Roshan Pit Matches view listing recent Dota 2 matches and results',
        },
      ],
      rightMid: [{ kicker: 'experience', title: 'clean web ui' }, { kicker: 'access', title: 'open in browser' }],
      rightBar: {
        kicker: 'insights view', title: 'performance trends & match telemetry',
        imageUrl: '/projects/roshanpit-insights.jpg', imageWidth: 1270, imageHeight: 1817,
        imageAlt: 'Roshan Pit Insights view highlighting match trends and performance charts',
      },
    },
  },
  {
    id: 'olist-delay-analysis', toneClass: 'tone-2', category: 'e-commerce delivery delay dashboard', name: 'olist delay analysis',
    liveUrl: 'https://olist-shipment-delay-analysis.streamlit.app/', liveLabel: 'site',
    repoUrl: 'https://github.com/Jbpm3/olist-shipment-delay-analysis',
    logoUrl: '/logos/olist.png', logoWidth: 732, logoHeight: 218,
    metrics: [
      { value: '99,441', label: 'Real customer orders analyzed' },
      { value: '27 states', label: 'Regional delivery comparison map' },
      { value: `${OLIST_LATE_RATE_PCT}%`, label: 'Late-delivery rate uncovered' },
    ],
    tags: ['postgresql', 'sql', 'python', 'pandas', 'sqlalchemy', 'streamlit'],
    description: 'Interactive delivery dashboard uncovering regional shipping delays across 99,441 real Brazilian e-commerce orders.',
    frame2: {
      leftTiles: [
        { kicker: 'scale', title: '99,441 orders' },
        { kicker: 'delivered', title: '96,470 completed' },
        { kicker: 'regions', title: '27 states mapped' },
        { kicker: 'filters', title: 'interactive views' },
      ],
      leftShowcase: {
        imageUrl: '/projects/olist.jpg', imageWidth: 1280, imageHeight: 1800,
        imageAlt: 'Olist Shipment Delay Analysis live dashboard showing 99,441 orders and 6.77% late-delivery metrics',
        kicker: 'live dashboard', title: 'brazilian e-commerce delay map',
        detail: 'Pinpoints where and why shipments arrive late across 96,470 delivered orders in 27 states',
      },
      rightTall: [
        {
          kicker: 'regional map', title: `${OLIST_LATE_RATE_PCT}% arrived late`,
          detail: 'Highlights the exact states and shipping routes with the highest delivery delays',
          imageUrl: '/projects/olist-regional.jpg', imageWidth: 1280, imageHeight: 1221,
          imageAlt: 'Olist regional delay breakdown comparing late deliveries across 27 Brazilian states',
        },
        {
          kicker: 'delay trends', title: 'visual time filters',
          detail: 'Lets teams slice late orders by region and timeframe at a glance',
          imageUrl: '/projects/olist-trends.jpg', imageWidth: 1280, imageHeight: 752,
          imageAlt: 'Olist shipment delay trend charts over time with interactive filters',
        },
      ],
      rightMid: [{ kicker: 'hotspots', title: 'delay breakdown' }, { kicker: 'dashboard', title: 'live web charts' }],
      rightBar: { kicker: 'flow', title: 'order history -> delay hotspots -> regional map -> interactive filters' },
    },
  },
  {
    id: 'hubas', toneClass: 'tone-3', category: 'nasa space apps 2026 web map', name: 'hubas',
    liveUrl: 'https://hubas.vercel.app/', liveLabel: 'site', repoUrl: 'https://github.com/watsonjph/MangoSpace',
    logoUrl: '/logos/hubas.png', logoWidth: 737, logoHeight: 212,
    metrics: [
      { value: '76 scans', label: 'Satellite radar maps processed' },
      { value: '6.35 GB', label: 'Earth-observation data mapped' },
      { value: 'team map', label: 'Soil moisture & dam levels' },
    ],
    tags: ['python', 'hdf5', 'typescript', 'github actions', 'shortcut'],
    description: 'Interactive satellite radar map helping visualize soil moisture, dam levels, and farmland water conditions.',
    frame2: {
      leftTiles: [
        { kicker: 'satellite', title: '76 radar scans' },
        { kicker: 'coverage', title: '6.35 gb mapped' },
        { kicker: 'monitoring', title: 'soil & dam water' },
        { kicker: 'challenge', title: 'nasa space apps' },
      ],
      leftShowcase: {
        imageUrl: '/projects/hubas.jpg', imageWidth: 1280, imageHeight: 980,
        imageAlt: 'Hubas live web interface displaying satellite soil water visualization',
        kicker: 'live app', title: 'hubas.vercel.app',
        detail: 'Interactive map comparing soil moisture, dam levels, and farmland water conditions',
      },
      rightTall: [
        { kicker: 'earth data', title: 'soil & dam tracking', detail: 'Turns 76 NASA satellite radar scans into clear visual layers for agriculture' },
        { kicker: 'team effort', title: 'space mangoes', detail: 'Built collaboratively for NASA Space Apps 2026 to make radar maps accessible' },
      ],
      rightMid: [{ kicker: 'layers', title: 'interactive map' }, { kicker: 'focus', title: 'water & crops' }],
      rightBar: { kicker: 'flow', title: 'satellite radar scans -> water & soil layers -> interactive web map' },
    },
  },
  {
    id: 'dailydish', toneClass: 'tone-4', category: 'mobile meal & ai nutrition app', name: 'dailydish',
    repoUrl: 'https://github.com/Jbpm3/DailyDish',
    logoUrl: '/logos/dailydish.png', logoWidth: 894, logoHeight: 348,
    metrics: [
      { value: 'ai nutrition', label: 'Instant calorie & macro estimates' },
      { value: 'meal recaps', label: 'Daily calories, macros & goals' },
      { value: 'ios + android', label: 'Reusable recipes on mobile' },
    ],
    tags: ['react native', 'expo', 'typescript', 'gemini ai', 'supabase', 'postgresql', 'clerk'],
    description: 'Mobile meal planner combining daily meal logging, calorie and macro recaps, reusable recipes, and AI nutrition estimates.',
    frame2: {
      leftTiles: [
        { kicker: 'logging', title: 'daily meal log' },
        { kicker: 'recaps', title: 'calorie & macro goals' },
        { kicker: 'recipes', title: 'one-tap reuse' },
        { kicker: 'ai assist', title: 'nutrition estimator' },
      ],
      leftShowcase: {
        imageUrl: '/projects/dailydish.jpg',
        imageAlt: 'DailyDish mobile app showcase displaying Home Dashboard, Today Progress, and My Recipes screens',
        kicker: 'mobile app', title: 'home, progress & recipes',
        detail: 'Brings daily meal logging, calorie totals, macros, and reusable recipes into one mobile experience',
      },
      rightTall: [
        {
          kicker: 'dailydish ai', title: 'ai nutrition chat',
          detail: 'Estimates calories and macros from quick meal prompts or food photos',
          imageUrl: '/projects/dailydish-ai.jpg', imageWidth: 640, imageHeight: 800,
          imageAlt: 'DailyDish AI Chat screen estimating calories and macros from meal prompts',
        },
        {
          kicker: 'my recipes', title: 'reusable meal cards',
          detail: 'Save favorite meals with ingredients and macros to log again in one tap',
          imageUrl: '/projects/dailydish-recipes.jpg', imageWidth: 640, imageHeight: 800,
          imageAlt: 'DailyDish My Recipes library showing saved meal cards with macros',
        },
      ],
      rightMid: [{ kicker: 'platforms', title: 'ios & android' }, { kicker: 'sync', title: 'offline-ready' }],
      rightBar: {
        kicker: 'recipe builder', title: 'custom recipes with one-tap ai nutrition estimates',
        imageUrl: '/projects/dailydish-builder.jpg', imageWidth: 1280, imageHeight: 800,
        imageAlt: 'DailyDish Add Recipe screen with AI Estimate alongside the Home Dashboard',
      },
    },
  },
] as const;

export const STACK_TILES: readonly StackTile[] = [
  { id: 'languages', label: 'languages', items: 'python / sql / typescript', surface: 'glass', row: 1, hero: false, delayMs: 0 },
  { id: 'data', label: 'data', items: 'postgresql / psycopg / pandas / hdf5', surface: 'cream', row: 1, hero: false, delayMs: 70 },
  { id: 'backend', label: 'backend', items: 'fastapi / node.js / rest / pytest', surface: 'coral', row: 1, hero: false, delayMs: 140 },
  { id: 'interface', label: 'interface', items: 'react / typescript / vite / streamlit', surface: 'coral', row: 2, hero: true, delayMs: 40 },
  { id: 'infra', label: 'infra', items: 'vercel / neon / github actions', surface: 'glass', row: 2, hero: false, delayMs: 110 },
] as const;

export const CREDENTIALS = {
  heading: 'credentials',
  period: '2025 – 2026',
  items: [
    { id: 'cisco-jr-cyber', title: 'Junior CyberSecurity Analyst', issuer: 'Cisco Networking Academy', issuerKey: 'cisco', date: 'Dec 2026', url: 'https://www.credly.com/badges/b7bd24a0-a428-4dac-9d4f-6bbd577d37bf' },
    { id: 'nasa-space-apps-2026', title: 'NASA Space Apps Challenge 2026', issuer: 'NASA', issuerKey: 'nasa', date: 'Nov 2026', url: 'https://www.spaceappschallenge.org/2026/find-a-team/space-mangoes/?tab=project' },
    { id: 'datacamp-ade', title: 'Associate Data Engineer', issuer: 'DataCamp', issuerKey: 'datacamp', date: 'Nov 2026', url: 'https://www.datacamp.com/completed/statement-of-accomplishment/track/684fd7879027d9aa3e0bf97f8a5d36cd1afe5005' },
    { id: 'cisco-intro-cyber', title: 'Introduction to Cybersecurity', issuer: 'Cisco Networking Academy', issuerKey: 'cisco', date: 'Aug 2026', url: 'https://www.credly.com/badges/d3c5aff1-6706-4f51-9407-e8489579becb' },
    { id: 'cisco-ccna-srwe', title: 'CCNA: Switching, Routing, and Wireless Essentials', issuer: 'Cisco Networking Academy', issuerKey: 'cisco', date: 'Jan 2026', url: 'https://www.credly.com/badges/5d187ea3-7a94-40d0-ac38-0558e02fd235' },
    { id: 'cisco-ccna-itn', title: 'CCNA: Introduction to Networks', issuer: 'Cisco Networking Academy', issuerKey: 'cisco', date: 'May 2025', url: 'https://www.credly.com/badges/62f95328-cf60-4dfb-b381-94a02509d6a7' },
  ] satisfies readonly CredentialItem[],
} as const;

export const EXPERIENCE: readonly ExperienceItem[] = [
  {
    id: 'knowles', organization: 'knowles corporation', role: 'data analytics intern',
    dates: 'Jan 2024 – Feb 2024', location: 'lapu-lapu, ph', logoUrl: '/logos/knowles.png',
    summary: 'Analyzed electronics manufacturing datasets in Excel PivotTables to deliver visual summary reports.',
    tags: ['excel', 'pivottables', 'analytics'], delayMs: 0,
  },
  {
    id: 'usc', organization: 'university of san carlos', role: 'b.s. in computer science',
    dates: 'Aug 2024 – Jun 2027', location: 'cebu, ph', logoUrl: '/logos/usc.png',
    summary: 'Completed core CS coursework spanning data structures & algorithms, software engineering, app development, data analytics, information management, operating systems, security, and networks.',
    tags: ['data structures & algorithms', 'software engineering', 'app development', 'information management', 'data analytics', 'operating systems', 'information security', 'computer networks'],
    delayMs: 80,
  },
] as const;
