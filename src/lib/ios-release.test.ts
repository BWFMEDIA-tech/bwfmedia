import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import config from '../../capacitor.config';

describe('Tunevio native release configuration', () => {
  it('keeps the initial native canvas black before the remote logo loads', () => {
    expect(config.backgroundColor).toBe('#000000');
  });
  it('keeps the iOS webview black in either device appearance', () => {
    expect(config.ios?.backgroundColor).toBe('#000000');
  });
  it('regenerates Tunevio branding after Capacitor sync on every release preparation', () => {
    const preparation = readFileSync('scripts/prepare-ios.ts', 'utf8');
    const sync = preparation.indexOf("run('bunx', ['cap', 'sync', 'ios'])");
    const branding = preparation.indexOf("run('python3', ['-B', 'scripts/ios/branding.py'])");
    expect(sync).toBeGreaterThan(-1);
    expect(branding).toBeGreaterThan(sync);
    const workflow = readFileSync('.github/workflows/ios-testflight.yml', 'utf8');
    for (const job of workflow.split('\n  testflight:')) {
      const dependency = job.indexOf('Pillow==11.3.0');
      const prepare = job.indexOf('run: bun scripts/prepare-ios.ts');
      expect(dependency).toBeGreaterThan(-1);
      expect(prepare).toBeGreaterThan(dependency);
    }
  });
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
  it('links the app icon badge plugin into the iPhone app', () => {
    const discovered = JSON.parse(readFileSync('ios/App/App/capacitor.config.json', 'utf8')) as { packageClassList: string[] };
    expect(discovered.packageClassList).toContain('BadgePlugin');
    const swiftPackage = readFileSync('ios/App/CapApp-SPM/Package.swift', 'utf8');
    expect(swiftPackage).toContain('.package(name: "CapawesomeCapacitorBadge", path: "../../../node_modules/@capawesome/capacitor-badge")');
    expect(swiftPackage).toContain('.product(name: "CapawesomeCapacitorBadge", package: "CapawesomeCapacitorBadge")');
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
  it('ships the Tunevio icon in every required size instead of the Capacitor placeholder', () => {
    const dir = 'ios/App/App/Assets.xcassets/AppIcon.appiconset';
    const catalog = JSON.parse(readFileSync(`${dir}/Contents.json`, 'utf8')) as {
      images: { filename: string; idiom: string; scale: string; size: string }[];
    };
    const placeholder = '29e4777e319de3ee5a52c3a8004ec19d0568414004257e36d7c94a077d71c93b';
    for (const image of catalog.images) {
      const file = readFileSync(`${dir}/${image.filename}`);
      const pixels = Math.round(Number.parseFloat(image.size) * Number.parseInt(image.scale, 10));
      expect([image.filename, file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([image.filename, pixels, pixels]);
      // PNG colour type 2 is opaque RGB; Apple rejects icons with transparency.
      expect([image.filename, file[25]]).toEqual([image.filename, 2]);
      expect(createHash('sha256').update(file).digest('hex')).not.toBe(placeholder);
    }
    const slots = catalog.images.map((image) => `${image.idiom} ${image.size}@${image.scale}`);
    expect(slots).toEqual(expect.arrayContaining([
      'iphone 60x60@2x', 'iphone 60x60@3x', 'ipad 76x76@2x', 'ipad 83.5x83.5@2x', 'ios-marketing 1024x1024@1x',
    ]));
    expect(existsSync(`${dir}/AppIcon-512@2x.png`)).toBe(false);
    const project = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');
    expect(project.match(/ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;/g)).toHaveLength(2);
  });
  it('opens on a dark Tunevio launch screen and checks the archived icon before upload', () => {
    const launch = readFileSync('ios/App/App/Base.lproj/LaunchScreen.storyboard', 'utf8');
    expect(launch).toContain('image="Splash"');
    expect(launch).not.toContain('key="backgroundColor" systemColor="systemBackgroundColor"');
    const splash = readFileSync('ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png');
    expect([splash.readUInt32BE(16), splash.readUInt32BE(20), splash[25]]).toEqual([2732, 2732, 2]);
    const workflow = readFileSync('.github/workflows/ios-testflight.yml', 'utf8');
    const check = workflow.indexOf('Verify the archive carries the Tunevio app icon');
    expect(check).toBeGreaterThan(workflow.indexOf('Archive signed iPhone app'));
    expect(check).toBeLessThan(workflow.indexOf('Export signed IPA'));
  });
});
