import assert from 'node:assert/strict'
import test from 'node:test'
import {
  normalizeWardriveLine,
  parseWardriveMetaLine,
  parseWardriveColumnHeader,
  parseWardriveRow,
  wardriveEntryKey,
} from './wardriveParser.js'
import { buildColumnMapping, DEFAULT_MAPPING_14 } from './wardriveSchema.js'
import { buildWardriveCsvString } from './wardriveCsv.js'

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

const wifiMac       = '02:00:00:00:00:01'
const bleMac        = '02:00:00:00:00:02'
const bleNamedMac   = '02:00:00:00:00:03'
const bleUnicodeMac = '02:00:00:00:00:04'

const row = `${wifiMac},TestNetwork,[WPA2_PSK],2026-01-01 00:00:00,6,-55,0.0000000,0.0000000,0.00,5,WIFI`

// ---------------------------------------------------------------------------
// normalizeWardriveLine (unchanged Level-1 behaviour)
// ---------------------------------------------------------------------------

test('strips terminal HTML before parsing', () => {
  const htmlRow = `<span class="text-green-500">${row}</span>`
  assert.equal(normalizeWardriveLine(htmlRow), row)
  assert.equal(parseWardriveRow(htmlRow).mac, wifiMac)
})

// ---------------------------------------------------------------------------
// parseWardriveMetaLine — version detection (no exact equality)
// ---------------------------------------------------------------------------

test('detects WigleWifi-1.1 meta-line', () => {
  const result = parseWardriveMetaLine('WigleWifi-1.1,appRelease=TestTool')
  assert.equal(result?.sourceFormat, 'WigleWifi')
  assert.equal(result?.sourceVersion, '1.1')
  assert.equal(result?.appRelease, 'TestTool')
})

test('detects WigleWifi-1.2 meta-line', () => {
  const result = parseWardriveMetaLine('WigleWifi-1.2,appRelease=TestTool')
  assert.equal(result?.sourceVersion, '1.2')
})

test('detects WigleWifi-1.3 meta-line', () => {
  const result = parseWardriveMetaLine('WigleWifi-1.3,appRelease=TestTool')
  assert.equal(result?.sourceVersion, '1.3')
})

test('detects WigleWifi-1.4 meta-line', () => {
  const result = parseWardriveMetaLine('WigleWifi-1.4,appRelease=SyntheticFirmware')
  assert.equal(result?.sourceVersion, '1.4')
  assert.equal(result?.appRelease, 'SyntheticFirmware')
  assert.equal(result?.metaLine, 'WigleWifi-1.4,appRelease=SyntheticFirmware')
})

test('detects legacy WiGLE format via netid header', () => {
  const result = parseWardriveMetaLine('netid,ssid,wep,trilat,trilong,firsttime,channel,freenet,carrier')
  assert.equal(result?.sourceFormat, 'WigleLegacy')
  assert.equal(result?.sourceVersion, 'legacy')
})

test('meta-line detection survives buffer markers', () => {
  const result = parseWardriveMetaLine('[BUF/BEGIN]WigleWifi-1.4,appRelease=SyntheticFirmware')
  assert.equal(result?.sourceVersion, '1.4')
})

test('returns null for regular data rows', () => {
  assert.equal(parseWardriveMetaLine(row), null)
})

// ---------------------------------------------------------------------------
// parseWardriveColumnHeader — alias resolution (capability detection)
// ---------------------------------------------------------------------------

test('resolves standard WigleWifi-1.4 column header', () => {
  const mapping = parseWardriveColumnHeader(
    'MAC,SSID,AuthMode,FirstSeen,Channel,RSSI,CurrentLatitude,CurrentLongitude,AltitudeMeters,AccuracyMeters,Type'
  )
  assert.ok(mapping)
  assert.equal(mapping.indexByCanonical.mac, 0)
  assert.equal(mapping.indexByCanonical.security, 2)
  assert.equal(mapping.indexByCanonical.latitude, 6)
  assert.equal(mapping.indexByCanonical.type, 10)
})

test('resolves BSSID alias to mac', () => {
  const mapping = parseWardriveColumnHeader(
    'BSSID,SSID,AuthMode,FirstSeen,Channel,RSSI,CurrentLatitude,CurrentLongitude,AltitudeMeters,AccuracyMeters,Type'
  )
  assert.ok(mapping)
  assert.equal(mapping.indexByCanonical.mac, 0)
})

