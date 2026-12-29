export type SectionId = 'home' | 'projects' | 'about' | 'contact';

export interface NavItem {
  readonly id: SectionId;
  readonly label: string;
  readonly href: `#${SectionId}`;
}

export interface ProjectMetric {
  readonly value: string;
  readonly label: string;
}

export interface DeviceChartBar {
  readonly x: number;
  readonly y: number;
  readonly height: number;
  readonly accent: boolean;
}

export interface DeviceKpi {
  readonly x: number;
  readonly value: string;
  readonly label: string;
}

export interface Frame2Tile {
  readonly kicker: string;
  readonly title: string;
  readonly detail?: string;
}

export interface ProjectFrame2 {
  readonly leftTiles: readonly [Frame2Tile, Frame2Tile, Frame2Tile, Frame2Tile];
  readonly leftShowcase: {
    readonly imageUrl?: string;
    readonly imageAlt?: string;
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
  readonly liveUrl: string;
  readonly liveLabel: 'site' | 'repo';
  readonly repoUrl: string;
  readonly metrics: readonly [ProjectMetric, ProjectMetric, ProjectMetric];
  readonly tags: readonly string[];
  readonly description: string;
  readonly frame2: ProjectFrame2;
  readonly device: {
    readonly statusLeft: string;
    readonly statusRight: string;
    readonly kicker: string;
    readonly heading: string;
    readonly bars: readonly DeviceChartBar[];
    readonly kpis: readonly [DeviceKpi, DeviceKpi, DeviceKpi];
    readonly line1: string;
    readonly line2: string;
  };
}

export type StackTileSurface = 'glass' | 'cream' | 'coral';

export interface StackTile {
  readonly id: string;
  readonly label: string;
  readonly items: string;
  readonly surface: StackTileSurface;
  readonly row: 1 | 2;
  readonly hero: boolean;
  readonly delayMs: number;
}

export type CredentialIssuer = 'cisco' | 'nasa' | 'datacamp' | 'accenture';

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
  readonly summary: string;
  readonly tags: readonly string[];
  readonly delayMs: number;
}

