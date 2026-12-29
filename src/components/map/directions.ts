/**
 * Google Maps with the way to this exact point (owner, 2026-12-28: Google Maps on the web and on Android, from the "Yol tarifi" link). The address takes no name for
 * the place, so Google shows the point; the course or the kurum is not named there.
 */
export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
}