test('resolves Capabilities alias to security', () => {
  const mapping = parseWardriveColumnHeader(
    'MAC,SSID,Capabilities,FirstSeen,Channel,RSSI,CurrentLatitude,CurrentLongitude,AltitudeMeters,AccuracyMeters,Type'
  )
  assert.ok(mapping)
  assert.equal(mapping.indexByCanonical.security, 2)
})

test('resolves Frequency alias in extended header', () => {
  const mapping = parseWardriveColumnHeader(
    'MAC,SSID,Capabilities,FirstSeen,LastSeen,Channel,Frequency,RSSI,CurrentLatitude,CurrentLongitude,AltitudeMeters,AccuracyMeters,Type'
  )
  assert.ok(mapping)
  assert.equal(mapping.indexByCanonical.last_seen, 4)
  assert.equal(mapping.indexByCanonical.frequency, 6)
})

test('resolves Latitude / Longitude aliases (RF Extended variant)', () => {
  const mapping = parseWardriveColumnHeader(
    'MAC,SSID,AuthMode,FirstSeen,Channel,Frequency,RSSI,Latitude,Longitude,Altitude,Accuracy,Type'
  )
  assert.ok(mapping)
  assert.equal(mapping.indexByCanonical.latitude, 7)
  assert.equal(mapping.indexByCanonical.longitude, 8)
  assert.equal(mapping.indexByCanonical.frequency, 5)
})

test('resolves netid / trilat / trilong legacy aliases', () => {
  const mapping = parseWardriveColumnHeader(
    'netid,ssid,wep,trilat,trilong,firsttime,channel'
  )
  assert.ok(mapping)
  assert.equal(mapping.indexByCanonical.mac, 0)
  assert.equal(mapping.indexByCanonical.security, 2)
  assert.equal(mapping.indexByCanonical.latitude, 3)
  assert.equal(mapping.indexByCanonical.longitude, 4)
  assert.equal(mapping.indexByCanonical.first_seen, 5)
  assert.equal(mapping.indexByCanonical.channel, 6)
})

test('returns null for non-header lines', () => {
  assert.equal(parseWardriveColumnHeader(row), null)
  assert.equal(parseWardriveColumnHeader('StartingWardrive...'), null)
})

test('column header detection survives buffer markers', () => {
  const mapping = parseWardriveColumnHeader(
    '[BUF/BEGIN]MAC,SSID,AuthMode,FirstSeen,Channel,RSSI,CurrentLatitude,CurrentLongitude,AltitudeMeters,AccuracyMeters,Type'
  )
  assert.ok(mapping)
  assert.equal(mapping.indexByCanonical.mac, 0)
})

// ---------------------------------------------------------------------------
// parseWardriveRow — canonical field names
// ---------------------------------------------------------------------------

test('parses classic WiFi row to canonical fields', () => {
  const entry = parseWardriveRow(row)
  assert.equal(entry.mac, wifiMac)
  assert.equal(entry.ssid, 'TestNetwork')
  assert.equal(entry.security, '[WPA2_PSK]')
  assert.equal(entry.first_seen, '2026-01-01 00:00:00')
  assert.equal(entry.channel, '6')
  assert.equal(entry.rssi, '-55')
  assert.equal(entry.latitude, '0.0000000')
  assert.equal(entry.longitude, '0.0000000')
  assert.equal(entry.type, 'WIFI')
})

test('parses serial counter rows', () => {
  assert.equal(parseWardriveRow(`15 | ${row}`).mac, wifiMac)
})

test('parses buffer marker attached to CSV row', () => {
  assert.equal(parseWardriveRow(`[BUF/BEGIN]${row}`).mac, wifiMac)
})

test('parses close marker attached to serial counter row', () => {
  assert.equal(parseWardriveRow(`[BUF/CLOSE]1 | ${row}`).mac, wifiMac)
})

test('accepts empty SSID', () => {
  const entry = parseWardriveRow(`${wifiMac},,[OPEN],2026-01-01 00:00:00,1,-70,0.0000000,0.0000000,0.00,0,WIFI`)
  assert.equal(entry.ssid, '')
  assert.equal(entry.security, '[OPEN]')
})

test('parses classic direct BLE rows', () => {
  const entry = parseWardriveRow(`${bleMac},,[BLE],,0,-54,0.0000000,0.0000000,0.00,63.75,BLE`)
  assert.equal(entry.mac, bleMac)
  assert.equal(entry.ssid, '')
  assert.equal(entry.security, '[BLE]')
  assert.equal(entry.rssi, '-54')
  assert.equal(entry.type, 'BLE')
})

