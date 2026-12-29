import '@tanstack/react-start/server-only'

import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm'
import { getDb } from '@/db'
import {
  boats,
  buddies,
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
  externalRecordLinks,
  externalRecords,
  integrations,
  pictures,
  shops,
  tanks,
} from '@/db/schema'
import { loadDiveMerges } from './merge.server'

/**
 * The computer or file behind a source record, in the words a diver would use.
 * Garmin keeps the FIT creator device on the file metadata; DiveMate and
 * Subsurface record the computer name on the dive itself.
 */
function describeSourceDevice(
  integrationKey: string,
  rawPayload: Record<string, unknown>,
  fileMetadata: Record<string, unknown> | null,
): { name: string | null; serialNumber: string | null; softwareVersion: string | null } {
  const text = (value: unknown) =>
    typeof value === 'string' && value.trim() ? value.trim() : null
  if (integrationKey === 'garmin') {
    const device =
      fileMetadata && typeof fileMetadata.device === 'object' && fileMetadata.device
        ? (fileMetadata.device as Record<string, unknown>)
        : null
    return {
      name: text(device?.product) ?? text(rawPayload.deviceName) ?? null,
      serialNumber:
        device?.serialNumber === undefined ? null : String(device.serialNumber),
      softwareVersion: text(device?.softwareVersion),
    }
  }
  return {
    name:
      text(rawPayload.computer) ??
      text(rawPayload.Computer) ??
      text(rawPayload.divecomputer) ??
      null,
    serialNumber: null,
    softwareVersion: null,
  }
}

export async function loadDashboard() {
  const db = getDb()
  const [summary] = await db
    .select({
      totalDives: count(),
      totalSeconds: sql<number>`coalesce(sum(${dives.durationSeconds}), 0)::integer`,
      deepestMeters: sql<string>`coalesce(max(${dives.maximumDepthMeters}), 0)`,
      latestDiveDate: sql<string | null>`max(${dives.diveDate})`,
      sitesVisited: sql<number>`count(distinct ${dives.siteId})::integer`,
      siteCount: sql<number>`(select count(*) from ${diveSites})::integer`,
      buddyCount: sql<number>`(select count(*) from ${buddies})::integer`,
      gearCount: sql<number>`(select count(*) from ${equipment} where not ${equipment.inactive})::integer`,
      certificationCount: sql<number>`(select count(*) from certifications)::integer`,
    })
    .from(dives)

  const recentDives = await db
    .select({
      id: dives.id,
      number: dives.number,
      diveDate: dives.diveDate,
      durationSeconds: dives.durationSeconds,
      maximumDepthMeters: dives.maximumDepthMeters,
      siteName: diveSites.name,
      country: diveSites.country,
      diveTypeName: diveTypes.name,
      picturePath: sql<string | null>`(
        select coalesce(p.thumbnail_storage_path, p.storage_path)
        from pictures p
        where p.dive_id = ${dives.id}
          and p.kind = 'photo'
          and p.storage_path is not null
        order by p.sort_order nulls last, p.path
        limit 1
      )`,
    })
    .from(dives)
    .leftJoin(diveSites, sql`${dives.siteId} = ${diveSites.id}`)
    .leftJoin(diveTypes, eq(dives.diveTypeId, diveTypes.id))
    .orderBy(desc(dives.diveDate), desc(dives.entryTime))
    .limit(6)

  return {
    summary: summary ?? {
      totalDives: 0,
      totalSeconds: 0,
      deepestMeters: '0',
      latestDiveDate: null,
      sitesVisited: 0,
      siteCount: 0,
      buddyCount: 0,
      gearCount: 0,
      certificationCount: 0,
    },
    recentDives,
  }
}

const DIVES_PAGE_SIZE = 50

