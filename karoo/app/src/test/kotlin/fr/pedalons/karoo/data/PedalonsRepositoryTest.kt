package fr.pedalons.karoo.data

import fr.pedalons.karoo.api.PedalonsApiClient
import fr.pedalons.karoo.auth.Session
import fr.pedalons.karoo.support.FakeTokenStore
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.MockRequestHandleScope
import io.ktor.client.engine.mock.respond
import io.ktor.client.request.HttpRequestData
import io.ktor.client.request.HttpResponseData
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import java.io.IOException
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Every mapping of [PedalonsRepository]: what an answer becomes, and when no request is sent. */
class PedalonsRepositoryTest {

    private val routesJson = """{"rides":[],"routes":[]}"""

    private class Rig(val repo: PedalonsRepository, val engine: MockEngine)

    private fun rig(
        store: FakeTokenStore = FakeTokenStore(),
        handler: suspend MockRequestHandleScope.(HttpRequestData) -> HttpResponseData,
    ): Rig {
        val engine = MockEngine { handler(it) }
        val api = PedalonsApiClient("https://api.example.test", engine)
        return Rig(PedalonsRepository(api, Session(store, api)), engine)
    }

    private fun MockRequestHandleScope.answer(
        body: String,
        status: HttpStatusCode = HttpStatusCode.OK,
    ) = respond(body, status, headersOf(HttpHeaders.ContentType, "application/json"))

    private val signedOut
        get() = FakeTokenStore(access = null, refresh = null, expired = true)

    // === loadRoutes ===

    @Test
    fun loadRoutes_loaded_withTheStoredToken() = runBlocking {
        val rig = rig { answer(routesJson) }
        assertTrue(rig.repo.loadRoutes() is RoutesResult.Loaded)
        assertEquals(
            "Bearer stored-access",
            rig.engine.requestHistory.single().headers["Authorization"],
        )
    }

    @Test
    fun loadRoutes_noToken_isUnauthorized_withoutARequest() = runBlocking {
        val rig = rig(signedOut) { answer("{}") }
        assertEquals(RoutesResult.Unauthorized, rig.repo.loadRoutes())
        assertTrue(rig.engine.requestHistory.isEmpty())
    }

    @Test
    fun loadRoutes_401_isUnauthorized() = runBlocking {
        val rig = rig { answer("", HttpStatusCode.Unauthorized) }
        assertEquals(RoutesResult.Unauthorized, rig.repo.loadRoutes())
    }

    @Test
    fun loadRoutes_serverError_isAServerFailure() = runBlocking {
        val rig = rig { answer("boom", HttpStatusCode.InternalServerError) }
        assertEquals(RoutesResult.Failed(LoadError.SERVER), rig.repo.loadRoutes())
    }

    @Test
    fun loadRoutes_unreadableAnswer_isAServerFailure() = runBlocking {
        val rig = rig { answer("""{"unexpected":true}""") }
        assertEquals(RoutesResult.Failed(LoadError.SERVER), rig.repo.loadRoutes())
    }

    @Test
    fun loadRoutes_ioException_isANetworkFailure() = runBlocking {
        val rig = rig { throw IOException("offline") }
        assertEquals(RoutesResult.Failed(LoadError.NETWORK), rig.repo.loadRoutes())
    }

    @Test
    fun loadRoutes_aFailureWithoutMessage_isStillAFailure() = runBlocking {
        // API-188: it used to be « Failed(null) », shown as no error at all.
        val rig = rig { throw IOException() }
        assertEquals(RoutesResult.Failed(LoadError.NETWORK), rig.repo.loadRoutes())
    }

    @Test
    fun loadRoutes_aRefreshThatCouldNotBeHad_isAFailure_notUnauthorized() = runBlocking {
        val rig = rig(FakeTokenStore(expired = true)) { throw IOException("offline") }
        assertEquals(RoutesResult.Failed(LoadError.NETWORK), rig.repo.loadRoutes())
        val server =
            rig(FakeTokenStore(expired = true)) { answer("", HttpStatusCode.ServiceUnavailable) }
        assertEquals(RoutesResult.Failed(LoadError.SERVER), server.repo.loadRoutes())
    }

