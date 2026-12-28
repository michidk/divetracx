import type { IntegrationEntity } from '@/modules/integrations/types'

/**
 * Record kinds both sides store. Keys are the synchronization kinds, so a
 * switched-off kind is neither read nor written, and dives then keep their
 * references to it as they are.
 */
export const OPENDIVING_ENTITIES: readonly IntegrationEntity[] = [
  {
    key: 'dive_site',
    label: 'Dive sites',
    description:
      'Name, position, depth, altitude, water type, and notes. Paired by name.',
  },
  {
    key: 'buddy',
    label: 'Buddies',
    description: 'OpenDiving people with name, email, phone, and notes. Paired by name.',
  },
  {
    key: 'equipment',
    label: 'Equipment',
    description: 'Gear items with brand, type, notes, and whether they are retired.',
  },
  {
    key: 'equipment_set',
    label: 'Equipment sets',
    description: 'Gear sets and the items in them.',
    dependsOn: ['equipment'],
  },
  {
    key: 'certification',
    label: 'Certifications',
    description:
      'Agency, level, number, date, instructor, and front and back card images.',
  },
  {
    key: 'dive',
    label: 'Dives',
    description:
      'Dive details, cylinders and gases, site, buddies, and equipment. Paired by start time and depth. Profiles arrive from OpenDiving for dives that have none yet.',
  },
]
