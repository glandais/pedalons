package fr.pedalons.karoo

import fr.pedalons.karoo.auth.AuthActivity
import fr.pedalons.karoo.auth.GpsConnectActivity
import fr.pedalons.karoo.support.AppTestBase
import fr.pedalons.karoo.support.Fixtures
import fr.pedalons.karoo.support.Reply
import fr.pedalons.karoo.support.ShadowKarooSystemService
import fr.pedalons.karoo.support.noAnswer
import fr.pedalons.karoo.support.ok
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * What happens between launching the app and seeing the Home screen: sign-in state, the mandatory
 * Hammerhead step, token refresh (SEC-11), and what a failure at each step looks like.
 */
@RunWith(RobolectricTestRunner::class)
@Config(shadows = [ShadowKarooSystemService::class], qualifiers = "en-w256dp-h427dp-300dpi")
class StartupAndAuthFlowTest : AppTestBase() {

    // === Not signed in ===

    @Test
    fun notAuthenticated_showsTheConnectScreenAndTalksToNobody() {
        launch()
        waitForText("Sign in")
        assertShown("Pédalons", "Scan the QR code with your phone to authenticate")
        assertNotShown("My next rides")
        assertTrue("no request before signing in", backend.requests.isEmpty())
    }

    @Test
    fun connectButton_startsTheDeviceCodeFlowAgainstTheProductionHost() {
        launch()
        waitForText("Sign in")
        click("Sign in")

        val intent = startedForResult()
        assertStartedClass(intent, AuthActivity::class.java)
        assertEquals(
            "https://www.pedalons.fr",
            intent!!.getStringExtra(AuthActivity.EXTRA_BASE_URL),
        )
    }

    @Test
    fun connectScreen_selectKey_startsTheSignInLikeTheButton() {
        // API-187: the keys act on the screen shown, not on the navigation hidden under it.
        launch()
        waitForText("Sign in")
        next()
        select()

        assertStartedClass(startedForResult(), AuthActivity::class.java)
        assertNotFinishing()
    }

    @Test
    fun connectScreen_backKeyAndBackButtonFinish() {
        launch()
        waitForText("Sign in")
        assertNotFinishing()
        back()
        assertFinishing()
    }

    @Test
    fun connectScreen_backButtonTouchFinishes() {
        launch()
        waitForText("Sign in")
        clickDescription("Back")
        assertFinishing()
    }

    @Test
    fun connectScreen_otherKeysDoNothing() {
        launch()
        waitForText("Sign in")
        next()
        previous()
        select()
        assertShown("Sign in")
        assertNotFinishing()
    }

    @Test
    fun authSucceeded_loadsTheRoutes() {
        launch()
        waitForText("Sign in")
        click("Sign in")
        startedForResult()

        // AuthActivity stores the tokens, then reports success.
        signIn()
        deliverResult(AuthActivity.RESULT_SUCCESS)

        waitForHome()
        assertNotShown("Sign in")
        assertTrue(backend.requests.any { it.path == "/api/device/routes" })
    }

    @Test
    fun authCancelled_staysOnTheConnectScreen() {
        launch()
        waitForText("Sign in")
        click("Sign in")
        deliverResult(AuthActivity.RESULT_CANCELLED)

        assertShown("Sign in")
        assertNotFinishing()
        assertTrue(backend.requests.isEmpty())
    }

    // === Signed in: loading ===

    @Test
    fun signedIn_checksTheAccountThenLoadsRoutesWithTheBearer() {
        signIn(access = "tok-1")
        launch()
        waitForHome()

        // CHARACTERIZATION: the account check and the routes load race at startup (the effect
        // restarts), so their order varies from run to run: only their presence is pinned.
        val me = backend.requests.first { it.path == "/api/device/me" }
        assertEquals("GET", me.method)
        assertEquals("tok-1", me.bearer)

        val routes = backend.requests.filter { it.path == "/api/device/routes" }
        assertTrue("routes requested", routes.isNotEmpty())
        // The app does not send its position; it asks for the trip stages (API-168).
        assertTrue(
            routes.all {
                it.bearer == "tok-1" && it.query == mapOf("stages" to "true", "details" to "true")
            },
        )
        // Nothing else was needed: the access token was valid, so no refresh.
        assertTrue(backend.requests.none { it.isRefresh })
        assertTrue(backend.unexpected.isEmpty())
    }