export async function loadDives(search: string, requestedPage: number) {
  const db = getDb()
  const query = search.trim()
  const filter = query
    ? sql`(
        ${diveSites.name} ilike ${`%${query}%`}
        or ${diveSites.country} ilike ${`%${query}%`}
        or ${dives.diveDate}::text ilike ${`%${query}%`}
        or ${dives.number}::text = ${query.replace(/^#/, '')}
      )`
    : sql`true`

  const [totals] = await db
    .select({ total: count() })
    .from(dives)
    .leftJoin(diveSites, sql`${dives.siteId} = ${diveSites.id}`)
    .where(filter)
  const total = totals?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / DIVES_PAGE_SIZE))
  const page = Math.min(Math.max(1, requestedPage), pageCount)

  const records = await db
    .select({
      id: dives.id,
      number: dives.number,
      diveDate: dives.diveDate,
      entryTime: dives.entryTime,
      durationSeconds: dives.durationSeconds,
      maximumDepthMeters: dives.maximumDepthMeters,
      averageDepthMeters: dives.averageDepthMeters,
      waterTemperatureCelsius: dives.waterTemperatureCelsius,
      siteName: diveSites.name,
      country: diveSites.country,
      diveTypeName: diveTypes.name,
      decompressionDive: dives.decompressionDive,
      picturePath: sql<string | null>`(
        select coalesce(p.thumbnail_storage_path, p.storage_path)
        from pictures p
        where p.dive_id = ${dives.id}
          and p.kind = 'photo'
          and p.storage_path is not null
        order by p.sort_order nulls last, p.path
        limit 1
      )`,
    })
    .from(dives)
    .leftJoin(diveSites, sql`${dives.siteId} = ${diveSites.id}`)
    .leftJoin(diveTypes, eq(dives.diveTypeId, diveTypes.id))
    .where(filter)
    .orderBy(desc(dives.diveDate), desc(dives.entryTime))
    .limit(DIVES_PAGE_SIZE)
    .offset((page - 1) * DIVES_PAGE_SIZE)

  return { records, total, page, pageCount, pageSize: DIVES_PAGE_SIZE }
}

