import type { IconName } from '@/components/ui/AppIcon.vue'

/** The icon of a transit stop's mode (METRO, TRAM, BUS, TRAIN, FERRY; anything else is the pin). */
export function transitIcon(mode: string): IconName {
  switch (mode) {
    case 'METRO': return 'transit-metro'
    case 'TRAM': return 'transit-tram'
    case 'BUS': return 'transit-bus'
    case 'TRAIN': return 'transit-train'
    case 'FERRY': return 'transit-ferry'
    default: return 'transit-other'
  }
}
