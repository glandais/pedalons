package fr.pedalons.karoo

import android.content.Intent
import fr.pedalons.karoo.api.PedalonsApiClient
import fr.pedalons.karoo.auth.AuthActivity
import fr.pedalons.karoo.auth.AuthManager
import fr.pedalons.karoo.support.AppTestBase
import fr.pedalons.karoo.support.Fixtures
import fr.pedalons.karoo.support.KarooHttpAnswer
import fr.pedalons.karoo.support.Reply
import fr.pedalons.karoo.support.ShadowKarooSystemService
import fr.pedalons.karoo.support.ok
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/**
 * The app on the real `ktor-client-karoo` engine (docs/LEDGER_*.md API-190): every request goes
 * through the Karoo System Service ([ShadowKarooSystemService.httpRequests]) instead of a Ktor
 * MockEngine, and is answered by the same [fr.pedalons.karoo.support.FakeBackend]. What only the
 * `PhoneService` behind the service can tell is left to a real Karoo.
 */
@RunWith(RobolectricTestRunner::class)
@Config(shadows = [ShadowKarooSystemService::class], qualifiers = "en-w256dp-h1200dp-300dpi")
class KarooEngineFlowTest : AppTestBase() {

    /** After [AppTestBase.baseSetUp] (JUnit runs the superclass's `@Before` first). */
    @Before
    fun onTheRealEngine() {
        PedalonsApiClient.engineFactoryForTests = null
        ShadowKarooSystemService.http = backend::karooAnswer
    }

    private fun home() {
        signIn()
        launch()
        waitForHome()
        compose.waitForIdle()
    }

    /** « My next rides », its first row selected. */
    private fun openRegistered() {
        select()
        assertNotShown("Pédalons")
    }

    private fun syncRequests() =
        ShadowKarooSystemService.httpRequests.filter { it.url.contains("/sync?") }

    /** Every request passed through the Karoo service: none slipped onto a MockEngine. */
    private fun assertAllThroughTheKaroo() {
        assertTrue("requests were made", backend.requests.isNotEmpty())
        assertEquals(
            "every request through the Karoo service",
            backend.requests.size,
            ShadowKarooSystemService.httpRequests.size,
        )
    }

    /**
     * Each HTTP request added its own consumer and removed it; the user profile's consumer is the
     * only other one, still registered while the app is open.
     */
    private fun assertHttpConsumersAllRemoved() {
        val calls = ShadowKarooSystemService.calls
        val http = ShadowKarooSystemService.httpConsumerIds.toSet()
        assertEquals(ShadowKarooSystemService.httpRequests.size, http.size)
        for (id in http) {
            assertTrue("removed: $id in $calls", calls.contains("remove:$id"))
        }
        assertTrue(
            "no HTTP consumer left: ${ShadowKarooSystemService.liveHttpConsumers()}",
            ShadowKarooSystemService.liveHttpConsumers().isEmpty(),
        )
        val others = calls.filter { it.startsWith("add:") }.map { it.removePrefix("add:") } - http
        assertEquals("one other consumer, the user profile: $calls", 1, others.size)
        assertTrue("the profile stays: $calls", !calls.contains("remove:${others.single()}"))
    }

    // === The paths a rider takes ===

    @Test
    fun coldStartWithAnExpiredToken_isOneOfEach_throughTheKaroo() {
        signIn(access = "old-access", refresh = "old-refresh", expiresIn = -10)
        launch()
        waitForHome()
        compose.waitForIdle()

        assertEquals(1, backend.requests.count { it.isRefresh })
        assertEquals(1, backend.count("GET", "/api/device/me"))
        assertEquals(1, backend.count("GET", "/api/device/routes"))
        assertEquals(
            listOf(
                "POST https://www.pedalons.fr/api/device/oauth/token",
                "GET https://www.pedalons.fr/api/device/me",
                "GET https://www.pedalons.fr/api/device/routes?stages=true&details=true",
            ),
            ShadowKarooSystemService.httpRequests.map { "${it.method} ${it.url}" },
        )
        // The refreshed token is the one the next calls carry.
        assertTrue(backend.requests.drop(1).all { it.bearer == "refreshed" })
        assertAllThroughTheKaroo()
        assertHttpConsumersAllRemoved()
    }

