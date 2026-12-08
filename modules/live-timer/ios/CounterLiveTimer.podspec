Pod::Spec.new do |s|
  s.name           = 'CounterLiveTimer'
  s.version        = '1.0.0'
  s.summary        = 'Starts and ends the running-timer Live Activity (D-044).'
  s.description    = 'Local-only ActivityKit bridge for Counter. No push token, no network.'
  s.license        = 'UNLICENSED'
  s.author         = 'Counter'
  s.homepage       = 'https://localhost'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
