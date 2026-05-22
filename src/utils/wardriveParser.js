import { detectMetaLine, buildColumnMapping, DEFAULT_MAPPING_14 } from './wardriveSchema.js'

const MAC_RE = /^([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}$/
const MAC_IN_TEXT_RE = /([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}/g
const SERIAL_COUNTER_RE = /^\d+\s*\|\s*/
const BUFFER_MARKER_RE = /^\s*\[BUF\/(?:BEGIN|CLOSE)\]\s*/i

// ---------------------------------------------------------------------------
// Level 1 — Raw normalization
// ---------------------------------------------------------------------------

export function normalizeWardriveLine (line) {
  let normalized = String(line ?? '').replace(/<[^>]+>/g, '').trim()

  while (BUFFER_MARKER_RE.test(normalized)) {
    normalized = normalized.replace(BUFFER_MARKER_RE, '').trim()
  }

  normalized = normalized.replace(SERIAL_COUNTER_RE, '').trim()

  while (BUFFER_MARKER_RE.test(normalized)) {
    normalized = normalized.replace(BUFFER_MARKER_RE, '').trim()
    normalized = normalized.replace(SERIAL_COUNTER_RE, '').trim()
  }

  return normalized
}

// ---------------------------------------------------------------------------
// Level 2 — Meta-line and column header detection
// ---------------------------------------------------------------------------

/**
 * Detect whether a line is a WiGLE meta-line (e.g. "WigleWifi-1.4,...") or a
 * legacy format indicator.
 *
 * @param {string} line  Raw line from terminal output.
 * @returns {{ sourceFormat: string, sourceVersion: string, appRelease: string, metaLine: string } | null}
 */
export function parseWardriveMetaLine (line) {
  const plain = normalizeWardriveLine(line)
  if (!plain) return null
  return detectMetaLine(plain)
}

/**
 * Detect whether a line is a WiGLE column header row and, if so, build the
 * column mapping via alias resolution (capability detection — no exact string match).
 *
 * @param {string} line  Raw line from terminal output.
 * @returns {{ columns: string[], indexByCanonical: Record<string, number> } | null}
 */
export function parseWardriveColumnHeader (line) {
  const plain = normalizeWardriveLine(line)
  if (!plain) return null
  return buildColumnMapping(plain)
}

// ---------------------------------------------------------------------------
// Level 3 — Canonical row parsing
// ---------------------------------------------------------------------------

/**
 * Parse a single CSV data row into a canonical entry.
 *
 * @param {string} line      Raw line from terminal output.
 * @param {{ columns: string[], indexByCanonical: Record<string, number> }} [mapping]
 *   Column mapping produced by buildColumnMapping (or DEFAULT_MAPPING_14).
 * @param {{ sourceFormat?: string, sourceVersion?: string }} [dialect]
 *   Dialect information from the meta-line, propagated into each entry.
 * @returns {object | null}
 */
export function parseWardriveRow (line, mapping, dialect) {
  const plain = normalizeWardriveLine(line)
  if (!plain) return null

  const activeMapping = mapping ?? DEFAULT_MAPPING_14
  const { indexByCanonical } = activeMapping

  const parts = plain.split(',')
  if (parts.length < 2) return null

  const isBle = _isBleRow(parts, indexByCanonical)

  const rawMac = _get(parts, indexByCanonical.mac, '')
  const { mac, ssid: extractedSsid } = _resolveMac(rawMac, isBle)

  if (!MAC_RE.test(mac)) return null

  const rawSsid = _get(parts, indexByCanonical.ssid, '')
  const ssid = extractedSsid !== null ? extractedSsid : rawSsid

  const type = (_get(parts, indexByCanonical.type, '') || (isBle ? 'BLE' : 'WIFI')).trim()

  return {
    mac,
    ssid,
    security:     _get(parts, indexByCanonical.security, ''),
    first_seen:   _get(parts, indexByCanonical.first_seen, ''),
    last_seen:    _get(parts, indexByCanonical.last_seen, ''),
    channel:      _get(parts, indexByCanonical.channel, '') || '-',
    frequency:    _get(parts, indexByCanonical.frequency, ''),
    rssi:         _get(parts, indexByCanonical.rssi, ''),
    latitude:     _get(parts, indexByCanonical.latitude, ''),
    longitude:    _get(parts, indexByCanonical.longitude, ''),
    altitude:     _get(parts, indexByCanonical.altitude, ''),
    accuracy:     _get(parts, indexByCanonical.accuracy, ''),
    type,
    source_format:  dialect?.sourceFormat ?? '',
    source_version: dialect?.sourceVersion ?? '',
  }
}

// ---------------------------------------------------------------------------
// Level 4 helper — stable dedup key
// ---------------------------------------------------------------------------

export function wardriveEntryKey (entry) {
  return [
    entry.mac.toLowerCase(),
    entry.first_seen,
    entry.channel,
    entry.rssi,
    entry.latitude,
    entry.longitude,
    entry.altitude,
    entry.accuracy,
    entry.type,
  ].join('|')
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

function _get (parts, idx, fallback) {
  if (idx === undefined || idx === null) return fallback
  const v = parts[idx]
  return v !== undefined ? v : fallback
}

/**
 * Determine whether this row represents a BLE device via capability detection.
 * Checks both the security column (e.g. "[BLE]") and the type column.
 */
function _isBleRow (parts, indexByCanonical) {
  const secVal = _get(parts, indexByCanonical.security, '').trim()
  const typeVal = _get(parts, indexByCanonical.type, '').trim().toUpperCase()
  return secVal === '[BLE]' || typeVal === 'BLE'
}

/**
 * For BLE rows the MAC may be prefixed with a device name or duplicated.
 * Returns the extracted MAC and any leading text as SSID.
 */
function _resolveMac (rawMac, isBle) {
  const trimmed = rawMac.trim()

  if (MAC_RE.test(trimmed)) {
    return { mac: trimmed, ssid: null }
  }

  if (isBle) {
    const matches = Array.from(trimmed.matchAll(MAC_IN_TEXT_RE))
    const last = matches.at(-1)
    if (last) {
      const mac = last[0]
      let prefix = trimmed.slice(0, last.index)
      if (prefix.toLowerCase() === mac.toLowerCase()) prefix = ''
      return { mac, ssid: prefix }
    }
  }

  return { mac: trimmed, ssid: null }
}