    @Test
    fun whileTheRoutesLoad_theSkeletonIsShown() {
        signIn()
        val gate = CompletableDeferred<Unit>()
        backend.routes = {
            gate.await()
            ok(Fixtures.routesJson())
        }
        launch()

        // Skeleton: the app bar, no menu, no connect button.
        waitForText("Pédalons")
        compose.waitForIdle()
        assertNotShown("Sign in", "My next rides", "Could not load")

        gate.complete(Unit)
        waitForHome()
    }

    @Test
    fun hardwareKeysDoNothingOnTheSkeleton() {
        signIn()
        val gate = CompletableDeferred<Unit>()
        backend.routes = {
            gate.await()
            ok(Fixtures.routesJson())
        }
        launch()
        waitForText("Pédalons")
        next()
        select()
        assertNotShown("My next rides")
        gate.complete(Unit)
        waitForHome()
    }

    // === Hammerhead step ===

    @Test
    fun hammerheadNotConnected_startsTheGpsConnectFlowAndLoadsNothing() {
        signIn()
        backend.me = { ok("""{"connectedGpsServices":["GARMIN"]}""") }
        launch()

        compose.waitUntil(10_000) { backend.requests.any { it.path == "/api/device/me" } }
        compose.waitForIdle()
        val intent = startedForResult()
        assertStartedClass(intent, GpsConnectActivity::class.java)
        assertEquals(
            "https://www.pedalons.fr",
            intent!!.getStringExtra(GpsConnectActivity.EXTRA_BASE_URL),
        )
        // Behind it, the skeleton keeps waiting: no routes yet.
        assertTrue(backend.requests.none { it.path == "/api/device/routes" })
        assertNotShown("My next rides", "Sign in")
    }

    @Test
    fun hammerheadStepCompleted_loadsTheRoutes() {
        signIn()
        backend.me = { ok("""{"connectedGpsServices":[]}""") }
        launch()
        compose.waitUntil(10_000) { backend.requests.any { it.path == "/api/device/me" } }
        compose.waitForIdle()
        startedForResult()

        deliverResult(GpsConnectActivity.RESULT_SUCCESS)

        waitForHome()
        assertTrue(backend.requests.any { it.path == "/api/device/routes" })
    }

    @Test
    fun hammerheadStepLogout_clearsTheTokensAndShowsConnect() {
        signIn()
        backend.me = { ok("""{"connectedGpsServices":[]}""") }
        launch()
        compose.waitUntil(10_000) { backend.requests.any { it.path == "/api/device/me" } }
        compose.waitForIdle()
        startedForResult()

        deliverResult(GpsConnectActivity.RESULT_LOGOUT)

        waitForText("Sign in")
        assertNull(runBlocking { auth.getRefreshToken() })
        assertNull(runBlocking { auth.getValidAccessToken() })
    }

    @Test
    fun hammerheadStepLeftWithoutAnswer_closesTheApp() {
        signIn()
        backend.me = { ok("""{"connectedGpsServices":[]}""") }
        launch()
        compose.waitUntil(10_000) { backend.requests.any { it.path == "/api/device/me" } }
        compose.waitForIdle()
        startedForResult()

        deliverResult(0)

        assertFinishing()
    }