test('parses BLE rows with duplicated MAC in the first field', () => {
  const lowerBleMac = bleMac.toLowerCase()
  const entry = parseWardriveRow(`${lowerBleMac}${lowerBleMac},,[BLE],,0,-54,0.0000000,0.0000000,0.00,63.75,BLE`)
  assert.equal(entry.mac, lowerBleMac)
  assert.equal(entry.ssid, '')
})

test('parses BLE rows with ASCII name glued to the MAC', () => {
  const entry = parseWardriveRow(`Synthetic BLE Device${bleNamedMac},,[BLE],,0,-54,0.0000000,0.0000000,0.00,63.75,BLE`)
  assert.equal(entry.mac, bleNamedMac)
  assert.equal(entry.ssid, 'Synthetic BLE Device')
})

test('parses BLE rows with Unicode name glued to the MAC', () => {
  const entry = parseWardriveRow(`Dispositivo de prueba Ñ${bleUnicodeMac},,[BLE],,0,-53,0.0000000,0.0000000,0.00,63.75,BLE`)
  assert.equal(entry.mac, bleUnicodeMac)
  assert.equal(entry.ssid, 'Dispositivo de prueba Ñ')
})

test('parses BLE rows with close marker glued to duplicated MAC', () => {
  const lowerBleMac = bleMac.toLowerCase()
  const entry = parseWardriveRow(`[BUF/CLOSE]${lowerBleMac}${lowerBleMac},,[BLE],,0,-54,0.0000000,0.0000000,0.00,63.75,BLE`)
  assert.equal(entry.mac, lowerBleMac)
  assert.equal(entry.ssid, '')
})

test('does not extract a glued MAC from non-BLE rows', () => {
  const entry = parseWardriveRow(`noise${wifiMac},TestNetwork,[WPA2_PSK],2026-01-01 00:00:00,6,-55,0.0000000,0.0000000,0.00,5,WIFI`)
  assert.equal(entry, null)
})

test('ignores firmware errors and non-csv lines', () => {
  assert.equal(parseWardriveRow('[BUF/CLOSE]AP config set error...'), null)
  assert.equal(parseWardriveRow('StartingWardrive...'), null)
  assert.equal(parseWardriveRow('marauder>'), null)
})

// ---------------------------------------------------------------------------
// parseWardriveRow — extended columns (last_seen + frequency)
// ---------------------------------------------------------------------------

test('parses extended header with LastSeen and Frequency', () => {
  const mapping = buildColumnMapping(
    'MAC,SSID,Capabilities,FirstSeen,LastSeen,Channel,Frequency,RSSI,CurrentLatitude,CurrentLongitude,AltitudeMeters,AccuracyMeters,Type'
  )
  const extRow = `${wifiMac},TestNet,[WPA2],2026-01-01 00:00:00,2026-01-01 00:01:00,6,2437,-60,1.0000000,2.0000000,10.0,5,WIFI`
  const entry = parseWardriveRow(extRow, mapping)
  assert.equal(entry.last_seen, '2026-01-01 00:01:00')
  assert.equal(entry.frequency, '2437')
  assert.equal(entry.security, '[WPA2]')
  assert.equal(entry.latitude, '1.0000000')
})

// ---------------------------------------------------------------------------
// parseWardriveRow — legacy format (netid aliases)
// ---------------------------------------------------------------------------

test('parses legacy netid row via custom mapping', () => {
  const mapping = buildColumnMapping('netid,ssid,wep,trilat,trilong,firsttime,channel')
  const legacyRow = `${wifiMac},OldNet,WEP,48.123,-3.456,2010-01-01 00:00:00,11`
  const entry = parseWardriveRow(legacyRow, mapping)
  assert.equal(entry.mac, wifiMac)
  assert.equal(entry.ssid, 'OldNet')
  assert.equal(entry.security, 'WEP')
  assert.equal(entry.latitude, '48.123')
  assert.equal(entry.longitude, '-3.456')
  assert.equal(entry.first_seen, '2010-01-01 00:00:00')
  assert.equal(entry.channel, '11')
})

// ---------------------------------------------------------------------------
// parseWardriveRow — BSSID alias mapping
// ---------------------------------------------------------------------------