    @Test
    fun loadRoutes_refreshesAnExpiredToken_thenLoads() = runBlocking {
        val store = FakeTokenStore(expired = true)
        val rig =
            rig(store) {
                if (it.url.encodedPath.endsWith("/token")) {
                    answer(
                        """{"accessToken":"n","tokenType":"Bearer","expiresIn":3600,"refreshToken":"r2"}""",
                    )
                } else {
                    answer(routesJson)
                }
            }
        assertTrue(rig.repo.loadRoutes() is RoutesResult.Loaded)
        assertEquals(2, rig.engine.requestHistory.size)
        assertEquals("r2", store.refresh)
    }

    @Test
    fun loadRoutes_aRefusedRefresh_isUnauthorized() = runBlocking {
        val rig =
            rig(FakeTokenStore(expired = true)) {
                answer("""{"code":"TOKEN_INVALID"}""", HttpStatusCode.BadRequest)
            }
        assertEquals(RoutesResult.Unauthorized, rig.repo.loadRoutes())
        assertEquals(1, rig.engine.requestHistory.size)
    }

    @Test
    fun loadRoutes_aRateLimitedRefresh_isAFailure() = runBlocking {
        val rig =
            rig(FakeTokenStore(expired = true)) {
                answer("Too Many Requests", HttpStatusCode.TooManyRequests)
            }
        assertEquals(RoutesResult.Failed(LoadError.SERVER), rig.repo.loadRoutes())
        assertEquals(1, rig.engine.requestHistory.size)
    }

    // === hammerheadStatus ===

    @Test
    fun hammerhead_linked() = runBlocking {
        val rig = rig { answer("""{"connectedGpsServices":["HAMMERHEAD"]}""") }
        assertEquals(HammerheadStatus.Linked, rig.repo.hammerheadStatus())
    }

    @Test
    fun hammerhead_notLinked() = runBlocking {
        val rig = rig { answer("""{"connectedGpsServices":["GARMIN"]}""") }
        assertEquals(HammerheadStatus.NotLinked, rig.repo.hammerheadStatus())
    }

    @Test
    fun hammerhead_noToken_isUnauthorized_withoutARequest() = runBlocking {
        val rig = rig(signedOut) { answer("{}") }
        assertEquals(HammerheadStatus.Unauthorized, rig.repo.hammerheadStatus())
        assertTrue(rig.engine.requestHistory.isEmpty())
    }

    @Test
    fun hammerhead_401_isUnauthorized() = runBlocking {
        assertEquals(
            HammerheadStatus.Unauthorized,
            rig { answer("", HttpStatusCode.Unauthorized) }.repo.hammerheadStatus(),
        )
    }

    @Test
    fun hammerhead_500_unreadable_andOffline_areFailures() = runBlocking {
        // API-188: an unread account is not taken for a linked one.
        assertEquals(
            HammerheadStatus.Failed(LoadError.SERVER),
            rig { answer("oops", HttpStatusCode.InternalServerError) }.repo.hammerheadStatus(),
        )
        assertEquals(
            HammerheadStatus.Failed(LoadError.SERVER),
            rig { answer("not json") }.repo.hammerheadStatus(),
        )
        assertEquals(
            HammerheadStatus.Failed(LoadError.NETWORK),
            rig { throw IOException("offline") }.repo.hammerheadStatus(),
        )
    }

    // === syncRoute ===

    @Test
    fun sync_success_isSynced_andPostsToTheRouteWithTheStoredToken() = runBlocking {
        val rig = rig { answer("""{"success":true}""") }
        assertEquals(SyncResult.Synced, rig.repo.syncRoute("team", "route"))
        val request = rig.engine.requestHistory.single()
        assertEquals("/api/device/routes/team/route/sync", request.url.encodedPath)
        assertEquals("Bearer stored-access", request.headers["Authorization"])
    }

    @Test
    fun sync_successFalse_isFailed() = runBlocking {
        val rig = rig { answer("""{"success":false,"message":"nope"}""") }
        assertEquals(SyncResult.Failed, rig.repo.syncRoute("t", "r"))
    }

    @Test
    fun sync_unreadableAnswer_isFailed() = runBlocking {
        assertEquals(SyncResult.Failed, rig { answer("<html>") }.repo.syncRoute("t", "r"))
    }