    // API-188: an account that could not be read is not taken for a linked one.
    private fun assertErrorAfterFailedAccountCheck(reply: suspend () -> Reply, reason: String) {
        backend.me = { reply() }
        signIn()
        launch()
        waitForText("Could not load")
        assertShown(reason)
        assertTrue(backend.requests.none { it.path == "/api/device/routes" })
        assertEquals("stored-refresh", runBlocking { auth.getRefreshToken() })
    }

    @Test
    fun accountCheckServerError_showsTheServerError_andLoadsNothing() =
        assertErrorAfterFailedAccountCheck({ Reply(500, "boom") }, SERVER_DOWN)

    @Test
    fun accountCheckUnreadable_showsTheServerError_andLoadsNothing() =
        assertErrorAfterFailedAccountCheck({ Reply(200, "not json") }, SERVER_DOWN)

    @Test
    fun accountCheckOffline_showsTheNetworkError_andLoadsNothing() =
        assertErrorAfterFailedAccountCheck({ throw java.io.IOException() }, NO_NETWORK)

    @Test
    fun accountCheckNeverAnswered_showsTheNetworkError_andLoadsNothing() =
        assertErrorAfterFailedAccountCheck({ noAnswer() }, NO_NETWORK)

    @Test
    fun accountCheck401_signsOut() {
        backend.me = { Reply(401, "{}") }
        signIn()
        launch()
        waitForText("Sign in")
        assertNull(runBlocking { auth.getRefreshToken() })
        assertTrue(backend.requests.none { it.path == "/api/device/routes" })
    }

    @Test
    fun accountCheckFailed_retryChecksAgainThenLoads() {
        var failing = true
        backend.me = {
            if (failing) Reply(500, "boom") else ok("""{"connectedGpsServices":["HAMMERHEAD"]}""")
        }
        signIn()
        launch()
        waitForText("Could not load")
        failing = false
        click("Try again")
        waitForHome()
        assertEquals(2, backend.count("GET", "/api/device/me"))
    }

    // === Tokens ===

    @Test
    fun expiredAccessToken_isRefreshedBeforeAnythingElse() {
        signIn(access = "old-access", refresh = "old-refresh", expiresIn = -10)
        launch()
        waitForHome()

        val first = backend.requests.first()
        assertEquals("POST", first.method)
        assertEquals("/api/device/oauth/token", first.path)
        assertEquals("""{"grantType":"refresh_token","refreshToken":"old-refresh"}""", first.body)
        assertNull("no bearer on a refresh", first.bearer)
        // Everything after it uses the new access token.
        val rest = backend.requests.drop(1)
        assertTrue(rest.isNotEmpty())
        assertTrue(
            backend.paths().toString(),
            rest.all { it.isRefresh || it.bearer == "refreshed" },
        )
        // One refresh: the same refresh token sent twice would read as a replay (SEC-11).
        assertEquals(backend.paths().toString(), 1, backend.requests.count { it.isRefresh })
        assertTrue(backend.requests.filter { it.isRefresh }.all { it.body.contains("old-refresh") })
    }

    /** Requests of a cold start with an expired token, once the Home screen is shown and idle. */
    private fun coldStartCounts(): Triple<Int, Int, Int> {
        signIn(access = "old-access", refresh = "old-refresh", expiresIn = -10)
        launch()
        waitForHome()
        compose.waitForIdle()
        return Triple(
            backend.requests.count { it.isRefresh },
            backend.count("GET", "/api/device/me"),
            backend.count("GET", "/api/device/routes"),
        )
    }

    /**
     * A cold start with an expired token makes one refresh (never the same refresh token replayed,
     * SEC-11), one account check and one load: `runSession` chains them (API-188, API-190).
     */
    @Test
    fun coldStartWithAnExpiredToken_isOneOfEach() {
        val (refreshes, accountChecks, routeLoads) = coldStartCounts()
        assertEquals(1, refreshes)
        assertEquals(1, accountChecks)
        assertEquals(1, routeLoads)
    }

