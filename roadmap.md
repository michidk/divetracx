# 🗺️ Divetracx roadmap

What is planned, what is only an idea, and what will not be built. Nothing
here is shipped, and there are no dates. For what works today, see the
[README](README.md); for how it compares, see [comparison.md](comparison.md).

## 🚧 Planned

| | What | Status |
| --- | --- | --- |
| 🧩 | **Integration architecture** for many integrations, one import/export model, and a shared sync layer; existing integrations move onto it ([#93](https://github.com/michidk/divetracx/issues/93)) | [Built](specs/010-integration-layer/spec.md#implementation-status), with gaps listed there |
| 🔄 | **OpenDiving sync** as a built-in connector, not a separate service ([#97](https://github.com/michidk/divetracx/issues/97)) | [Built](specs/009-opendiving-sync/spec.md#implementation-status), with gaps listed there |
| 📴 | **Offline** logbook access and dive logging ([#92](https://github.com/michidk/divetracx/issues/92)) | Not started |
| 🖼️ | **Immich** photo integration, optional ([#94](https://github.com/michidk/divetracx/issues/94)) | Not designed |
| ✍️ | **Signature capture** for dive verification ([#95](https://github.com/michidk/divetracx/issues/95)) | Built: signature pad, image import, signer per signature. Open: signing from a buddy's own device, cropping imported images |
| 🧪 | **Technical-diving data fidelity** audit ([#96](https://github.com/michidk/divetracx/issues/96)) | Not started |

### 🔄 OpenDiving sync

Keep a Divetracx logbook and an [OpenDiving](https://opendiving.app) account in
step both ways. It is a connector next to DiveMate, Garmin, and Subsurface,
built on the integration layer above. The
[specification](specs/009-opendiving-sync/spec.md) has the details.

- **Everything both sides store:** dives with profile, cylinders, buddies, and
  equipment used, plus dive sites, buddies, certifications with card images,
  equipment, and equipment sets.
- **Two-way without automatic merging.** A record changed on both sides since
  the last sync is skipped and listed for the owner, who picks the version to
  keep. The two single directions stay selectable; Divetracx to OpenDiving is
  the default.
- **Directly through the OpenDiving REST API** with an account API key. It
  has read, create, and update endpoints with stable IDs for each of these
  record kinds, which the connector stores to update the same record later.
- **Still open:** DiveJSON file import and export as the offline, no-account
  fallback, and sending Divetracx profiles to OpenDiving, which accepts them
  only as files.

Records only one side has stay there: trips, courses, tags, species, and gear
service history in OpenDiving; photos and signatures in Divetracx.

## 💡 Ideas, not decided

1. 🔄 **Sync you can trust:** preview changed fields before an import applies
   them, and protect a dive's tanks, buddies, gear, and profile the way its
   own values are protected.
2. 💾 **Backup and restore:** a tested recovery path for database, media,
   source links, and original recordings.
3. 🛠️ **Equipment service:** service history and usage-based reminders.
4. 🔗 **Credential sharing:** expiring, revocable links with field selection.
5. ⚙️ **Presets and units:** logging presets and per-dimension units.
6. 🌦️ **Weather and tides:** optional providers, labelled as estimates.
7. 🧳 **Trips and courses:** undecided.

## 🚫 Not planned

- **Marine life:** no species catalogs, sighting counts, or biodiversity
  features.
- **A mandatory hosted service:** core logbook use stays self-hosted.
