package fr.pedalons.karoo.support

/**
 * What the fake Karoo System Service sends back for one `OnHttpResponse.MakeHttpRequest`, as the
 * real one would through `ktor-client-karoo` (docs/LEDGER_*.md API-190). Scripted per test through
 * [ShadowKarooSystemService.http].
 */
sealed interface KarooHttpAnswer {

    /** The normal case: the phone reached the server, which answered [status]. */
    data class Complete(
        val status: Int,
        val headers: Map<String, String> = mapOf("Content-Type" to "application/json"),
        val body: String? = "{}",
    ) : KarooHttpAnswer

    /** `Queued`, then `InProgress`, then [complete]: only the last one is an answer. */
    data class Staged(val complete: Complete) : KarooHttpAnswer

    /**
     * Nothing could be sent: `Complete` with status 0, no body and [error] set. An assumption of
     * what the `PhoneService` sends then (nobody has read it on a device yet, API-263).
     */
    data class Failed(val error: String) : KarooHttpAnswer

    /** No answer at all: the engine's own timeout decides. */
    data object Silent : KarooHttpAnswer
}