    @Test
    fun refresh_storesTheRotatedRefreshToken() {
        // SEC-11: the refresh token rotates at every refresh, the new one replaces the stored one.
        signIn(access = "old-access", refresh = "old-refresh", expiresIn = -10)
        launch()
        waitForHome()

        assertEquals("rotated", runBlocking { auth.getRefreshToken() })
        assertEquals("refreshed", runBlocking { auth.getValidAccessToken() })
    }

    @Test
    fun refreshAnswerWithoutRefreshToken_keepsTheStoredOne() {
        backend.refresh = { ok(Fixtures.tokenJson("refreshed", refresh = null)) }
        signIn(access = "old-access", refresh = "old-refresh", expiresIn = -10)
        launch()
        waitForHome()

        assertEquals("old-refresh", runBlocking { auth.getRefreshToken() })
        assertEquals("refreshed", runBlocking { auth.getValidAccessToken() })
    }

    @Test
    fun accessTokenExpiringWithinFiveMinutes_isRefreshed() {
        signIn(expiresIn = 299)
        launch()
        waitForHome()
        assertTrue(backend.requests.first().isRefresh)
    }

    @Test
    fun accessTokenValidForMoreThanFiveMinutes_isNotRefreshed() {
        signIn(expiresIn = 400)
        launch()
        waitForHome()
        assertTrue(backend.requests.none { it.isRefresh })
    }

    @Test
    fun refreshFailing_signsOut() {
        backend.refresh = { Reply(400, """{"code":"TOKEN_INVALID"}""") }
        signIn(expiresIn = -10)
        launch()

        waitForText("Sign in")
        assertNull(runBlocking { auth.getRefreshToken() })
        assertNull(runBlocking { auth.getValidAccessToken() })
        // Refused once, never asked again with the same token.
        assertEquals(1, backend.requests.count { it.isRefresh })
        assertTrue(backend.requests.none { it.path == "/api/device/routes" })
        assertTrue(backend.requests.none { it.path == "/api/device/me" })
    }

    @Test
    fun refreshUnreachable_keepsTheTokens_andShowsTheNetworkError() {
        // API-188: no network during the refresh is not a refused session.
        backend.refresh = { throw java.io.IOException("offline") }
        signIn(expiresIn = -10)
        launch()
        waitForText(NO_NETWORK)
        assertEquals("stored-refresh", runBlocking { auth.getRefreshToken() })
    }

    @Test
    fun refreshRateLimited_keepsTheTokens_andShowsTheServerError() {
        // API-332: the reverse proxy's rate limit is not a refused session.
        backend.refresh = { Reply(429, "Too Many Requests") }
        signIn(expiresIn = -10)
        launch()
        waitForText(SERVER_DOWN)
        assertEquals("stored-refresh", runBlocking { auth.getRefreshToken() })
        assertTrue(backend.requests.none { it.path == "/api/device/routes" })
    }

    @Test
    fun refreshNeverAnswered_keepsTheTokens_andShowsTheNetworkError() {
        // API-283: the engine's timeout is no answer, not a refused session nor a cancellation.
        backend.refresh = { noAnswer() }
        signIn(expiresIn = -10)
        launch()
        waitForText(NO_NETWORK)
        assertEquals("stored-refresh", runBlocking { auth.getRefreshToken() })
        assertTrue(backend.requests.none { it.path == "/api/device/routes" })
    }

    @Test
    fun routes401_signsOut() {
        backend.routes = { Reply(401, "{}") }
        signIn()
        launch()

        waitForText("Sign in")
        assertNull(runBlocking { auth.getRefreshToken() })
    }

    // === Errors ===

    @Test
    fun routesServerError_showsTheErrorScreen_andRetryRecovers() {
        var failing = true
        backend.routes = {
            if (failing) Reply(500, "boom") else ok(Fixtures.routesJson())
        }
        signIn()
        launch()

        waitForText("Could not load")
        assertShown("Try again", SERVER_DOWN)
        assertNotShown("My next rides", "Sign in", NO_NETWORK)

        failing = false
        click("Try again")
        waitForHome()
        assertNotShown("Could not load")
        // The session is kept.
        assertEquals("stored-refresh", runBlocking { auth.getRefreshToken() })
    }

