Pod::Spec.new do |s|
  s.name           = 'CounterAudioWaveform'
  s.version        = '1.0.0'
  s.summary        = 'Reads a sound file into a loudness waveform for trimming (D-057).'
  s.description    = 'Local-only AVFoundation decoding for Counter. No network.'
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
