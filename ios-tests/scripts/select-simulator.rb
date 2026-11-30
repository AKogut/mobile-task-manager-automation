#!/usr/bin/env ruby

PREFERRED_NAME = 'iPhone 17 Pro Max'

available = $stdin.read.split('Ineligible destinations').first.to_s

devices = available.scan(/\{([^}]*)\}/).flatten.filter_map do |entry|
  fields = entry.split(',').filter_map do |pair|
    key, value = pair.split(':', 2)
    [key.strip, value.strip] if value
  end.to_h
  next unless fields['platform'] == 'iOS Simulator'
  next unless fields['name'].to_s.start_with?('iPhone')
  next unless fields['id'].to_s.match?(/\A[0-9A-F-]{36}\z/i) && fields['OS']

  { udid: fields['id'], name: fields['name'], os: Gem::Version.new(fields['OS']) }
end

def tier(name)
  return 0 if name == PREFERRED_NAME
  return 1 if name.end_with?('Pro Max')
  return 2 if name.end_with?('Pro')

  3
end

best_tier = devices.map { |device| tier(device[:name]) }.min
best = devices.select { |device| tier(device[:name]) == best_tier }.max_by { |device| device[:os] }

puts best ? best[:udid] : ''
