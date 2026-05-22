import { CANONICAL_TO_COLUMN_14 } from './wardriveSchema.js'

const BASE_APP_RELEASE = 'PwnterreyESP32Marauder'

/**
 * Determine which canonical keys are present in at least one entry, beyond the
 * standard WigleWifi-1.4 set.  Returns the sorted list of extended keys to append.
 *
 * @param {object[]} entries
 * @returns {string[]}  e.g. ['last_seen', 'frequency']
 */
function _extendedKeys (entries) {
  const candidates = ['last_seen', 'frequency']
  return candidates.filter(key => entries.some(e => e[key] && String(e[key]).trim() !== ''))
}

/**
 * Build the WiGLE meta-line, preserving the original appRelease when available.
 *
 * @param {{ appRelease?: string }} [dialect]
 * @returns {string}
 */
function _metaLine (dialect) {
  const release = dialect?.appRelease || BASE_APP_RELEASE
  return `WigleWifi-1.4,appRelease=${release}`
}

/**
 * Build the column header row, appending extended columns when present.
 *
 * @param {string[]} extKeys  e.g. ['last_seen', 'frequency']
 * @returns {string}
 */
function _columnHeader (extKeys) {
  const base = [
    'MAC', 'SSID', 'AuthMode', 'FirstSeen', 'Channel', 'RSSI',
    'CurrentLatitude', 'CurrentLongitude', 'AltitudeMeters', 'AccuracyMeters', 'Type',
  ]
  const extended = extKeys.map(k => CANONICAL_TO_COLUMN_14[k] ?? k)
  return [...base, ...extended].join(',')
}

/**
 * Serialize a single canonical entry to a CSV row.
 *
 * @param {object}   entry
 * @param {string[]} extKeys
 * @returns {string}
 */
function _entryRow (entry, extKeys) {
  const base = [
    entry.mac,
    entry.ssid,
    entry.security,
    entry.first_seen,
    entry.channel,
    entry.rssi,
    entry.latitude,
    entry.longitude,
    entry.altitude,
    entry.accuracy,
    entry.type,
  ]
  const extended = extKeys.map(k => entry[k] ?? '')
  return [...base, ...extended].join(',')
}

/**
 * Build a WigleWifi-1.4 CSV string from canonical entries.
 *
 * Extended columns (last_seen, frequency) are appended automatically when any
 * entry carries those values, so no data is silently dropped.
 *
 * @param {object[]} entries  Canonical entry objects.
 * @param {{ appRelease?: string, sourceFormat?: string, sourceVersion?: string }} [dialect]
 * @returns {string}
 */
export function buildWardriveCsvString (entries, dialect) {
  const extKeys = _extendedKeys(entries)
  const lines = [
    _metaLine(dialect),
    _columnHeader(extKeys),
    ...entries.map(e => _entryRow(e, extKeys)),
  ]
  return lines.join('\n')
}

export function buildWardriveCsvBlob (entries, dialect) {
  const csv = buildWardriveCsvString(entries, dialect)
  return new Blob([csv], { type: 'text/csv' })
}

export function wardriveCsvFileName () {
  return `wardrive_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`
}

export function buildWardriveCsvFile (entries, dialect) {
  const blob = buildWardriveCsvBlob(entries, dialect)
  return new File([blob], wardriveCsvFileName(), { type: 'text/csv' })
}
