package fr.pedalons.karoo.api

import de.jonasfranz.ktor.client.karoo.Karoo
import io.hammerhead.karooext.KarooSystemService
import io.ktor.client.HttpClient
import io.ktor.client.HttpClientConfig
import io.ktor.client.call.body
import io.ktor.client.engine.HttpClientEngine
import io.ktor.client.engine.HttpClientEngineFactory
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.plugins.defaultRequest
import io.ktor.client.request.bearerAuth
import io.ktor.client.request.get
import io.ktor.client.request.parameter
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.contentType
import io.ktor.http.isSuccess
import io.ktor.serialization.kotlinx.json.json
import java.io.IOException
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json

/**
 * HTTP client for Pédalons API using Ktor with Karoo engine. The Karoo engine routes HTTP requests
 * through the Karoo System Service, which handles network connectivity on Karoo devices.
 */
class PedalonsApiClient
private constructor(
    private val baseUrl: String,
    private val client: HttpClient,
) {
    constructor(
        baseUrl: String,
        karooSystemService: KarooSystemService,
    ) : this(
        baseUrl,
        // Test seam: lets the JVM tests answer every request of every client the app builds.
        // Null in production, which keeps the Karoo engine.
        engineFactoryForTests?.invoke(karooSystemService)?.let { buildClient(it) }
            ?: buildClient(Karoo(karooSystemService)),
    )

    /** Test seam: a client on any Ktor engine (e.g. ktor-client-mock). */
    internal constructor(
        baseUrl: String,
        engine: HttpClientEngine,
    ) : this(baseUrl, buildClient(engine))

    companion object {
        /** The failure of a request left without an answer (docs/LEDGER_*.md API-283). */
        internal const val NO_ANSWER = "No answer from the Karoo system service"

        private val json = Json {
            ignoreUnknownKeys = true
            isLenient = true
        }

        /**
         * Test seam, null in production: when set, the public constructor builds its client on the
         * engine this returns instead of the Karoo one.
         */
        @Volatile
        internal var engineFactoryForTests: ((KarooSystemService) -> HttpClientEngine)? = null

        private fun buildClient(engine: HttpClientEngine): HttpClient =
            HttpClient(engine) { configure() }

        private fun buildClient(factory: HttpClientEngineFactory<*>): HttpClient =
            HttpClient(factory) { configure() }

        private fun HttpClientConfig<*>.configure() {
            install(ContentNegotiation) {
                json(json)
            }
            defaultRequest {
                contentType(ContentType.Application.Json)
            }
        }
    }

    // === Device Code Flow ===

    suspend fun requestDeviceCode(): Result<DeviceCodeResponse> = request {
        val response =
            client.post("$baseUrl/api/device/oauth/device") {
                setBody(DeviceCodeRequest(clientId = "karoo"))
            }
        if (response.status.isSuccess()) {
            response.body<DeviceCodeResponse>()
        } else {
            throw ApiException(response.bodyAsText(), response.status.value)
        }
    }

    suspend fun pollForToken(deviceCode: String): Result<TokenResponse> = request {
        val response =
            client.post("$baseUrl/api/device/oauth/token") {
                setBody(
                    TokenRequest(
                        grantType = TokenRequest.GRANT_TYPE_DEVICE_CODE,
                        deviceCode = deviceCode,
                    ),
                )
            }
        when (response.status.value) {
            200 -> response.body<TokenResponse>()
            400 -> {
                val error = response.body<ErrorResponse>()
                when (error.code) {
                    "AUTHORIZATION_PENDING" -> throw AuthorizationPendingException()
                    "SLOW_DOWN" -> throw SlowDownException()
                    // The code is gone: expired, or already exchanged for tokens whose answer
                    // was lost. Either way only a new code helps (docs/LEDGER_*.md AUD-29).
                    "TOKEN_EXPIRED",
                    "TOKEN_INVALID" -> throw TokenExpiredException()
                    else -> throw ApiException(error.message ?: "Bad request", 400)
                }
            }
            else -> throw ApiException(response.bodyAsText(), response.status.value)
        }
    }

    suspend fun refreshToken(refreshToken: String): Result<TokenResponse> = request {
        val response =
            client.post("$baseUrl/api/device/oauth/token") {
                setBody(
                    TokenRequest(
                        grantType = TokenRequest.GRANT_TYPE_REFRESH,
                        refreshToken = refreshToken,
                    ),
                )
            }
        if (response.status.isSuccess()) {
            response.body<TokenResponse>()
        } else {
            val body = response.bodyAsText()
            throw ApiException(body, response.status.value, errorCode(body))
        }
    }

    // === User Status ===

    suspend fun getUserStatus(accessToken: String): Result<UserStatusResponse> = request {
        val response =
            client.get("$baseUrl/api/device/me") {
                bearerAuth(accessToken)
            }
        if (response.status.isSuccess()) {
            response.readBody<UserStatusResponse>()
        } else if (response.status.value == 401) {
            throw UnauthorizedException()
        } else {
            throw ApiException(response.bodyAsText(), response.status.value)
        }
    }

    // === Routes ===

    suspend fun getRoutes(
        accessToken: String,
        lat: Double? = null,
        lon: Double? = null,
    ): Result<RoutesResponse> = request {
        val response =
            client.get("$baseUrl/api/device/routes") {
                bearerAuth(accessToken)
                // Asks for `registeredStages`: a device that does not send it gets the response
                // without them (docs/LEDGER_*.md API-168).
                parameter("stages", true)
                // And for what a registered row says beside its route — team, start place, status,
                // estimated arrival — and the groups of a cancelled ride (API-194).
                parameter("details", true)
                if (lat != null && lon != null) {
                    parameter("lat", lat)
                    parameter("lon", lon)
                }
            }
        if (response.status.isSuccess()) {
            response.readBody<RoutesResponse>()
        } else if (response.status.value == 401) {
            throw UnauthorizedException()
        } else {
            throw ApiException(response.bodyAsText(), response.status.value)
        }
    }

    suspend fun syncRoute(
        accessToken: String,
        teamSlug: String,
        routeSlug: String,
    ): Result<SyncResponse> = request {
        val response =
            client.post("$baseUrl/api/device/routes/$teamSlug/$routeSlug/sync?type=hammerhead") {
                bearerAuth(accessToken)
            }
        if (response.status.isSuccess()) {
            response.readBody<SyncResponse>()
        } else if (response.status.value == 401) {
            throw UnauthorizedException()
        } else {
            val body = response.bodyAsText()
            throw ApiException(body, response.status.value, errorCode(body))
        }
    }

    /**
     * Runs one call as a [Result]. A request the Karoo system service never answers ends in the
     * engine's own timeout (10 s, a `TimeoutCancellationException`): while the caller is still
     * active that is no answer, a network failure like any other, never a cancellation — the
     * callers rethrow those, which left a sync « sending » and a load on its skeleton for good
     * (docs/LEDGER_*.md API-283). A real cancellation of the caller is rethrown as is.
     */
    private suspend fun <T> request(block: suspend () -> T): Result<T> =
        try {
            Result.success(block())
        } catch (e: TimeoutCancellationException) {
            // The caller cancelled meanwhile: that cancellation wins.
            currentCoroutineContext().ensureActive()
            Result.failure(IOException(NO_ANSWER, e))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Throwable) {
            Result.failure(e)
        }

    /** The `code` of an [ErrorResponse] body; null when the body is not one. */
    private fun errorCode(body: String): String? =
        try {
            json.decodeFromString<ErrorResponse>(body).code
        } catch (e: Exception) {
            null
        }

    /**
     * The body of a 2xx answer; one that does not parse is the server's fault, so it is an
     * [ApiException] like a 5xx, never mistaken for a network failure (docs/LEDGER_*.md API-188).
     */
    private suspend inline fun <reified T> HttpResponse.readBody(): T =
        try {
            body<T>()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            throw ApiException(e.message ?: "Unreadable answer", status.value)
        }

    fun close() {
        client.close()
    }
}

// Exceptions

/**
 * The server answered, with [status], but not with what was asked: never a network failure. [code]
 * is the business code of its [ErrorResponse], when the caller read one.
 */
class ApiException(message: String, val status: Int, val code: String? = null) : Exception(message)

class AuthorizationPendingException : Exception("Authorization pending")

/** RFC 8628 §3.5: the server wants a longer polling interval. */
class SlowDownException : Exception("Slow down")

class TokenExpiredException : Exception("Token expired")

class UnauthorizedException : Exception("Unauthorized")
