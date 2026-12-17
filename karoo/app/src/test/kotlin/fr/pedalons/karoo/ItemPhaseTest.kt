package fr.pedalons.karoo

import fr.pedalons.karoo.api.DeviceRegisteredGroup
import fr.pedalons.karoo.api.RoutesResponse
import fr.pedalons.karoo.browse.ItemPhase
import fr.pedalons.karoo.browse.itemPhase
import fr.pedalons.karoo.browse.nextRegistered
import fr.pedalons.karoo.support.Fixtures
import java.time.Instant
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * The phase of a ride group or a trip stage, the rule of the app
 * (`mobile/lib/features/teams/domain/publication_timing.dart`, docs/LEDGER_*.md API-194).
 */
class ItemPhaseTest {

    private val now = Instant.parse("2026-11-11T12:00:00Z")

    private fun phase(start: String?, end: String? = null, status: String? = "PUBLISHED") =
        itemPhase(start, end, status, now)

    @Test
    fun beforeItsDeparture_isUpcoming() {
        assertEquals(ItemPhase.UPCOMING, phase("2026-11-11T12:00:01Z", "2026-11-11T15:00:00Z"))
    }

    @Test
    fun betweenDepartureAndArrival_isUnderWay() {
        assertEquals(ItemPhase.UNDER_WAY, phase("2026-11-11T10:00:00Z", "2026-11-11T12:00:01Z"))
        // The departure itself has happened.
        assertEquals(ItemPhase.UNDER_WAY, phase("2026-11-11T12:00:00Z", "2026-11-11T15:00:00Z"))
    }

    @Test
    fun fromItsArrival_isFinished() {
        assertEquals(ItemPhase.FINISHED, phase("2026-11-11T08:00:00Z", "2026-11-11T12:00:00Z"))
    }

    @Test
    fun withoutAnArrival_lastsThreeHours() {
        assertEquals(ItemPhase.UNDER_WAY, phase("2026-11-11T09:00:01Z"))
        assertEquals(ItemPhase.FINISHED, phase("2026-11-11T09:00:00Z"))
        assertEquals(ItemPhase.UNDER_WAY, phase("2026-11-11T09:00:01Z", "not a date"))
    }

    @Test
    fun cancelled_isNeverUnderWay() {
        assertEquals(
            ItemPhase.FINISHED,
            phase("2026-11-11T10:00:00Z", "2026-11-11T15:00:00Z", "CANCELLED"),
        )
        // Still to come until its departure: nothing to hide before.
        assertEquals(ItemPhase.UPCOMING, phase("2026-11-12T10:00:00Z", status = "CANCELLED"))
    }

    @Test
    fun anUnreadableStart_isUpcoming() {
        assertEquals(ItemPhase.UPCOMING, phase(null))
        assertEquals(ItemPhase.UPCOMING, phase("not a date"))
    }

    @Test
    fun anOlderServerWithoutStatus_isReadAsPublished() {
        assertEquals(ItemPhase.UNDER_WAY, phase("2026-11-11T10:00:00Z", status = null))
    }

    // === nextRegistered: the one « My next rides » names on the home screen ===

    private val json = Json { ignoreUnknownKeys = true }

    private fun registered(vararg groups: String) =
        json.decodeFromString<RoutesResponse>(Fixtures.routesJson(groups = groups.toList()))

    private fun RoutesResponse.nextName() =
        (nextRegistered(now) as DeviceRegisteredGroup?)?.groupName

    @Test
    fun nextRegistered_isTheFirstOneStillToCome() {
        val response =
            registered(
                Fixtures.group("A", start = "2026-11-14T08:30:00Z"),
                Fixtures.group("B", start = "2026-11-15T08:30:00Z"),
            )
        assertEquals("A", response.nextName())
    }

    @Test
    fun nextRegistered_keepsOneUnderWay() {
        val response =
            registered(
                Fixtures.group("A", start = "2026-11-11T10:00:00Z", end = "2026-11-11T15:00:00Z"),
                Fixtures.group("B", start = "2026-11-14T08:30:00Z"),
            )
        assertEquals("A", response.nextName())
    }

    @Test
    fun nextRegistered_skipsTheCancelledAndTheFinished() {
        val response =
            registered(
                Fixtures.group(
                    "Done",
                    start = "2026-11-11T06:00:00Z",
                    end = "2026-11-11T09:00:00Z",
                ),
                // Cancelled before its departure: still listed, never named.
                Fixtures.group("Off", start = "2026-11-13T08:30:00Z", status = "CANCELLED"),
                Fixtures.group("Next", start = "2026-11-14T08:30:00Z"),
            )
        assertEquals("Next", response.nextName())
    }

    @Test
    fun nextRegistered_isNullWhenNothingIsLeft() {
        assertNull(registered().nextName())
        val response =
            registered(
                Fixtures.group("Done", start = "2026-11-10T06:00:00Z"),
                Fixtures.group("Off", start = "2026-11-13T08:30:00Z", status = "CANCELLED"),
            )
        assertNull(response.nextName())
    }
}