    @Test
    fun signInByCode_storesTheTokens_throughTheKaroo() {
        var polls = 0
        backend.devicePoll = {
            polls++
            if (polls < 2) Reply(400, """{"code":"AUTHORIZATION_PENDING"}""")
            else ok(Fixtures.tokenJson("device-access", "device-refresh"))
        }
        val intent =
            Intent(context, AuthActivity::class.java)
                .putExtra(AuthActivity.EXTRA_BASE_URL, "https://www.pedalons.fr")
        val authActivity = launchActivity<AuthActivity>(intent)

        waitForText("ABC123")
        waitForText("Connected", 20_000)
        assertEquals("device-refresh", runBlocking { AuthManager(context).getRefreshToken() })
        assertEquals("device-access", runBlocking { AuthManager(context).getValidAccessToken() })
        compose.waitUntil(10_000) { authActivity.isFinishing }
        assertEquals(AuthActivity.RESULT_SUCCESS, shadowOf(authActivity).resultCode)

        assertEquals(
            listOf(
                "/api/device/oauth/device",
                "/api/device/oauth/token",
                "/api/device/oauth/token",
            ),
            backend.requests.map { it.path },
        )
        assertTrue(
            ShadowKarooSystemService.httpRequests.last().body!!.decodeToString(),
            ShadowKarooSystemService.httpRequests
                .last()
                .body!!
                .decodeToString()
                .contains("\"deviceCode\":\"device-code-1\""),
        )
        assertAllThroughTheKaroo()
    }

    @Test
    fun registeredRow_syncsItsRoute_throughTheKaroo() {
        home()
        openRegistered()

        select()

        waitForText("Route sent")
        val sync = syncRequests().single()
        assertEquals("POST", sync.method)
        assertEquals(
            "https://www.pedalons.fr/api/device/routes/team-a/route-Fast/sync?type=hammerhead",
            sync.url,
        )
        assertEquals("stored-access", backend.syncRequests().single().bearer)
        assertAllThroughTheKaroo()
        assertHttpConsumersAllRemoved()
    }

    // === When the Karoo service cannot carry the request ===

    @Test
    fun serviceDisconnectedAfterHome_refreshShowsTheNetworkError() {
        home()
        val before = ShadowKarooSystemService.httpRequests.size
        ShadowKarooSystemService.connected = false

        clickDescription("Refresh")

        waitForText("Could not load")
        assertShown(NO_NETWORK)
        assertEquals(
            "nothing handed to the service",
            before,
            ShadowKarooSystemService.httpRequests.size,
        )
    }

    /**
     * The assumed answer of a `PhoneService` that could not send anything (status 0, `error` set,
     * never read by the engine; API-263): the row says « Could not send », like a server error.
     */
    @Test
    fun syncAnsweredWithAnError_showsCouldNotSendOnTheRow() {
        home()
        ShadowKarooSystemService.http = { request ->
            if (request.url.contains("/sync?")) KarooHttpAnswer.Failed("no phone")
            else backend.karooAnswer(request)
        }
        openRegistered()

        select()

        waitForText("Could not send")
        assertNotShown("Route sent", "Sending…")
        assertEquals(1, syncRequests().size)
        assertHttpConsumersAllRemoved()
    }

    /**
     * CHARACTERIZATION: a sync the service never answers ends, after the engine's 10 s, in a
     * `TimeoutCancellationException` the app rethrows as a cancellation: the row stays on «
     * Sending… » and the route cannot be sent again — a defect, docs/LEDGER_*.md API-283. The
     * engine does remove its consumer. Waits the real 10 s.
     */
    @Test
    fun syncNeverAnswered_theRowStaysSending() {
        home()
        ShadowKarooSystemService.http = { request ->
            if (request.url.contains("/sync?")) KarooHttpAnswer.Silent
            else backend.karooAnswer(request)
        }
        openRegistered()

        select()
        waitForText("Sending…")
        // Past the engine's timeout, its consumer removed.
        compose.waitUntil(20_000) {
            ShadowKarooSystemService.liveHttpConsumers().isEmpty() &&
                ShadowKarooSystemService.calls.contains(
                    "remove:${ShadowKarooSystemService.httpConsumerIds.last()}",
                )
        }
        Thread.sleep(500)
        compose.waitForIdle()

        assertShown("Sending…")
        assertNotShown("Could not send", "Route sent")
        // Select again: the sync still counts as running, nothing more is sent.
        select()
        compose.waitForIdle()
        assertEquals(1, syncRequests().size)
        assertHttpConsumersAllRemoved()
    }

    private companion object {
        const val NO_NETWORK =
            "The Karoo has no connection. Check its Wi-Fi or its paired phone, then try again."
    }
}
