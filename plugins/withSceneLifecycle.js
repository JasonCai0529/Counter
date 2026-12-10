/**
 * iOS 27 stops any app built with its SDK at launch unless it adopts the
 * UIScene life cycle (D-047). Expo SDK 57 ships the pieces, `ExpoAppSceneDelegate`
 * (Objective-C name `EXExpoAppSceneDelegate`) and `ExpoReactNativeFactoryProvider`,
 * but its app template doesn't wire them up yet. This plugin does, at prebuild:
 *
 * - Info.plist: a single-window `UIApplicationSceneManifest` whose scene
 *   delegate is Expo's.
 * - AppDelegate.swift: conforms to `ExpoReactNativeFactoryProvider` and stops
 *   creating its own window; the scene delegate creates the window from the
 *   connecting scene and starts React Native in it with the factory the app
 *   delegate made.
 *
 * Idempotent: running prebuild again changes nothing.
 */
const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');

const SCENE_MANIFEST = {
  UIApplicationSupportsMultipleScenes: false,
  UISceneConfigurations: {
    UIWindowSceneSessionRoleApplication: [
      {
        UISceneConfigurationName: 'Default Configuration',
        UISceneDelegateClassName: 'EXExpoAppSceneDelegate',
      },
    ],
  },
};

const CLASS_LINE = 'class AppDelegate: ExpoAppDelegate {';
const CLASS_LINE_SCENES = 'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {';

// The template starts React Native into a window it makes itself.
const WINDOW_START =
  /#if os\(iOS\) \|\| os\(tvOS\)\s*\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\s*\n\s*factory\.startReactNative\(\s*\n\s*withModuleName: "main",\s*\n\s*in: window,\s*\n\s*launchOptions: launchOptions\)\s*\n\s*#endif\s*\n/;
const WINDOW_NOTE =
  '    // The scene delegate (EXExpoAppSceneDelegate) creates the window and starts\n' +
  '    // React Native in it with this factory (iOS 27 scene life cycle, D-047).\n';

function adoptScenes(src) {
  let out = src;
  if (!out.includes(CLASS_LINE_SCENES)) {
    if (!out.includes(CLASS_LINE)) {
      throw new Error('withSceneLifecycle: AppDelegate class declaration not found.');
    }
    out = out.replace(CLASS_LINE, CLASS_LINE_SCENES);
  }
  if (WINDOW_START.test(out)) {
    out = out.replace(WINDOW_START, WINDOW_NOTE);
  } else if (!out.includes(WINDOW_NOTE)) {
    throw new Error('withSceneLifecycle: AppDelegate window start-up block not found.');
  }
  return out;
}

module.exports = function withSceneLifecycle(config) {
  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = SCENE_MANIFEST;
    return cfg;
  });
  config = withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== 'swift') {
      throw new Error('withSceneLifecycle: expected a Swift AppDelegate.');
    }
    cfg.modResults.contents = adoptScenes(cfg.modResults.contents);
    return cfg;
  });
  return config;
};

module.exports.adoptScenes = adoptScenes;