export const PROFILE = {
  firstNameLine: 'josh bernard',
  lastNameLine: 'magsipoc',
  workTitle: 'ai, data & full-stack engineer',
  contactLabel: "let's talk",
  email: 'joshmags12@gmail.com',
  linkedinUrl: 'https://www.linkedin.com/in/josh-bernard-magsipoc-12b78a2b1',
  githubUrl: 'https://github.com/Jbpm3',
  copyright: '2026 © — Josh Bernard Magsipoc',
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
    id: 'roshan-pit',
    toneClass: 'tone-1',
    category: 'full-stack data & analytics platform',
    name: 'roshan pit',
    liveUrl: 'https://roshanpit.vercel.app/',
    liveLabel: 'site',
    repoUrl: 'https://github.com/Jbpm3/roshanpit',
    metrics: [
      { value: '24h ttl', label: 'Batch sync & LifoQueue pool' },
      { value: '10 routes', label: 'Parameterized FastAPI SQL routes' },
      { value: '50 pytest', label: 'GitHub Actions CI & probes' },
    ],
    tags: ['python', 'postgresql', 'psycopg 3', 'fastapi', 'react', 'typescript', 'vercel'],
    description:
      'Full-stack Dota 2 analytics syncing OpenDota matches into Neon PostgreSQL with FastAPI and React.',
    frame2: {
      leftTiles: [
        { kicker: 'ingestion', title: '24h ttl cache' },
        { kicker: 'postgres', title: 'idempotent upserts' },
        { kicker: 'pooling', title: 'lifoqueue locks' },
        { kicker: 'quality', title: '50 pytest ci' },
      ],
      leftShowcase: {
        imageUrl: '/projects/roshanpit.jpg',
        imageAlt: 'Roshan Pit live web interface showing player search and analytics views',
        kicker: 'live deployment',
        title: 'roshanpit.vercel.app',
        detail: 'Overview, Heroes, Matches, and Insights backed by Neon PostgreSQL',
      },
      rightTall: [
        {
          kicker: 'sql analytics',
          title: 'lag() trends & allowlists',
          detail: '10 parameterized FastAPI endpoints with composite indexing',
        },
        {
          kicker: 'reliability',
          title: '/health/ready probes',
          detail: 'COALESCE backfilling, RETURNING xmax, and per-account sync locks',
        },
      ],
      rightMid: [
        { kicker: 'frontend', title: 'react + ts' },
        { kicker: 'database', title: 'neon postgres' },
      ],
      rightBar: {
        kicker: 'architecture',
        title: 'opendota api -> python etl -> neon postgres -> fastapi -> react',
      },
    },
    device: {
      statusLeft: 'roshanpit',
      statusRight: '50 tests',
      kicker: 'opendota etl + neon postgres',
      heading: 'Match Analytics Pipeline',
      bars: [
        { x: 52, y: 176, height: 44, accent: false },
        { x: 92, y: 160, height: 60, accent: false },
        { x: 132, y: 142, height: 78, accent: true },
        { x: 172, y: 168, height: 52, accent: false },
        { x: 212, y: 138, height: 82, accent: true },
        { x: 252, y: 154, height: 66, accent: false },
      ],
      kpis: [
        { x: 36, value: '24h ttl', label: 'sync locks' },
        { x: 142, value: '10 routes', label: 'fastapi sql' },
        { x: 242, value: '4 views', label: 'react + ts' },
      ],
      line1: '/health/ready + LifoQueue pool',
      line2: 'ON CONFLICT DO UPDATE upserts',
    },
  },
  {
    id: 'olist-delay-analysis',
    toneClass: 'tone-2',
    category: 'sql & python analytics dashboard',
    name: 'olist delay analysis',
    liveUrl: 'https://olist-shipment-delay-analysis.streamlit.app/',
    liveLabel: 'site',
    repoUrl: 'https://github.com/Jbpm3/olist-shipment-delay-analysis',
    metrics: [
      { value: '99,441', label: 'Orders modeled in PostgreSQL' },
      { value: '96,470', label: 'Delivered orders via CTEs' },
      { value: `${OLIST_LATE_RATE_PCT}%`, label: 'Verified late-delivery rate' },
    ],
    tags: ['postgresql', 'sql', 'python', 'pandas', 'sqlalchemy', 'streamlit'],
    description:
      'PostgreSQL and Python delivery-delay audit across 99,441 Brazilian e-commerce orders with a Streamlit dashboard.',
    frame2: {
      leftTiles: [
        { kicker: 'dataset', title: '99,441 orders' },
        { kicker: 'modeling', title: 'multi-table joins' },
        { kicker: 'cohorts', title: 'sql ctes' },
        { kicker: 'checks', title: 'anomaly qa' },
      ],
      leftShowcase: {
        kicker: 'verified analytics',
        title: 'olist shipment delay audit',
        detail: '96,470 delivered orders audited across 27 Brazilian states via PostgreSQL & Python',
      },
      rightTall: [
        {
          kicker: 'late rate',
          title: `${OLIST_LATE_RATE_PCT}% delayed`,
          detail: 'Quantified carrier & regional delay bottlenecks using window functions',
        },
        {
          kicker: 'automation',
          title: 'pandas + sqlalchemy',
          detail: 'Automated Python extraction, validation, and interactive Streamlit views',
        },
      ],
      rightMid: [
        { kicker: 'coverage', title: '27 states' },
        { kicker: 'delivery', title: 'streamlit ui' },
      ],
      rightBar: {
        kicker: 'pipeline',
        title: 'raw csv -> postgresql schema -> cte audit -> python -> streamlit',
      },
    },
    device: {
      statusLeft: 'streamlit',
      statusRight: '27 states',
      kicker: 'postgresql ctes + window sql',
      heading: 'Olist Delivery Delay Audit',
      bars: [
        { x: 52, y: 184, height: 36, accent: false },
        { x: 92, y: 168, height: 52, accent: false },
        { x: 132, y: 156, height: 64, accent: false },
        { x: 172, y: 138, height: 82, accent: true },
        { x: 212, y: 162, height: 58, accent: false },
        { x: 252, y: 176, height: 44, accent: false },
      ],
      kpis: [
        { x: 36, value: '99,441', label: 'orders' },
        { x: 136, value: '96,470', label: 'delivered' },
        { x: 238, value: '27 states', label: 'sql audit' },
      ],
      line1: 'Multi-table joins + CTE cohorts',
      line2: 'Automated anomaly checks in Python',
    },
  },
  {
    id: 'hubas',
    toneClass: 'tone-3',
    category: 'nasa space apps 2026',
    name: 'hubas',
    liveUrl: 'https://hubas.vercel.app/',
    liveLabel: 'site',
    repoUrl: 'https://github.com/watsonjph/MangoSpace',
    metrics: [
      { value: '76 granules', label: 'NISAR HDF5 files validated' },
      { value: '6.35 GB', label: 'Radar dataset for web UI' },
      { value: 'ci & prs', label: 'GitHub Actions & Shortcut' },
    ],
    tags: ['python', 'hdf5', 'typescript', 'github actions', 'shortcut'],
    description:
      'Python NISAR satellite radar ingestion validating 76 HDF5 granules for agricultural water visualization.',
    frame2: {
      leftTiles: [
        { kicker: 'satellite', title: '76 hdf5 files' },
        { kicker: 'volume', title: '6.35 gb sar' },
        { kicker: 'workflow', title: 'github actions' },
        { kicker: 'tracking', title: 'shortcut prs' },
      ],
      leftShowcase: {
        imageUrl: '/projects/hubas.jpg',
        imageAlt: 'Hubas live web interface displaying MapLibre soil water visualization before El Nino',
        kicker: 'live deployment',
        title: 'hubas.vercel.app',
        detail: 'Soil water, dam, and rice radar visualization for NASA Space Apps 2026',
      },
      rightTall: [
        {
          kicker: 'ingestion',
          title: 'nisar python qa',
          detail: 'Automated validation across 76 HDF5 granules powering map layers',
        },
        {
          kicker: 'team build',
          title: 'space mangoes',
          detail: 'Shipped with pull requests, CI checks, and Shortcut sprint tracking',
        },
      ],
      rightMid: [
        { kicker: 'mapping', title: 'maplibre ui' },
        { kicker: 'format', title: 'hdf5 radar' },
      ],
      rightBar: {
        kicker: 'pipeline',
        title: 'nisar hdf5 granules -> python validation -> web radar visualization',
      },
    },
    device: {
      statusLeft: 'hubas',
      statusRight: 'nisar + sar',
      kicker: 'nasa space apps 2026',
      heading: 'Soil Moisture & Dam SAR',
      bars: [
        { x: 52, y: 146, height: 74, accent: true },
        { x: 92, y: 166, height: 54, accent: false },
        { x: 132, y: 156, height: 64, accent: false },
        { x: 172, y: 140, height: 80, accent: true },
        { x: 212, y: 172, height: 48, accent: false },
        { x: 252, y: 152, height: 68, accent: false },
      ],
      kpis: [
        { x: 36, value: '76 files', label: 'hdf5 granules' },
        { x: 138, value: '6.35 GB', label: 'validated' },
        { x: 236, value: 'ci / pr', label: 'team build' },
      ],
      line1: 'Python NISAR ingestion + QA',
      line2: 'GitHub Actions CI + Shortcut',
    },
  },
  {
    id: 'dailydish',
    toneClass: 'tone-4',
    category: 'mobile frontend contribution',
    name: 'dailydish',
    liveUrl: 'https://github.com/Jbpm3/DailyDish',
    liveLabel: 'repo',
    repoUrl: 'https://github.com/Jbpm3/DailyDish',
    metrics: [
      { value: 'react native', label: 'Cross-platform mobile UI flows' },
      { value: 'typescript', label: 'Typed component state contracts' },
      { value: 'expo', label: 'AI nutrition tracking workflow' },
    ],
    tags: ['react native', 'typescript', 'expo', 'mobile ui'],
    description:
      'AI-featured React Native and Expo mobile application for daily meal and nutrition logging.',
    frame2: {
      leftTiles: [
        { kicker: 'platform', title: 'react native' },
        { kicker: 'tooling', title: 'expo workflow' },
        { kicker: 'contracts', title: 'typed ts props' },
        { kicker: 'focus', title: 'meal logging' },
      ],
      leftShowcase: {
        kicker: 'mobile coursework',
        title: 'dailydish expo frontend',
        detail: 'Cross-platform calorie and nutrition tracking screens built with TypeScript',
      },
      rightTall: [
        {
          kicker: 'ui screens',
          title: 'logging flows',
          detail: 'Contributed structured mobile meal-entry views and navigation states',
        },
        {
          kicker: 'type safety',
          title: 'state contracts',
          detail: 'Consistent TypeScript interfaces across shared mobile UI components',
        },
      ],
      rightMid: [
        { kicker: 'runtime', title: 'ios + android' },
        { kicker: 'collab', title: 'team repo' },
      ],
      rightBar: {
        kicker: 'stack',
        title: 'react native -> typescript -> expo mobile ui',
      },
    },
    device: {
      statusLeft: '9:41',
      statusRight: 'expo ts',
      kicker: 'ai-featured nutrition log',
      heading: 'DailyDish Mobile UI',
      bars: [
        { x: 52, y: 170, height: 50, accent: false },
        { x: 92, y: 144, height: 76, accent: true },
        { x: 132, y: 160, height: 60, accent: false },
        { x: 172, y: 154, height: 66, accent: false },
        { x: 212, y: 140, height: 80, accent: true },
        { x: 252, y: 166, height: 54, accent: false },
      ],
      kpis: [
        { x: 36, value: 'react', label: 'native ui' },
        { x: 136, value: 'typed', label: 'ts state' },
        { x: 236, value: 'expo', label: 'mobile' },
      ],
      line1: 'Meal-logging views & flows',
      line2: 'Typed props & component contracts',
    },
  },
] as const;