    @Test
    fun sync_refreshesAnExpiredToken_thenSyncs() = runBlocking {
        val store = FakeTokenStore(expired = true)
        val rig =
            rig(store) {
                if (it.url.encodedPath.endsWith("/token")) {
                    answer(
                        """{"accessToken":"n","tokenType":"Bearer","expiresIn":3600,"refreshToken":"r2"}""",
                    )
                } else {
                    answer("""{"success":true}""")
                }
            }
        assertEquals(SyncResult.Synced, rig.repo.syncRoute("t", "r"))
        assertEquals("Bearer n", rig.engine.requestHistory.last().headers["Authorization"])
        assertEquals("r2", store.refresh)
    }

    @Test
    fun sync_aRefusedRefresh_isUnauthorized_withoutASync() = runBlocking {
        val rig =
            rig(FakeTokenStore(expired = true)) {
                answer("""{"code":"TOKEN_INVALID"}""", HttpStatusCode.BadRequest)
            }
        assertEquals(SyncResult.Unauthorized, rig.repo.syncRoute("t", "r"))
        assertEquals(1, rig.engine.requestHistory.size)
    }

    @Test
    fun sync_aRefreshThatCouldNotBeHad_isFailed_notUnauthorized() = runBlocking {
        val rig = rig(FakeTokenStore(expired = true)) { throw IOException("offline") }
        assertEquals(SyncResult.Failed, rig.repo.syncRoute("t", "r"))
    }

    @Test
    fun sync_noToken_isUnauthorized_withoutARequest() = runBlocking {
        val rig = rig(signedOut) { answer("{}") }
        assertEquals(SyncResult.Unauthorized, rig.repo.syncRoute("t", "r"))
        assertTrue(rig.engine.requestHistory.isEmpty())
    }

    @Test
    fun sync_401_isUnauthorized() = runBlocking {
        val rig = rig { answer("", HttpStatusCode.Unauthorized) }
        assertEquals(SyncResult.Unauthorized, rig.repo.syncRoute("t", "r"))
    }

    @Test
    fun sync_gpsServiceNotConnected_inAJsonField() = runBlocking {
        val body = """{"code":"GPS_SERVICE_NOT_CONNECTED","message":"x"}"""
        val rig = rig { answer(body, HttpStatusCode.BadRequest) }
        assertEquals(SyncResult.HammerheadNotLinked, rig.repo.syncRoute("t", "r"))
    }

    @Test
    fun sync_theCodeCounts_notTheText() = runBlocking {
        val body = """{"code":"OTHER","message":"failed: GPS_SERVICE_NOT_CONNECTED for you"}"""
        assertEquals(
            SyncResult.Failed,
            rig { answer(body, HttpStatusCode.BadRequest) }.repo.syncRoute("t", "r"),
        )
        assertEquals(
            SyncResult.Failed,
            rig { answer("error GPS_SERVICE_NOT_CONNECTED", HttpStatusCode.InternalServerError) }
                .repo
                .syncRoute("t", "r"),
        )
    }

    @Test
    fun sync_reconnectRequired_offersTheLinkAgain() = runBlocking {
        val body = """{"code":"GPS_RECONNECT_REQUIRED","message":"x"}"""
        val rig = rig { answer(body, HttpStatusCode.Conflict) }
        assertEquals(SyncResult.HammerheadNotLinked, rig.repo.syncRoute("t", "r"))
    }

    @Test
    fun sync_rateLimitedOrFailedAtTheService_isFailed() = runBlocking {
        for ((code, status) in
            listOf(
                "GPS_RATE_LIMITED" to HttpStatusCode.TooManyRequests,
                "GPS_UPLOAD_FAILED" to HttpStatusCode.ServiceUnavailable,
            )) {
            val body = """{"code":"$code","message":"x"}"""
            assertEquals(
                SyncResult.Failed,
                rig { answer(body, status) }.repo.syncRoute("t", "r"),
            )
        }
    }

    @Test
    fun sync_otherFailures_areFailed() = runBlocking {
        assertEquals(
            SyncResult.Failed,
            rig { answer("boom", HttpStatusCode.InternalServerError) }.repo.syncRoute("t", "r"),
        )
        assertEquals(
            SyncResult.Failed,
            rig { throw IOException("offline") }.repo.syncRoute("t", "r"),
        )
    }
}
