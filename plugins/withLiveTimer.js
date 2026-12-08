/**
 * The running-timer Live Activity (D-044): a WidgetKit extension that shows a
 * timer Counter's clock on the Lock Screen and in the Dynamic Island while it
 * runs. The extension's sources live in targets/live-timer and are copied into
 * ios/ at prebuild; this adds the target, embeds it in the app and turns on
 * NSSupportsLiveActivities. No push, no App Group, no network.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withInfoPlist, withXcodeProject } = require('expo/config-plugins');

const TARGET = 'LiveTimer';
const SOURCE_DIR = 'targets/live-timer';
const SWIFT_FILES = ['CounterTimerAttributes.swift', 'CounterTimerLiveActivity.swift'];
const DEPLOYMENT_TARGET = '16.4';

function withLiveTimer(config) {
  const bundleId = `${config.ios.bundleIdentifier}.${TARGET}`;
  const team = config.ios.appleTeamId;
  const version = config.version ?? '1.0.0';
  const build = config.ios.buildNumber ?? '1';

  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.NSSupportsLiveActivities = true;
    return cfg;
  });

  config = withDangerousMod(config, [
    'ios',
    (cfg) => {
      const from = path.join(cfg.modRequest.projectRoot, SOURCE_DIR);
      const to = path.join(cfg.modRequest.platformProjectRoot, TARGET);
      fs.mkdirSync(to, { recursive: true });
      for (const file of [...SWIFT_FILES, 'Info.plist']) {
        fs.copyFileSync(path.join(from, file), path.join(to, file));
      }
      return cfg;
    },
  ]);

  config = withXcodeProject(config, (cfg) => {
    const proj = cfg.modResults;
    // Idempotent: prebuild without --clean runs this on an existing project.
    if (proj.pbxTargetByName(`"${TARGET}"`) || proj.pbxTargetByName(TARGET)) return cfg;

    const objects = proj.hash.project.objects;
    objects.PBXTargetDependency = objects.PBXTargetDependency || {};
    objects.PBXContainerItemProxy = objects.PBXContainerItemProxy || {};

    const app = proj.getFirstTarget();
    // Also adds the "Copy Files" (PlugIns) phase that embeds the .appex in the app.
    const target = proj.addTarget(TARGET, 'app_extension', TARGET, bundleId);

    const group = proj.addPbxGroup([...SWIFT_FILES, 'Info.plist'], TARGET, TARGET);
    const mainGroup = proj.getFirstProject().firstProject.mainGroup;
    proj.addToPbxGroup(group.uuid, mainGroup);

    proj.addBuildPhase(SWIFT_FILES, 'PBXSourcesBuildPhase', 'Sources', target.uuid);
    proj.addBuildPhase([], 'PBXResourcesBuildPhase', 'Resources', target.uuid);
    proj.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', target.uuid);
    proj.addTargetDependency(app.uuid, [target.uuid]);

    const configs = proj.pbxXCBuildConfigurationSection();
    for (const key of Object.keys(configs)) {
      const c = configs[key];
      if (typeof c !== 'object' || c.buildSettings?.PRODUCT_NAME !== `"${TARGET}"`) continue;
      Object.assign(c.buildSettings, {
        INFOPLIST_FILE: `${TARGET}/Info.plist`,
        PRODUCT_BUNDLE_IDENTIFIER: bundleId,
        IPHONEOS_DEPLOYMENT_TARGET: DEPLOYMENT_TARGET,
        TARGETED_DEVICE_FAMILY: '1',
        SDKROOT: 'iphoneos',
        SWIFT_VERSION: '5.0',
        CLANG_ENABLE_MODULES: 'YES',
        APPLICATION_EXTENSION_API_ONLY: 'YES',
        GENERATE_INFOPLIST_FILE: 'NO',
        MARKETING_VERSION: version,
        CURRENT_PROJECT_VERSION: build,
        CODE_SIGN_STYLE: 'Automatic',
        ...(team ? { DEVELOPMENT_TEAM: team } : {}),
        LD_RUNPATH_SEARCH_PATHS:
          '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"',
        SWIFT_OPTIMIZATION_LEVEL: c.name === 'Debug' ? '"-Onone"' : '"-O"',
      });
    }
    return cfg;
  });

  return config;
}

module.exports = withLiveTimer;