export const STACK_TILES: readonly StackTile[] = [
  {
    id: 'languages',
    label: 'languages',
    items: 'python / sql / ts',
    surface: 'glass',
    row: 1,
    hero: false,
    delayMs: 0,
  },
  {
    id: 'data',
    label: 'data',
    items: 'postgresql / psycopg / pandas / hdf5',
    surface: 'cream',
    row: 1,
    hero: false,
    delayMs: 70,
  },
  {
    id: 'backend',
    label: 'backend',
    items: 'fastapi / node.js / rest / pytest',
    surface: 'coral',
    row: 1,
    hero: false,
    delayMs: 140,
  },
  {
    id: 'interface',
    label: 'interface',
    items: 'react / typescript / vite / streamlit',
    surface: 'coral',
    row: 2,
    hero: true,
    delayMs: 40,
  },
  {
    id: 'infra',
    label: 'infra',
    items: 'vercel / neon / github actions',
    surface: 'glass',
    row: 2,
    hero: false,
    delayMs: 110,
  },
] as const;

export const CREDENTIALS = {
  heading: 'credentials',
  period: '2025 – 2026',
  items: [
    {
      id: 'cisco-jr-cyber',
      title: 'Junior CyberSecurity Analyst',
      issuer: 'Cisco Networking Academy',
      issuerKey: 'cisco',
      date: 'Dec 2026',
      url: 'https://www.credly.com/badges/b7bd24a0-a428-4dac-9d4f-6bbd577d37bf',
    },
    {
      id: 'nasa-space-apps-2026',
      title: 'NASA Space Apps Challenge 2026',
      issuer: 'NASA',
      issuerKey: 'nasa',
      date: 'Nov 2026',
      url: 'https://www.spaceappschallenge.org/2026/find-a-team/space-mangoes/?tab=project',
    },
    {
      id: 'datacamp-ade',
      title: 'Associate Data Engineer',
      issuer: 'DataCamp',
      issuerKey: 'datacamp',
      date: 'Nov 2026',
      url: 'https://www.datacamp.com/completed/statement-of-accomplishment/track/684fd7879027d9aa3e0bf97f8a5d36cd1afe5005',
    },
    {
      id: 'cisco-intro-cyber',
      title: 'Introduction to Cybersecurity',
      issuer: 'Cisco Networking Academy',
      issuerKey: 'cisco',
      date: 'Aug 2026',
      url: 'https://www.credly.com/badges/d3c5aff1-6706-4f51-9407-e8489579becb',
    },
    {
      id: 'cisco-ccna-srwe',
      title: 'CCNA: Switching, Routing, and Wireless Essentials',
      issuer: 'Cisco Networking Academy',
      issuerKey: 'cisco',
      date: 'Jan 2026',
      url: 'https://www.credly.com/badges/5d187ea3-7a94-40d0-ac38-0558e02fd235',
    },
    {
      id: 'cisco-ccna-itn',
      title: 'CCNA: Introduction to Networks',
      issuer: 'Cisco Networking Academy',
      issuerKey: 'cisco',
      date: 'May 2025',
      url: 'https://www.credly.com/badges/62f95328-cf60-4dfb-b381-94a02509d6a7',
    },
    {
      id: 'accenture-s2s',
      title: 'Skills To Succeed Academy',
      issuer: 'Accenture',
      issuerKey: 'accenture',
      date: 'May 2025',
      url: 'https://www.linkedin.com/in/josh-bernard-magsipoc-12b78a2b1/overlay/Certifications/761648430/treasury/?profileId=ACoAAEsLMDMBHJhJf5df9v4UOyKUH3gIwOtsIUM',
    },
  ] satisfies readonly CredentialItem[],
} as const;

export const EXPERIENCE: readonly ExperienceItem[] = [
  {
    id: 'knowles',
    organization: 'knowles corporation',
    role: 'data analytics intern',
    dates: 'Jan 2024 – Feb 2024',
    location: 'lapu-lapu, ph',
    summary:
      'Analyzed electronics manufacturing datasets in Excel PivotTables to deliver visual summary reports.',
    tags: ['excel', 'pivottables', 'analytics'],
    delayMs: 0,
  },
  {
    id: 'usc',
    organization: 'university of san carlos',
    role: 'b.s. in computer science',
    dates: 'Aug 2024 – Jun 2027',
    location: 'cebu, ph',
    summary:
      'Core systems coursework across databases, algorithms, operating systems, and computer networks.',
    tags: ['databases', 'algorithms', 'systems', 'networks'],
    delayMs: 80,
  },
] as const;
