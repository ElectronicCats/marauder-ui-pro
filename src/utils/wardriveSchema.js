/**
 * Canonical key -> list of known column header aliases across WiGLE versions and tools.
 * Order within each alias list is irrelevant; alias matching is case-sensitive because
 * all known headers use consistent casing.
 */
export const HEADER_ALIASES = {
  mac:        ['MAC', 'BSSID', 'netid'],
  ssid:       ['SSID', 'ssid'],
  security:   ['AuthMode', 'Capabilities', 'Encryption', 'AuthType', 'wep'],
  first_seen: ['FirstSeen', 'firsttime'],
  last_seen:  ['LastSeen'],
  channel:    ['Channel', 'channel'],
  frequency:  ['Frequency', 'freq'],
  rssi:       ['RSSI', 'Signal'],
  latitude:   ['CurrentLatitude', 'Latitude', 'trilat'],
  longitude:  ['CurrentLongitude', 'Longitude', 'trilong'],
  altitude:   ['AltitudeMeters', 'Altitude'],
  accuracy:   ['AccuracyMeters', 'Accuracy'],
  type:       ['Type', 'RadioType'],
}

/**
 * Flat alias -> canonical key lookup built once from HEADER_ALIASES.
 */
const ALIAS_TO_CANONICAL = Object.fromEntries(
  Object.entries(HEADER_ALIASES).flatMap(([canonical, aliases]) =>
    aliases.map(alias => [alias, canonical])
  )
)

/**
 * Canonical column order for WigleWifi-1.4 export.
 * Extended columns (last_seen, frequency) are appended when present in data.
 */
export const CANONICAL_COLUMNS_14 = [
  'MAC', 'SSID', 'AuthMode', 'FirstSeen', 'Channel', 'RSSI',
  'CurrentLatitude', 'CurrentLongitude', 'AltitudeMeters', 'AccuracyMeters', 'Type',
]

/**
 * Canonical key -> WigleWifi-1.4 column name for export.
 */
export const CANONICAL_TO_COLUMN_14 = {
  mac:        'MAC',
  ssid:       'SSID',
  security:   'AuthMode',
  first_seen: 'FirstSeen',
  last_seen:  'LastSeen',
  channel:    'Channel',
  frequency:  'Frequency',
  rssi:       'RSSI',
  latitude:   'CurrentLatitude',
  longitude:  'CurrentLongitude',
  altitude:   'AltitudeMeters',
  accuracy:   'AccuracyMeters',
  type:       'Type',
}

/**
 * Known first-line prefixes that identify the WiGLE meta-line.
 * Using regex-based detection instead of exact equality.
 */
const WIGLE_META_RE = /^WigleWifi-(\d+\.\d+)(?:,(.*))?$/i

/**
 * Legacy WiGLE format: first column is 'netid'.
 */
const WIGLE_LEGACY_COLUMNS_RE = /^netid,ssid/i

/**
 * Detect whether a (already normalized) line is a WiGLE meta-line or a legacy header.
 *
 * @param {string} line  Normalized line (no serial prefix, no HTML, no buffer markers).
 * @returns {{ sourceFormat: string, sourceVersion: string, appRelease: string, metaLine: string } | null}
 */
export function detectMetaLine (line) {
  const wigleMatch = WIGLE_META_RE.exec(line)
  if (wigleMatch) {
    const version = wigleMatch[1]
    const rest = wigleMatch[2] ?? ''
    const releaseMatch = /appRelease=([^,]+)/.exec(rest)
    return {
      sourceFormat: 'WigleWifi',
      sourceVersion: version,
      appRelease: releaseMatch ? releaseMatch[1] : '',
      metaLine: line,
    }
  }

  if (WIGLE_LEGACY_COLUMNS_RE.test(line)) {
    return {
      sourceFormat: 'WigleLegacy',
      sourceVersion: 'legacy',
      appRelease: '',
      metaLine: line,
    }
  }

  return null
}

/**
 * Build a column mapping from a column-header row.
 *
 * Capability detection: a header is valid when it resolves at minimum a `mac` column.
 *
 * @param {string} headerRow  Comma-separated header string (already normalized).
 * @returns {{ columns: string[], indexByCanonical: Record<string, number> } | null}
 *   Returns null when the row does not look like a valid WiGLE header.
 */
export function buildColumnMapping (headerRow) {
  const columns = headerRow.split(',').map(c => c.trim())
  const indexByCanonical = {}

  for (let i = 0; i < columns.length; i++) {
    const canonical = ALIAS_TO_CANONICAL[columns[i]]
    if (canonical !== undefined && !(canonical in indexByCanonical)) {
      indexByCanonical[canonical] = i
    }
  }

  if (indexByCanonical.mac === undefined) return null

  return { columns, indexByCanonical }
}

/**
 * Default column mapping for WigleWifi-1.4 / ESP32 Marauder streams that do not
 * transmit an explicit column header before the data rows.
 */
export const DEFAULT_MAPPING_14 = buildColumnMapping(
  'MAC,SSID,AuthMode,FirstSeen,Channel,RSSI,CurrentLatitude,CurrentLongitude,AltitudeMeters,AccuracyMeters,Type'
)
