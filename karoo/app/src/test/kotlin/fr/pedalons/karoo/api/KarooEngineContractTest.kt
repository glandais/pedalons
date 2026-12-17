package fr.pedalons.karoo.api

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import de.jonasfranz.ktor.client.karoo.KarooSystemNotConnectedException
import fr.pedalons.karoo.support.KarooHttpAnswer
import fr.pedalons.karoo.support.ShadowKarooSystemService
import fr.pedalons.karoo.support.header
import io.hammerhead.karooext.KarooSystemService
import io.hammerhead.karooext.models.OnHttpResponse
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * The real `ktor-client-karoo` engine under [PedalonsApiClient] (docs/LEDGER_*.md API-190): what
 * the Karoo System Service receives for each call of the app, and how its `HttpResponseState` comes
 * back as a result. The service itself is [ShadowKarooSystemService]; only the `PhoneService`
 * behind it is left to a real Karoo. [PedalonsApiClientTest] holds the same table on a MockEngine.
 */
@RunWith(RobolectricTestRunner::class)
@Config(shadows = [ShadowKarooSystemService::class])
class KarooEngineContractTest {

    private val base = "https://api.example.test"
    private val context: Context = ApplicationProvider.getApplicationContext()
    private lateinit var client: PedalonsApiClient

    private val tokenJson =
        """{"accessToken":"acc","tokenType":"Bearer","expiresIn":3600,"refreshToken":"ref"}"""

    private val deviceCodeJson =
        """{"deviceCode":"dc","userCode":"ABC123","verificationUri":"https://x/karoo",
           "verificationUriComplete":"https://x/karoo?code=ABC123","expiresIn":600,"interval":5}"""

    @Before
    fun setUp() {
        ShadowKarooSystemService.reset()
        PedalonsApiClient.engineFactoryForTests = null
        // The public constructor, as KarooConnection builds it: the real Karoo engine.
        client = PedalonsApiClient(base, KarooSystemService(context))
    }

    @After
    fun tearDown() {
        client.close()
        ShadowKarooSystemService.reset()
    }

    private fun answer(answer: KarooHttpAnswer) {
        ShadowKarooSystemService.http = { answer }
    }

    private fun answer(status: Int, body: String) =
        answer(KarooHttpAnswer.Complete(status, body = body))

    private val only: OnHttpResponse.MakeHttpRequest
        get() {
            val requests = ShadowKarooSystemService.httpRequests
            assertEquals("exactly one request expected: $requests", 1, requests.size)
            return requests.single()
        }

    private fun OnHttpResponse.MakeHttpRequest.bodyText() = body?.decodeToString() ?: ""

    private fun <T> Result<T>.failure(): Throwable {
        assertTrue("expected a failure but got $this", isFailure)
        return exceptionOrNull()!!
    }

    /** Every HTTP consumer the engine added was removed, and none is left registered. */
    private fun assertConsumersPaired(expected: Int) {
        val ids = ShadowKarooSystemService.httpConsumerIds
        val calls = ShadowKarooSystemService.calls
        assertEquals("one consumer per request: $calls", expected, ids.size)
        assertEquals("ids are unique: $ids", expected, ids.toSet().size)
        for (id in ids) {
            assertTrue("added: $id in $calls", calls.contains("add:$id"))
            assertTrue("removed: $id in $calls", calls.contains("remove:$id"))
            assertTrue(
                "removed after added: $id in $calls",
                calls.indexOf("add:$id") < calls.indexOf("remove:$id"),
            )
        }
        assertTrue(
            "no consumer left: ${ShadowKarooSystemService.liveHttpConsumers()}",
            ShadowKarooSystemService.liveHttpConsumers().isEmpty(),
        )
    }

    // === What the Karoo service receives ===