    @Test
    fun routesNetworkFailure_showsTheErrorScreen() {
        backend.routes = { throw java.io.IOException("offline") }
        signIn()
        launch()
        waitForText("Could not load")
        assertShown(NO_NETWORK)
        assertNotShown(SERVER_DOWN)
    }

    @Test
    fun routesNeverAnswered_showsTheNetworkError_andRetryRecovers() {
        // API-283: it used to leave the skeleton on screen for good.
        var answering = false
        backend.routes = { if (answering) ok(Fixtures.routesJson()) else noAnswer() }
        signIn()
        launch()

        waitForText("Could not load")
        assertShown("Try again", NO_NETWORK)
        assertNotShown(SERVER_DOWN)

        answering = true
        click("Try again")
        waitForHome()
        assertEquals("stored-refresh", runBlocking { auth.getRefreshToken() })
    }

    @Test
    fun routesFailureWithoutMessage_showsTheErrorScreen() {
        // API-188: it used to show « No routes available » as if the load had worked.
        backend.routes = { throw java.io.IOException() }
        signIn()
        launch()
        waitForText(NO_NETWORK)
        assertNotShown("No routes available")
    }

    @Test
    fun routesUnreadablePayload_showsTheErrorScreen() {
        backend.routes = { ok("""{"unexpected":true}""") }
        signIn()
        launch()
        waitForText("Could not load")
        assertShown(SERVER_DOWN)
    }

    @Test
    fun retryFailingAgain_staysOnTheErrorScreen() {
        backend.routes = { Reply(500, "boom") }
        signIn()
        launch()
        waitForText("Could not load")
        val before = backend.requests.count { it.path == "/api/device/routes" }

        click("Try again")
        compose.waitUntil(10_000) {
            backend.requests.count { it.path == "/api/device/routes" } > before
        }
        waitForText("Could not load")
    }

    @Test
    fun retry_doesNotRecheckTheAccountNorRefresh() {
        var failing = true
        backend.routes = { if (failing) Reply(500, "boom") else ok(Fixtures.routesJson()) }
        signIn()
        launch()
        waitForText("Could not load")
        val meBefore = backend.count("GET", "/api/device/me")
        failing = false
        click("Try again")
        waitForHome()
        assertEquals(meBefore, backend.count("GET", "/api/device/me"))
    }

    @Test
    fun errorScreen_backFinishes() {
        backend.routes = { Reply(500, "boom") }
        signIn()
        launch()
        waitForText("Could not load")
        back()
        assertFinishing()
    }

    @Test
    fun errorScreen_otherKeysDoNothing() {
        backend.routes = { Reply(500, "boom") }
        signIn()
        launch()
        waitForText("Could not load")
        val loads = backend.count("GET", "/api/device/routes")
        next()
        previous()
        compose.waitForIdle()
        assertShown("Could not load")
        assertEquals(
            "Next/Previous load nothing",
            loads,
            backend.count("GET", "/api/device/routes"),
        )
        assertNotFinishing()
    }

    @Test
    fun errorScreen_selectKey_retriesLikeTheButton() {
        var failing = true
        backend.routes = { if (failing) Reply(500, "boom") else ok(Fixtures.routesJson()) }
        signIn()
        launch()
        waitForText("Could not load")
        val loads = backend.count("GET", "/api/device/routes")

        failing = false
        select()
        waitForHome()
        assertEquals(loads + 1, backend.count("GET", "/api/device/routes"))
        assertNotFinishing()
    }

    // === Closing the app ===

