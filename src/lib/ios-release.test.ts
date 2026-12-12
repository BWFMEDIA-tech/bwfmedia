import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import config from '../../capacitor.config';

describe('Tunevio native release configuration', () => {
  it('does not apply provisioning or manual signing overrides to Swift packages', () => {
    const workflow = readFileSync('.github/workflows/ios-testflight.yml', 'utf8');
    const archive = workflow.split('xcodebuild -project')[1]?.split('archive\n')[0] ?? '';
    expect(archive).toContain('-scheme App');
    expect(archive).not.toMatch(/PROVISIONING_PROFILE_SPECIFIER|CODE_SIGN_STYLE|DEVELOPMENT_TEAM|CODE_SIGN_IDENTITY|CODE_SIGNING_ALLOWED/);
    expect(workflow).toContain('python3 -B scripts/ios/signing.py');
    expect(workflow).toContain('codesign --verify --deep --strict');
  });
  it('generates native plugin discovery before the required release tests on a clean checkout', () => {
    const workflow = readFileSync('.github/workflows/ios-testflight.yml', 'utf8');
    const securityJob = workflow.split('  testflight:')[0] ?? '';
    const preparation = securityJob.indexOf('run: bun scripts/prepare-ios.ts');
    const releaseTests = securityJob.indexOf('run: bunx vitest run --maxWorkers=2 src/lib/ios-release.test.ts');
    expect(preparation).toBeGreaterThan(-1);
    expect(releaseTests).toBeGreaterThan(preparation);
  });
  it('targets marketing version 1.0.3 in both iOS configurations and the release workflow', () => {
    const project = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');
    expect(project.match(/MARKETING_VERSION = ([^;]+);/g)).toEqual([
      'MARKETING_VERSION = 1.0.3;', 'MARKETING_VERSION = 1.0.3;',
    ]);
    const workflow = readFileSync('.github/workflows/ios-testflight.yml', 'utf8');
    expect(workflow).toContain("default: '1.0.3'");
    expect(workflow).toContain("REQUESTED_VERSION: ${{ inputs.version || '1.0.3' }}");
  });
  it('targets Apple build 3.3 instead of a GitHub run number', () => {
    const project = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');
    expect(project.match(/CURRENT_PROJECT_VERSION = ([^;]+);/g)).toEqual([
      'CURRENT_PROJECT_VERSION = 3.3;', 'CURRENT_PROJECT_VERSION = 3.3;',
    ]);
    const workflow = readFileSync('.github/workflows/ios-testflight.yml', 'utf8');
    expect(workflow).toContain("default: '3.3'");
    expect(workflow).toContain("REQUESTED_BUILD: ${{ inputs.build || '3.3' }}");
    expect(workflow).toContain('echo "BUILD_NUMBER=$REQUESTED_BUILD" >> "$GITHUB_ENV"');
    expect(workflow).not.toContain('BUILD_NUMBER=$GITHUB_RUN_NUMBER');
  });
  it('includes the native authentication plugin in Capacitor discovery and Swift linking', () => {
    const discovered = JSON.parse(readFileSync('ios/App/App/capacitor.config.json', 'utf8')) as { packageClassList: string[] };
    expect(discovered.packageClassList).toContain('TunevioAuthPlugin');
    const swiftPackage = readFileSync('ios/App/CapApp-SPM/Package.swift', 'utf8');
    expect(swiftPackage).toContain('.package(name: "TunevioNativeAuth", path: "../../../node_modules/@tunevio/native-auth")');
    expect(swiftPackage).toContain('.product(name: "TunevioNativeAuth", package: "TunevioNativeAuth")');
  });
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