    @Test
    fun requestDeviceCode_postsTheKarooClientIdAsJson() {
        answer(200, deviceCodeJson)
        val result = runBlocking { client.requestDeviceCode() }

        assertEquals("ABC123", result.getOrThrow().userCode)
        val req = only
        assertEquals("POST", req.method)
        assertEquals("$base/api/device/oauth/device", req.url)
        assertNull(req.header("Authorization"))
        assertTrue(req.header("Content-Type")!!.startsWith("application/json"))
        // API-65: without it the Karoo is listed as « Autre ».
        assertEquals("""{"clientId":"karoo"}""", req.bodyText())
        // The library's choice: a request sent while the phone is unreachable does not wait for it
        // (docs/LEDGER_*.md API-263).
        assertFalse(req.waitForConnection)
    }

    @Test
    fun pollForToken_postsTheDeviceCodeGrantWithoutBearer() {
        answer(200, tokenJson)
        val result = runBlocking { client.pollForToken("dc-1") }

        assertEquals("acc", result.getOrThrow().accessToken)
        val req = only
        assertEquals("POST", req.method)
        assertEquals("$base/api/device/oauth/token", req.url)
        assertNull(req.header("Authorization"))
        assertTrue(req.header("Content-Type")!!.startsWith("application/json"))
        assertTrue(req.bodyText(), req.bodyText().contains("\"deviceCode\":\"dc-1\""))
        assertTrue(req.bodyText(), req.bodyText().contains(TokenRequest.GRANT_TYPE_DEVICE_CODE))
        assertFalse(req.waitForConnection)
    }

    @Test
    fun refreshToken_postsTheRefreshGrantWithoutBearer() {
        answer(200, tokenJson)
        val result = runBlocking { client.refreshToken("old-refresh") }

        assertEquals("ref", result.getOrThrow().refreshToken)
        val req = only
        assertEquals("POST", req.method)
        assertEquals("$base/api/device/oauth/token", req.url)
        assertNull(req.header("Authorization"))
        assertTrue(req.header("Content-Type")!!.startsWith("application/json"))
        assertTrue(req.bodyText(), req.bodyText().contains("\"refreshToken\":\"old-refresh\""))
        assertTrue(req.bodyText(), req.bodyText().contains(TokenRequest.GRANT_TYPE_REFRESH))
    }

    @Test
    fun getUserStatus_getsMeWithTheBearer() {
        answer(200, """{"connectedGpsServices":["HAMMERHEAD"]}""")
        val result = runBlocking { client.getUserStatus("tok") }

        assertEquals(listOf("HAMMERHEAD"), result.getOrThrow().connectedGpsServices)
        val req = only
        assertEquals("GET", req.method)
        assertEquals("$base/api/device/me", req.url)
        assertEquals("Bearer tok", req.header("Authorization"))
        assertFalse(req.waitForConnection)
    }

    @Test
    fun getRoutes_asksForStagesAndDetailsWithTheBearer() {
        answer(200, """{"rides":[],"routes":[]}""")
        val result = runBlocking { client.getRoutes("tok") }

        assertTrue(result.isSuccess)
        val req = only
        assertEquals("GET", req.method)
        // Without stages=true the trip stages disappear (API-168), without details=true the rows
        // lose their team, place and status (API-194).
        assertEquals("$base/api/device/routes?stages=true&details=true", req.url)
        assertEquals("Bearer tok", req.header("Authorization"))
    }

    @Test
    fun getRoutes_sendsThePositionWhenGiven() {
        answer(200, """{"rides":[],"routes":[]}""")
        runBlocking { client.getRoutes("tok", lat = 45.5, lon = 4.25) }
        assertEquals(
            "$base/api/device/routes?stages=true&details=true&lat=45.5&lon=4.25",
            only.url,
        )
    }

    @Test
    fun syncRoute_postsToTheRouteWithTheBearer() {
        answer(200, """{"success":true,"externalRouteId":"ext"}""")
        val result = runBlocking { client.syncRoute("tok", "team-a", "galibier") }

        assertTrue(result.getOrThrow().success)
        val req = only
        assertEquals("POST", req.method)
        assertEquals("$base/api/device/routes/team-a/galibier/sync?type=hammerhead", req.url)
        assertEquals("Bearer tok", req.header("Authorization"))
        assertFalse(req.waitForConnection)
    }

    // === How the answers come back ===