export async function loadDiveSiteMap() {
  const db = getDb()
  return db.transaction(
    async (transaction) => {
      const [sites, siteDives] = await Promise.all([
        transaction
          .select({
            id: diveSites.id,
            name: diveSites.name,
            country: diveSites.country,
            region: diveSites.region,
            waterName: diveSites.waterName,
            latitude: diveSites.latitude,
            longitude: diveSites.longitude,
            maximumDepthMeters: diveSites.maximumDepthMeters,
            altitudeMeters: diveSites.altitudeMeters,
            difficulty: diveSites.difficulty,
            rating: diveSites.rating,
          })
          .from(diveSites)
          .orderBy(asc(diveSites.name)),
        transaction
          .select({
            id: dives.id,
            siteId: dives.siteId,
            number: dives.number,
            diveDate: dives.diveDate,
            maximumDepthMeters: dives.maximumDepthMeters,
          })
          .from(dives)
          .orderBy(desc(dives.diveDate), desc(dives.entryTime)),
      ])

      const divesBySite = new Map<string, typeof siteDives>()
      for (const dive of siteDives) {
        if (!dive.siteId) continue
        const siteEntries = divesBySite.get(dive.siteId) ?? []
        siteEntries.push(dive)
        divesBySite.set(dive.siteId, siteEntries)
      }

      return sites.map((site) => {
        const siteEntries = divesBySite.get(site.id) ?? []
        const deepestMeters = siteEntries.reduce<string | null>((deepest, dive) => {
          if (dive.maximumDepthMeters === null) return deepest
          if (deepest === null || Number(dive.maximumDepthMeters) > Number(deepest)) {
            return dive.maximumDepthMeters
          }
          return deepest
        }, null)
        const latestDive = siteEntries[0]

        return {
          ...site,
          diveCount: siteEntries.length,
          deepestMeters,
          latestDive: latestDive
            ? {
                id: latestDive.id,
                number: latestDive.number,
                diveDate: latestDive.diveDate,
              }
            : null,
        }
      })
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )
}

export async function loadDive(diveId: string) {
  const db = getDb()
  return db.transaction(
    async (transaction) => {
      const [dive] = await transaction
        .select({
          id: dives.id,
          number: dives.number,
          diveDate: dives.diveDate,
          entryTime: dives.entryTime,
          utcOffsetMinutes: dives.utcOffsetMinutes,
          durationSeconds: dives.durationSeconds,
          surfaceIntervalSeconds: dives.surfaceIntervalSeconds,
          maximumDepthMeters: dives.maximumDepthMeters,
          averageDepthMeters: dives.averageDepthMeters,
          airTemperatureCelsius: dives.airTemperatureCelsius,
          waterTemperatureCelsius: dives.waterTemperatureCelsius,
          weightKg: dives.weightKg,
          equipmentWeightKg: dives.equipmentWeightKg,
          maximumPpo2: dives.maximumPpo2,
          averageHeartRateBpm: dives.averageHeartRateBpm,
          maximumHeartRateBpm: dives.maximumHeartRateBpm,
          startCnsPercent: dives.startCnsPercent,
          endCnsPercent: dives.endCnsPercent,
          oxygenToxicityUnits: dives.oxygenToxicityUnits,
          decoModel: dives.decoModel,
          gradientFactorLow: dives.gradientFactorLow,
          gradientFactorHigh: dives.gradientFactorHigh,
          decompressionDive: dives.decompressionDive,
          safetyStop: dives.safetyStop,
          safetyStopSeconds: dives.safetyStopSeconds,
          pressureGroupBeforeInterval: dives.pressureGroupBeforeInterval,
          pressureGroupAfterInterval: dives.pressureGroupAfterInterval,
          pressureGroupEnd: dives.pressureGroupEnd,
          residualNitrogenSeconds: dives.residualNitrogenSeconds,
          captureSource: dives.captureSource,
          waterType: dives.waterType,
          entryType: dives.entryType,
          visibility: dives.visibility,
          current: dives.current,
          waves: dives.waves,
          weather: dives.weather,
          rating: dives.rating,
          computer: dives.computer,
          suit: dives.suit,
          boatName: boats.name,
          notes: dives.notes,
          updatedAt: dives.updatedAt,
          diver: {
            id: divers.id,
            firstName: divers.firstName,
            lastName: divers.lastName,
          },
          site: {
            id: diveSites.id,
            name: diveSites.name,
            country: diveSites.country,
            region: diveSites.region,
            waterName: diveSites.waterName,
            latitude: diveSites.latitude,
            longitude: diveSites.longitude,
            maximumDepthMeters: diveSites.maximumDepthMeters,
            altitudeMeters: diveSites.altitudeMeters,
            difficulty: diveSites.difficulty,
            rating: diveSites.rating,
            notes: diveSites.notes,
          },
          shopName: shops.name,
          diveTypeName: diveTypes.name,
        })
        .from(dives)
        .leftJoin(divers, eq(dives.diverId, divers.id))
        .leftJoin(diveSites, eq(dives.siteId, diveSites.id))
        .leftJoin(shops, eq(dives.shopId, shops.id))
        .leftJoin(boats, eq(dives.boatId, boats.id))
        .leftJoin(diveTypes, eq(dives.diveTypeId, diveTypes.id))
        .where(eq(dives.id, diveId))
        .limit(1)

      if (!dive) return null

      // Previous and next walk the logbook chronologically, so previous is the
      // older dive and next the newer one. The window ordering is the exact
      // reverse of the newest-first dive list, so both traverse the same chain.
      const orderedDives = transaction.$with('ordered_dives').as(
        transaction
          .select({
            id: dives.id,
            previousId: sql<
              string | null
            >`lag(${dives.id}) over (order by ${dives.diveDate}, ${dives.entryTime}, ${dives.id})`.as(
              'previous_id',
            ),
            nextId: sql<
              string | null
            >`lead(${dives.id}) over (order by ${dives.diveDate}, ${dives.entryTime}, ${dives.id})`.as(
              'next_id',
            ),
          })
          .from(dives),
      )
      const [neighbourIds] = await transaction
        .with(orderedDives)
        .select({ previousId: orderedDives.previousId, nextId: orderedDives.nextId })
        .from(orderedDives)
        .where(eq(orderedDives.id, diveId))
        .limit(1)

      const neighbourIdList = [neighbourIds?.previousId, neighbourIds?.nextId].filter(
        (id): id is string => id !== null && id !== undefined,
      )
      const neighbourRows =
        neighbourIdList.length > 0
          ? await transaction
              .select({
                id: dives.id,
                number: dives.number,
                diveDate: dives.diveDate,
                siteName: diveSites.name,
              })
              .from(dives)
              .leftJoin(diveSites, eq(dives.siteId, diveSites.id))
              .where(inArray(dives.id, neighbourIdList))
          : []
      const neighbourById = new Map(neighbourRows.map((row) => [row.id, row]))
      const findNeighbour = (id: string | null | undefined) =>
        (id ? neighbourById.get(id) : undefined) ?? null

      const diveBuddiesData = await transaction
        .select({
          id: buddies.id,
          firstName: buddies.firstName,
          lastName: buddies.lastName,
          email: buddies.email,
          city: buddies.city,
          country: buddies.country,
          role: diveBuddies.role,
        })
        .from(diveBuddies)
        .innerJoin(buddies, eq(diveBuddies.buddyId, buddies.id))
        .where(eq(diveBuddies.diveId, diveId))
        .orderBy(asc(buddies.lastName), asc(buddies.firstName))

      const diveEquipmentData = await transaction
        .select({
          id: equipment.id,
          name: equipment.name,
          category: equipment.category,
          manufacturer: equipment.manufacturer,
          model: equipment.model,
        })
        .from(diveEquipment)
        .innerJoin(equipment, eq(diveEquipment.equipmentId, equipment.id))
        .where(eq(diveEquipment.diveId, diveId))
        .orderBy(asc(equipment.category), asc(equipment.name))

      const diveTanks = await transaction
        .select({
          id: tanks.id,
          name: tanks.name,
          sortOrder: tanks.sortOrder,
          computerTankNumber: tanks.computerTankNumber,
          volumeLiters: tanks.volumeLiters,
          startPressureBar: tanks.startPressureBar,
          endPressureBar: tanks.endPressureBar,
          workingPressureBar: tanks.workingPressureBar,
          oxygenPercent: tanks.oxygenPercent,
          heliumPercent: tanks.heliumPercent,
          gasRole: tanks.gasRole,
          breathingTimeSeconds: tanks.breathingTimeSeconds,
          weightKg: tanks.weightKg,
        })
        .from(tanks)
        .where(eq(tanks.diveId, diveId))
        .orderBy(asc(tanks.sortOrder))

      const divePictures = await transaction
        .select({
          id: pictures.id,
          kind: pictures.kind,
          path: pictures.path,
          storagePath: pictures.storagePath,
          thumbnailStoragePath: pictures.thumbnailStoragePath,
          mimeType: pictures.mimeType,
          description: pictures.description,
          sortOrder: pictures.sortOrder,
        })
        .from(pictures)
        .where(eq(pictures.diveId, diveId))
        .orderBy(asc(pictures.sortOrder), asc(pictures.path))

      const signatures = await transaction
        .select({
          id: diveSignatures.id,
          buddyId: diveSignatures.buddyId,
          signerFirstName: buddies.firstName,
          signerLastName: buddies.lastName,
          source: diveSignatures.source,
          signedAt: diveSignatures.signedAt,
          path: diveSignatures.path,
          storagePath: diveSignatures.storagePath,
          thumbnailStoragePath: diveSignatures.thumbnailStoragePath,
        })
        .from(diveSignatures)
        .leftJoin(buddies, eq(diveSignatures.buddyId, buddies.id))
        .where(eq(diveSignatures.diveId, diveId))
        .orderBy(sql`${diveSignatures.signedAt} nulls last`, asc(diveSignatures.path))

      const profileSamples = await transaction
        .select({
          id: diveProfileSamples.id,
          sampleIndex: diveProfileSamples.sampleIndex,
          segmentIndex: diveProfileSamples.segmentIndex,
          elapsedSeconds: diveProfileSamples.elapsedSeconds,
          depthMeters: diveProfileSamples.depthMeters,
          temperatureCelsius: diveProfileSamples.temperatureCelsius,
          pressureBar: diveProfileSamples.pressureBar,
          tank1PressureBar: diveProfileSamples.tank1PressureBar,
          tank2PressureBar: diveProfileSamples.tank2PressureBar,
          decoCeilingMeters: diveProfileSamples.decoCeilingMeters,
          tankNumber: diveProfileSamples.tankNumber,
          heartRateBpm: diveProfileSamples.heartRateBpm,
          ndlSeconds: diveProfileSamples.ndlSeconds,
          timeToSurfaceSeconds: diveProfileSamples.timeToSurfaceSeconds,
          cnsPercent: diveProfileSamples.cnsPercent,
          nitrogenLoadPercent: diveProfileSamples.nitrogenLoadPercent,
        })
        .from(diveProfileSamples)
        .where(eq(diveProfileSamples.diveId, diveId))
        .orderBy(
          asc(diveProfileSamples.elapsedSeconds),
          asc(diveProfileSamples.sampleIndex),
        )

      const events = await transaction
        .select({
          id: diveEvents.id,
          elapsedSeconds: diveEvents.elapsedSeconds,
          kind: diveEvents.kind,
          code: diveEvents.code,
          label: diveEvents.label,
          tankNumber: diveEvents.tankNumber,
        })
        .from(diveEvents)
        .where(eq(diveEvents.diveId, diveId))
        .orderBy(asc(diveEvents.elapsedSeconds), asc(diveEvents.createdAt))

      const sourceRows = await transaction
        .select({
          externalRecordId: externalRecords.id,
          integrationKey: externalRecords.integrationKey,
          integrationName: integrations.displayName,
          externalId: externalRecords.externalId,
          identityKey: externalRecords.identityKey,
          role: externalRecordLinks.role,
          rawPayload: externalRecords.rawPayload,
          fileMetadata: externalRecords.fileMetadata,
          externalUpdatedAt: externalRecords.externalUpdatedAt,
          firstSeenAt: externalRecords.firstSeenAt,
          lastSeenAt: externalRecords.lastSeenAt,
        })
        .from(externalRecordLinks)
        .innerJoin(
          externalRecords,
          eq(externalRecordLinks.externalRecordId, externalRecords.id),
        )
        .innerJoin(integrations, eq(externalRecords.integrationKey, integrations.key))
        .where(
          and(
            eq(externalRecordLinks.canonicalEntityType, 'dive'),
            eq(externalRecordLinks.canonicalEntityId, diveId),
          ),
        )
      // What each source contributed to this dive, so the page can say
      // "created the dive" or "added 3,267 samples and 2 tanks" per computer.
      const contributionRows =
        sourceRows.length === 0
          ? []
          : await transaction
              .select({
                externalRecordId: externalRecordLinks.externalRecordId,
                canonicalEntityType: externalRecordLinks.canonicalEntityType,
                total: count(),
              })
              .from(externalRecordLinks)
              .where(
                inArray(
                  externalRecordLinks.externalRecordId,
                  sourceRows.map((row) => row.externalRecordId),
                ),
              )
              .groupBy(
                externalRecordLinks.externalRecordId,
                externalRecordLinks.canonicalEntityType,
              )
      const sources = sourceRows.map((row) => {
        const contributions = Object.fromEntries(
          contributionRows
            .filter((item) => item.externalRecordId === row.externalRecordId)
            .map((item) => [item.canonicalEntityType, Number(item.total)]),
        ) as Record<string, number>
        return {
          integrationKey: row.integrationKey,
          integrationName: row.integrationName,
          externalId: row.externalId,
          identityKey: row.identityKey,
          role: row.role,
          device: describeSourceDevice(
            row.integrationKey,
            row.rawPayload,
            row.fileMetadata,
          ),
          contributions: {
            profileSamples: contributions.profile_sample ?? 0,
            tanks: contributions.tank ?? 0,
            events: contributions.dive_event ?? 0,
            buddies: contributions.dive_buddy ?? 0,
            equipment: contributions.dive_equipment ?? 0,
          },
          externalUpdatedAt: row.externalUpdatedAt,
          firstSeenAt: row.firstSeenAt,
          lastSeenAt: row.lastSeenAt,
        }
      })

      const merges = await loadDiveMerges(transaction, diveId)

      return {
        ...dive,
        merges,
        previousDive: findNeighbour(neighbourIds?.previousId),
        nextDive: findNeighbour(neighbourIds?.nextId),
        buddies: diveBuddiesData,
        equipment: diveEquipmentData,
        tanks: diveTanks,
        photos: divePictures.filter((picture) => picture.kind === 'photo'),
        signatures,
        profileSamples,
        events,
        sources,
      }
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )
}
