/**
 * Counter uses local notifications only (docs/08, D-028). expo-notifications'
 * config plugin is auto-applied by prebuild and unconditionally writes the
 * `aps-environment` (push) entitlement, which V1 must not ship. This removes it
 * and any remote-notification background mode after every other plugin ran.
 */
const { withEntitlementsPlist, withInfoPlist } = require('expo/config-plugins');

module.exports = function withLocalNotificationsOnly(config) {
  config = withEntitlementsPlist(config, (cfg) => {
    delete cfg.modResults['aps-environment'];
    return cfg;
  });
  config = withInfoPlist(config, (cfg) => {
    const modes = cfg.modResults.UIBackgroundModes;
    if (Array.isArray(modes)) {
      const kept = modes.filter((m) => m !== 'remote-notification' && m !== 'audio');
      if (kept.length) cfg.modResults.UIBackgroundModes = kept;
      else delete cfg.modResults.UIBackgroundModes;
    }
    return cfg;
  });
  return config;
};
