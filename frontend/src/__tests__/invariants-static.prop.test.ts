import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CREDENTIALS, EXPERIENCE, PROFILE, PROJECTS } from '../data/portfolio';

const FRONTEND_ROOT = resolve(__dirname, '..', '..');
const SRC_DIR = join(FRONTEND_ROOT, 'src');
const PUBLIC_DIR = join(FRONTEND_ROOT, 'public');

function walkFiles(dir: string, ext: RegExp): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === '__tests__') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walkFiles(full, ext));
    else if (ext.test(name)) out.push(full);
  }
  return out;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

function luminance([r, g, b]: [number, number, number]): number {
  const ch = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * (ch[0] ?? 0) + 0.7152 * (ch[1] ?? 0) + 0.0722 * (ch[2] ?? 0);
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = luminance(hexToRgb(hexA));
  const l2 = luminance(hexToRgb(hexB));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Static architecture, accessibility, asset & content invariants (O-01..O-56, QA-01..QA-14)', () => {
  const cssFiles = walkFiles(SRC_DIR, /\.css$/);
  const tsxFiles = walkFiles(SRC_DIR, /\.tsx$/);
  const tokensCss = readFileSync(join(SRC_DIR, 'styles', 'tokens.css'), 'utf8');
  const globalCss = readFileSync(join(SRC_DIR, 'styles', 'global.css'), 'utf8');
  const stackCss = readFileSync(join(SRC_DIR, 'components', 'StackBento.css'), 'utf8');
  const heroTsx = readFileSync(join(SRC_DIR, 'components', 'HeroSection.tsx'), 'utf8');
  const heroCss = readFileSync(join(SRC_DIR, 'components', 'HeroSection.css'), 'utf8');
  const appTsx = readFileSync(join(SRC_DIR, 'App.tsx'), 'utf8');
  const railTsx = readFileSync(join(SRC_DIR, 'components', 'PageNavDots.tsx'), 'utf8');
  const portfolioTs = readFileSync(join(SRC_DIR, 'data', 'portfolio.ts'), 'utf8');

  it('uses data-revealed + individual translate on .js .reveal (O-14, O-44)', () => {
    expect(globalCss).toContain(".js .reveal[data-revealed='true']");
    expect(globalCss).toContain('translate: 0 22px');
    expect(globalCss).toContain('translate: 0 0');
    expect(globalCss).not.toMatch(/\.js\s+\.reveal[^{]*\{[^}]*transform:/);
  });

  it('preserves intentional removals: no #heading-stack scrim (O-15), no .intro-bio (O-16), no bg-hd.jpg or device-svg (O-56)', () => {
    expect(stackCss).not.toContain('.stack-heading::before');
    expect(tokensCss).not.toContain('--surface-heading-scrim');
    expect(heroTsx).not.toContain('intro-bio');
    expect(heroCss).not.toContain('intro-bio');
    expect(existsSync(join(PUBLIC_DIR, 'assets', 'bg-hd.jpg'))).toBe(false);
    for (const f of [...tsxFiles, ...cssFiles]) {
      expect(readFileSync(f, 'utf8')).not.toContain('device-svg');
    }
    expect(appTsx).toMatch(/lazy\(\(\)\s*=>\s*import\(['"]\.\/components\/ProjectModal['"]\)/);
  });

  it('enforces loading="lazy", decoding="async", width & height on 100% of <img> tags and verifies all public assets exist (O-46..O-48, O-56)', () => {
    let imgCount = 0;
    for (const f of tsxFiles) {
      const src = readFileSync(f, 'utf8');
      const matches = src.match(/<img[\s\S]*?\/>/g) ?? [];
      for (const tag of matches) {
        imgCount += 1;
        expect(tag, `Missing loading="lazy" in ${f}`).toContain('loading="lazy"');
        expect(tag, `Missing decoding="async" in ${f}`).toContain('decoding="async"');
        expect(tag, `Missing width in ${f}`).toMatch(/width=/);
        expect(tag, `Missing height in ${f}`).toMatch(/height=/);
      }
    }
    expect(imgCount).toBeGreaterThanOrEqual(5);

    const referencedPaths: string[] = [PROFILE.resumeUrl];
    for (const p of PROJECTS) {
      referencedPaths.push(p.logoUrl);
      if (p.frame2.leftShowcase.imageUrl) referencedPaths.push(p.frame2.leftShowcase.imageUrl);
      for (const t of [...p.frame2.rightTall, p.frame2.rightBar]) {
        if (t.imageUrl) referencedPaths.push(t.imageUrl);
      }
    }
    for (const exp of EXPERIENCE) referencedPaths.push(exp.logoUrl);

    for (const rel of referencedPaths) {
      expect(existsSync(join(PUBLIC_DIR, rel.replace(/^\//, ''))), `Missing asset ${rel}`).toBe(true);
    }
  });

  it('enforces zero raw hex/rgba outside tokens.css, zero forbidden @keyframes names, and zero layout-property transitions', () => {
    for (const f of cssFiles) {
      const css = readFileSync(f, 'utf8');
      if (!f.endsWith('tokens.css')) {
        expect(css, `Raw hex literal in ${f}`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
        expect(css, `Raw rgb/rgba literal in ${f}`).not.toMatch(/\brgba?\s*\(/i);
      }
      const kfMatches = [...css.matchAll(/@keyframes\s+([a-z0-9_-]+)/gi)];
      for (const m of kfMatches) {
        expect(m[1], `Forbidden keyframe name in ${f}`).not.toMatch(/bounce|pulse|ping|glow|breathe/i);
      }
      const transMatches = [...css.matchAll(/transition\s*:([^;]+);/gi)];
      for (const m of transMatches) {
        const val = m[1] ?? '';
        expect(val, `Layout property transition in ${f}: ${val}`).not.toMatch(/\b(width|height|top|left|right|bottom|margin|padding)\b/i);
      }
    }
  });

  it('meets WCAG AA contrast on core token pairs and uses behavior: instant in PageNavDots (QA-01..QA-13)', () => {
    const tokenMap = new Map<string, string>();
    for (const m of tokensCss.matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\s*;/g)) {
      if (m[1] && m[2]) tokenMap.set(m[1], m[2]);
    }
    const get = (k: string) => {
      const v = tokenMap.get(k);
      expect(v, `Missing hex token ${k}`).toBeDefined();
      return v ?? '#000000';
    };

    expect(contrastRatio(get('--primary-50'), get('--primary-900'))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(get('--primary-900'), get('--primary-100'))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(get('--primary-900'), get('--accent-500'))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(get('--primary-800'), get('--primary-100'))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(get('--primary-200'), get('--primary-900'))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(get('--ink-display-light'), get('--primary-600'))).toBeGreaterThanOrEqual(4.5);

    expect(railTsx).toContain("behavior: 'instant'");
    expect(railTsx).not.toMatch(/window\.scrollTo\(\{[^}]*behavior:\s*'auto'/);
  });

  it('retains all 6 verified LinkedIn credentials and zero placeholders/jargon (O-24, O-35, O-63, QA-05)', () => {
    expect(CREDENTIALS.items).toHaveLength(6);
    for (const c of CREDENTIALS.items) {
      expect(c.url).toMatch(/^https:\/\//);
      expect(c.title.length).toBeGreaterThan(3);
    }
    expect(PROFILE.email).toBe('joshmags12@gmail.com');
    expect(PROFILE.copyright).toBe(`${new Date().getFullYear()} © — Josh Bernard Magsipoc`);
    expect(portfolioTs).not.toMatch(/hello@jbpm\.com|LifoQueue|RETURNING xmax|COALESCE|\bcodex\b/i);
  });
});