    @Test
    fun closingTheApp_removesTheProfileConsumerBeforeDisconnecting() {
        signIn()
        launch()
        waitForHome()
        val added = ShadowKarooSystemService.calls.filter { it.startsWith("add:") }
        assertEquals(
            "one consumer, the user profile: ${ShadowKarooSystemService.calls}",
            1,
            added.size,
        )
        val id = added.single().removePrefix("add:")

        closeApp()

        val calls = ShadowKarooSystemService.calls
        val removed = calls.indexOf("remove:$id")
        val disconnected = calls.indexOf("disconnect")
        assertTrue("the consumer is removed: $calls", removed >= 0)
        assertTrue("the service is disconnected: $calls", disconnected >= 0)
        assertTrue("removed before disconnect: $calls", removed < disconnected)
        assertEquals("disconnected once: $calls", 1, calls.count { it == "disconnect" })
    }

    // === Home actions ===

    @Test
    fun refreshButton_reloadsTheRoutes() {
        signIn()
        launch()
        waitForHome()
        assertShown("1 ride")

        backend.routes = {
            ok(
                Fixtures.routesJson(
                    rides =
                        listOf(
                            fr.pedalons.karoo.support.Data.twoEntryRide,
                            fr.pedalons.karoo.support.Data.singleEntryRide,
                        ),
                ),
            )
        }
        // The refresh icon says « Refresh » (it said « Loading… » until API-194).
        clickDescription("Refresh")

        waitForText("2 rides")
        assertNotShown("1 ride")
    }

    @Test
    fun refreshButton_failureShowsTheErrorScreen() {
        signIn()
        launch()
        waitForHome()

        backend.routes = { Reply(500, "boom") }
        clickDescription("Refresh")
        waitForText("Could not load")
    }

    @Test
    fun refreshButton_401_signsOut() {
        signIn()
        launch()
        waitForHome()

        backend.routes = { Reply(401, "{}") }
        clickDescription("Refresh")

        // API-188: the same rule as the first load (it used to keep the tokens behind the error).
        waitForText("Sign in")
        assertNull(runBlocking { auth.getRefreshToken() })
    }

    @Test
    fun refreshButton_failureWithoutMessage_showsTheErrorScreen() {
        signIn()
        launch()
        waitForHome()

        // API-188: it used to keep the old content without a word.
        backend.routes = { throw java.io.IOException() }
        clickDescription("Refresh")
        waitForText(NO_NETWORK)
    }

    /** API-311: signing back in takes a phone, so a slip of the finger must not sign out. */
    @Test
    fun disconnect_asksFirst_andKeepsTheSessionWhenDeclined() {
        signIn()
        launch()
        waitForHome()

        clickDescription("Settings")
        click("Sign out")
        waitForText("Sign out of this Karoo?")
        assertEquals("stored-refresh", runBlocking { auth.getRefreshToken() })
        clickInDialog("Stay signed in")

        waitForNoText("Sign out of this Karoo?")
        assertShown("My next rides")
        assertEquals("stored-refresh", runBlocking { auth.getRefreshToken() })
    }

    @Test
    fun disconnect_clearsTheTokensAndShowsConnect() {
        signIn()
        launch()
        waitForHome()
        val before = backend.requests.size

        clickDescription("Settings")
        click("Sign out")
        waitForText("Sign out of this Karoo?")
        clickInDialog("Sign out")

        waitForText("Sign in")
        assertNull(runBlocking { auth.getRefreshToken() })
        assertNull(runBlocking { auth.getValidAccessToken() })
        // Signing out is local: nothing is sent to the server.
        assertEquals(before, backend.requests.size)
        assertNotShown("My next rides")
    }

    @Test
    fun homeBack_finishes() {
        signIn()
        launch()
        waitForHome()
        back()
        assertFinishing()
    }

    private companion object {
        const val NO_NETWORK =
            "The Karoo has no connection. Check its Wi-Fi or its paired phone, then try again."
        const val SERVER_DOWN = "Pédalons is not answering right now. Try again in a few minutes."
    }
}