    @Test
    fun pollForToken_pendingAndExpiredAreTold() {
        answer(400, """{"code":"AUTHORIZATION_PENDING"}""")
        assertTrue(
            runBlocking { client.pollForToken("dc") }.failure() is AuthorizationPendingException,
        )
        answer(400, """{"code":"TOKEN_EXPIRED"}""")
        assertTrue(runBlocking { client.pollForToken("dc") }.failure() is TokenExpiredException)
    }

    @Test
    fun unauthorized_isTheUnauthorizedException() {
        answer(401, """{"code":"UNAUTHORIZED"}""")
        assertTrue(runBlocking { client.getRoutes("tok") }.failure() is UnauthorizedException)
        assertTrue(runBlocking { client.getUserStatus("tok") }.failure() is UnauthorizedException)
        assertTrue(
            runBlocking { client.syncRoute("tok", "t", "r") }.failure() is UnauthorizedException,
        )
    }

    @Test
    fun serverError_isAnApiExceptionWithItsStatus() {
        answer(503, "down")
        val e = runBlocking { client.getRoutes("tok") }.failure()
        assertTrue("$e", e is ApiException)
        assertEquals(503, (e as ApiException).status)
        assertEquals("down", e.message)
    }

    @Test
    fun unreadable200_isAnApiExceptionNotANetworkFailure() {
        answer(200, "not json")
        val e = runBlocking { client.getRoutes("tok") }.failure()
        assertTrue("$e", e is ApiException)
        assertEquals(200, (e as ApiException).status)
    }

    @Test
    fun syncErrorCode_isReadFromTheBody() {
        answer(409, """{"code":"GPS_RECONNECT_REQUIRED","message":"reconnect"}""")
        val e = runBlocking { client.syncRoute("tok", "t", "r") }.failure()
        assertTrue("$e", e is ApiException)
        assertEquals(409, (e as ApiException).status)
        assertEquals("GPS_RECONNECT_REQUIRED", e.code)
    }

    @Test
    fun queuedAndInProgress_areIgnoredUntilComplete() {
        answer(
            KarooHttpAnswer.Staged(
                KarooHttpAnswer.Complete(200, body = """{"connectedGpsServices":["HAMMERHEAD"]}"""),
            ),
        )
        val result = runBlocking { client.getUserStatus("tok") }
        assertEquals(listOf("HAMMERHEAD"), result.getOrThrow().connectedGpsServices)
        assertConsumersPaired(1)
    }

    @Test
    fun anAnswerHeldBack_isWaitedFor() {
        val gate = CompletableDeferred<Unit>()
        ShadowKarooSystemService.http = {
            gate.await()
            KarooHttpAnswer.Complete(200, body = """{"connectedGpsServices":[]}""")
        }
        val result = runBlocking {
            val call = async { client.getUserStatus("tok") }
            delay(300)
            assertFalse("no answer yet", call.isCompleted)
            gate.complete(Unit)
            call.await()
        }
        assertEquals(emptyList<String>(), result.getOrThrow().connectedGpsServices)
    }

    @Test
    fun failedComplete_isAnApiExceptionWithStatus0() {
        // The engine never reads `Complete.error`: a request the phone could not send comes back as
        // an answer of status 0 with an empty body (assumed shape, API-263).
        answer(KarooHttpAnswer.Failed("phone unreachable"))
        val e = runBlocking { client.getRoutes("tok") }.failure()
        assertTrue("$e", e is ApiException)
        assertEquals(0, (e as ApiException).status)
        assertEquals("", e.message)
        assertConsumersPaired(1)
    }

    @Test
    fun serviceDisconnected_isTheEnginesException_andSendsNothing() {
        ShadowKarooSystemService.connected = false
        val e = runBlocking { client.getRoutes("tok") }.failure()
        assertTrue("$e", e is KarooSystemNotConnectedException)
        assertTrue(ShadowKarooSystemService.httpRequests.isEmpty())
        assertTrue(ShadowKarooSystemService.calls.none { it.startsWith("add:") })
    }

