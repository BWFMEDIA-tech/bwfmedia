import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import config from '../../capacitor.config';

describe('Tunevio native release configuration', () => {
  it('uses the supplied Apple Team ID unless GitHub overrides it', () => {
    const workflow = readFileSync('.github/workflows/ios-testflight.yml', 'utf8');
    expect(workflow).toContain("APPLE_TEAM_ID: ${{ vars.APPLE_TEAM_ID || '6V4844R2VV' }}");
  });
  it('uses com.tunevio.app in Capacitor and both native configurations', () => {
    expect(config.appId).toBe('com.tunevio.app');
    const project = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');
    expect(project.match(/PRODUCT_BUNDLE_IDENTIFIER = com\.tunevio\.app;/g)).toHaveLength(2);
    expect(project).not.toContain('app.lovable.tunevio');
  });
  it('loads the existing production site securely, not a bundled server build', () => {
    expect(config.server?.url).toBe('https://tunevio.com');
    expect(config.server?.cleartext).toBe(false);
    expect(config.webDir).toBe('native-web');
    expect(readFileSync('native-web/index.html', 'utf8')).not.toContain('<script');
  });
});
