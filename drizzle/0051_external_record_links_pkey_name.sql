-- PostgreSQL stored the generated key under its truncated 63-character name.
ALTER TABLE "external_record_links" RENAME CONSTRAINT "external_record_links_external_record_id_canonical_entity_type_" TO "external_record_links_pkey";