    @Test
    fun everyRequest_addsItsOwnConsumerAndRemovesIt() {
        ShadowKarooSystemService.http = { req ->
            when {
                req.url.endsWith("/me") ->
                    KarooHttpAnswer.Complete(200, body = """{"connectedGpsServices":[]}""")
                req.url.contains("/oauth/token") -> KarooHttpAnswer.Complete(200, body = tokenJson)
                req.url.contains("/sync") -> KarooHttpAnswer.Complete(500, body = "boom")
                else -> KarooHttpAnswer.Complete(200, body = """{"rides":[],"routes":[]}""")
            }
        }
        runBlocking {
            client.refreshToken("r")
            client.getUserStatus("tok")
            client.getRoutes("tok")
            client.syncRoute("tok", "t", "r")
        }
        assertConsumersPaired(4)
    }

    /**
     * The caller giving up — a screen closed, a sign-in cancelled — is a real cancellation: the
     * caller's job ends cancelled at once, without waiting for the engine's 10 s, and the engine
     * removes its consumer. What must stay true when a request without an answer becomes a network
     * failure (docs/LEDGER_*.md API-283).
     */
    @Test
    fun callerCancelled_isACancellation_andTheConsumerIsRemoved() {
        answer(KarooHttpAnswer.Silent)
        val started = System.nanoTime()
        runBlocking {
            val call = async { client.getRoutes("tok") }
            while (ShadowKarooSystemService.httpRequests.isEmpty()) delay(10)
            call.cancel()
            call.join()
            assertTrue("the caller's job is cancelled", call.isCancelled)
            // The engine removes its consumer from its own coroutine: give it a moment.
            repeat(200) {
                if (ShadowKarooSystemService.liveHttpConsumers().isEmpty()) return@runBlocking
                delay(10)
            }
        }
        val elapsedMs = (System.nanoTime() - started) / 1_000_000

        assertTrue("did not wait for the engine's timeout: $elapsedMs ms", elapsedMs < 5_000)
        assertConsumersPaired(1)
    }

    /**
     * A timeout of the caller's own (`withTimeout` around the call) is the caller's cancellation,
     * not a request without an answer: it is rethrown, never turned into a network failure
     * (docs/LEDGER_*.md API-283). The app sets none today; this keeps the translation honest.
     */
    @Test
    fun callerOwnTimeout_isRethrown_notANetworkFailure() {
        answer(KarooHttpAnswer.Silent)
        var returned: Result<RoutesResponse>? = null
        val started = System.nanoTime()
        val thrown = runCatching {
            runBlocking { withTimeout(300) { returned = client.getRoutes("tok") } }
        }
        val elapsedMs = (System.nanoTime() - started) / 1_000_000

        assertNull("the client returned instead of rethrowing: $returned", returned)
        assertTrue(
            "${thrown.exceptionOrNull()}",
            thrown.exceptionOrNull() is TimeoutCancellationException,
        )
        assertTrue("the caller's 300 ms, not the engine's 10 s: $elapsedMs ms", elapsedMs < 5_000)
    }

    /**
     * A request the service never answers ends after the engine's default 10 s as a network
     * failure, an `IOException`, no longer a cancellation the callers would rethrow
     * (docs/LEDGER_*.md API-283). Waits the real 10 s: the engine's timeout is not changed.
     */
    @Test
    fun noAnswer_isANetworkFailureAfterTenSeconds_andTheConsumerIsRemoved() {
        answer(KarooHttpAnswer.Silent)
        val started = System.nanoTime()
        val e = runBlocking { client.getRoutes("tok") }.failure()
        val elapsedMs = (System.nanoTime() - started) / 1_000_000

        assertTrue("$e", e is IOException)
        assertFalse("$e", e is CancellationException)
        assertEquals(PedalonsApiClient.NO_ANSWER, e.message)
        assertTrue("the engine's own timeout: ${e.cause}", e.cause is TimeoutCancellationException)
        assertTrue("waited the engine's 10 s: $elapsedMs ms", elapsedMs in 9_500..15_000)
        assertConsumersPaired(1)
    }
}