test('parses row when header uses BSSID instead of MAC', () => {
  const mapping = buildColumnMapping(
    'BSSID,SSID,AuthMode,FirstSeen,Channel,RSSI,CurrentLatitude,CurrentLongitude,AltitudeMeters,AccuracyMeters,Type'
  )
  const entry = parseWardriveRow(row, mapping)
  assert.equal(entry.mac, wifiMac)
})

// ---------------------------------------------------------------------------
// parseWardriveRow — Capabilities alias mapping
// ---------------------------------------------------------------------------

test('parses row when header uses Capabilities instead of AuthMode', () => {
  const mapping = buildColumnMapping(
    'MAC,SSID,Capabilities,FirstSeen,Channel,RSSI,CurrentLatitude,CurrentLongitude,AltitudeMeters,AccuracyMeters,Type'
  )
  const capsRow = `${wifiMac},SecureNet,[WPA3_SAE],2026-01-01 00:00:00,36,-70,0.0,0.0,0.0,5,WIFI`
  const entry = parseWardriveRow(capsRow, mapping)
  assert.equal(entry.security, '[WPA3_SAE]')
})

// ---------------------------------------------------------------------------
// parseWardriveRow — source dialect propagation
// ---------------------------------------------------------------------------

test('propagates source_format and source_version from dialect', () => {
  const dialect = { sourceFormat: 'WigleWifi', sourceVersion: '1.3' }
  const entry = parseWardriveRow(row, DEFAULT_MAPPING_14, dialect)
  assert.equal(entry.source_format, 'WigleWifi')
  assert.equal(entry.source_version, '1.3')
})

test('defaults source fields to empty string when no dialect supplied', () => {
  const entry = parseWardriveRow(row)
  assert.equal(entry.source_format, '')
  assert.equal(entry.source_version, '')
})

// ---------------------------------------------------------------------------
// wardriveEntryKey — stable dedup key with canonical fields
// ---------------------------------------------------------------------------

test('creates one stable key for visible and buffered duplicate rows', () => {
  const visible  = parseWardriveRow(`1 | ${row}`)
  const buffered = parseWardriveRow(`[BUF/BEGIN]${row}`)
  assert.equal(wardriveEntryKey(visible), wardriveEntryKey(buffered))
})

// ---------------------------------------------------------------------------
// Export round-trip
// ---------------------------------------------------------------------------

test('round-trip: parse -> buildWardriveCsvString -> re-parse yields same entries', () => {
  const entries = [
    parseWardriveRow(row),
    parseWardriveRow(`${wifiMac},,[OPEN],2026-01-01 00:00:00,1,-70,0.0000000,0.0000000,0.00,0,WIFI`),
  ]

  const csv = buildWardriveCsvString(entries, { sourceFormat: 'WigleWifi', sourceVersion: '1.4', appRelease: 'TestRig' })
  const csvLines = csv.split('\n')

  const metaResult = parseWardriveMetaLine(csvLines[0])
  assert.equal(metaResult?.sourceVersion, '1.4')
  assert.equal(metaResult?.appRelease, 'TestRig')

  const headerMapping = parseWardriveColumnHeader(csvLines[1])
  assert.ok(headerMapping)

  const reparsed = csvLines.slice(2).map(l => parseWardriveRow(l, headerMapping)).filter(Boolean)
  assert.equal(reparsed.length, entries.length)
  assert.equal(reparsed[0].mac, entries[0].mac)
  assert.equal(reparsed[0].ssid, entries[0].ssid)
  assert.equal(reparsed[0].security, entries[0].security)
  assert.equal(reparsed[0].latitude, entries[0].latitude)
  assert.equal(reparsed[0].longitude, entries[0].longitude)
})

test('round-trip preserves extended columns (frequency + last_seen)', () => {
  const mapping = buildColumnMapping(
    'MAC,SSID,Capabilities,FirstSeen,LastSeen,Channel,Frequency,RSSI,CurrentLatitude,CurrentLongitude,AltitudeMeters,AccuracyMeters,Type'
  )
  const extRow = `${wifiMac},ExtNet,[WPA2],2026-01-01 00:00:00,2026-01-01 01:00:00,6,2437,-55,1.0,2.0,0.0,5,WIFI`
  const original = parseWardriveRow(extRow, mapping)

  const csv = buildWardriveCsvString([original])
  const lines = csv.split('\n')
  const reMapping = parseWardriveColumnHeader(lines[1])
  const reparsed = parseWardriveRow(lines[2], reMapping)

  assert.equal(reparsed.last_seen, original.last_seen)
  assert.equal(reparsed.frequency, original.frequency)
})
