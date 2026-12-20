package fr.pedalons.enums;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** Where an OAuth application comes from, hence how far it can be trusted (docs/LEDGER_*.md API-307). */
@Schema(
    description =
        "REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP"
            + " package; METADATA_DOCUMENT: described by the document its client_id points to, not"
            + " vetted")
public enum OAuthClientKind {
  /** Declared by a member of the platform: a row of {@code oauth_clients}. */
  REGISTERED,
  /** One of the platform's own clients, known to the code and in no table. */
  BUILTIN,
  /** Described by the metadata document its {@code client_id} (an https URL) points to. */
  METADATA_DOCUMENT
}
