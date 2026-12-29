import type {
  agencies,
  agencyMemberships,
  boats,
  buddies,
  buddyAgencyMemberships,
  buddyCertifications,
  certifications,
  diveBuddies,
  diveEquipment,
  diveEvents,
  diveProfileSamples,
  divers,
  diveSignatures,
  diveSites,
  dives,
  diveTypes,
  equipment,
  equipmentSetItems,
  equipmentSets,
  importRuns,
  pictures,
  shops,
  tanks,
} from '@/db/schema'

export interface ExportSnapshot {
  format: 'divetracx-backup'
  version: 21
  exportedAt: string
  data: {
    agencies: Array<typeof agencies.$inferSelect>
    divers: Array<typeof divers.$inferSelect>
    diveSites: Array<typeof diveSites.$inferSelect>
    buddies: Array<typeof buddies.$inferSelect>
    buddyCertifications: Array<typeof buddyCertifications.$inferSelect>
    buddyAgencyMemberships: Array<typeof buddyAgencyMemberships.$inferSelect>
    equipment: Array<typeof equipment.$inferSelect>
    equipmentSets: Array<typeof equipmentSets.$inferSelect>
    equipmentSetItems: Array<typeof equipmentSetItems.$inferSelect>
    certifications: Array<typeof certifications.$inferSelect>
    agencyMemberships: Array<typeof agencyMemberships.$inferSelect>
    shops: Array<typeof shops.$inferSelect>
    boats: Array<typeof boats.$inferSelect>
    diveTypes: Array<typeof diveTypes.$inferSelect>
    dives: Array<typeof dives.$inferSelect>
    diveBuddies: Array<typeof diveBuddies.$inferSelect>
    diveEquipment: Array<typeof diveEquipment.$inferSelect>
    diveProfileSamples: Array<typeof diveProfileSamples.$inferSelect>
    diveEvents: Array<typeof diveEvents.$inferSelect>
    tanks: Array<typeof tanks.$inferSelect>
    pictures: Array<typeof pictures.$inferSelect>
    diveSignatures: Array<typeof diveSignatures.$inferSelect>
    importRuns: Array<typeof importRuns.$inferSelect>
  }
}

export type ExportFormat = 'json' | 'csv' | 'uddf' | 'subsurface'

export interface ExportFile {
  body: string
  fileName: string
  contentType: string
  recordCount: number
}
