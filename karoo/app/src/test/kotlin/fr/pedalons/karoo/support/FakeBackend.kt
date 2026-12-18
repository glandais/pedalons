package fr.pedalons.karoo.support

import io.hammerhead.karooext.models.OnHttpResponse
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.client.request.HttpRequestData
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.Url
import io.ktor.http.content.OutgoingContent
import io.ktor.http.content.TextContent
import io.ktor.http.headersOf
import java.util.concurrent.CopyOnWriteArrayList
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.withTimeout

/** One request as the app sent it. */
data class RecordedRequest(
    val method: String,
    val path: String,
    val query: Map<String, String>,
    val bearer: String?,
    val body: String,
) {
    val isRefresh: Boolean
        get() = path == "/api/device/oauth/token" && body.contains("\"refresh_token\"")

    val isDevicePoll: Boolean
        get() = path == "/api/device/oauth/token" && body.contains("device_code")

    override fun toString(): String = "$method $path${if (query.isEmpty()) "" else query}"
}

data class Reply(val status: Int = 200, val body: String = "{}")

fun ok(body: String) = Reply(200, body)

/**
 * No answer, in any endpoint lever: throws at once the `TimeoutCancellationException` the real
 * `ktor-client-karoo` engine throws once its 10 s are over (docs/LEDGER_*.md API-283) — a timeout
 * of its own, not a cancellation of the caller, which stays active.
 */
suspend fun noAnswer(): Nothing = withTimeout(1) { awaitCancellation() }

/**
 * The Pédalons API as the Karoo sees it: every endpoint is a replaceable (suspending, so a test can
 * hold an answer back) lambda, every request is recorded. An endpoint not scripted answers with a
 * sensible success; a request to an unknown URL answers 404 and is recorded in [unexpected].
 */
class FakeBackend {
    val requests = CopyOnWriteArrayList<RecordedRequest>()
    val unexpected = CopyOnWriteArrayList<RecordedRequest>()

    var deviceCode: suspend (RecordedRequest) -> Reply = { ok(Fixtures.deviceCodeJson()) }
    var devicePoll: suspend (RecordedRequest) -> Reply = { ok(Fixtures.tokenJson()) }
    var refresh: suspend (RecordedRequest) -> Reply = {
        ok(Fixtures.tokenJson("refreshed", "rotated"))
    }
    var me: suspend (RecordedRequest) -> Reply = {
        ok("""{"connectedGpsServices":["HAMMERHEAD"]}""")
    }
    var routes: suspend (RecordedRequest) -> Reply = { ok(Fixtures.routesJson()) }
    var sync: suspend (RecordedRequest) -> Reply = { ok("""{"success":true}""") }

    /** Requests of the given kind, in order. */
    fun paths(): List<String> = requests.map { it.toString() }

    fun count(method: String, path: String) = requests.count {
        it.method == method && it.path == path
    }

    fun syncRequests() = requests.filter { it.method == "POST" && it.path.endsWith("/sync") }

    fun engine(): MockEngine = MockEngine { request ->
        val reply = handle(request.record())
        respond(
            reply.body,
            HttpStatusCode.fromValue(reply.status),
            headersOf(HttpHeaders.ContentType, "application/json"),
        )
    }

    /**
     * The same endpoints answering the real `ktor-client-karoo` engine, through
     * [ShadowKarooSystemService.http]: the request as the Karoo service receives it is recorded in
     * [requests] like one of the [engine], so a test asserts the same way on both engines.
     */
    suspend fun karooAnswer(request: OnHttpResponse.MakeHttpRequest): KarooHttpAnswer {
        val url = Url(request.url)
        val reply =
            handle(
                RecordedRequest(
                    method = request.method,
                    path = url.encodedPath,
                    query = url.parameters.entries().associate { it.key to it.value.first() },
                    bearer = request.header(HttpHeaders.Authorization)?.removePrefix("Bearer "),
                    body = request.body?.decodeToString() ?: "",
                ),
            )
        return KarooHttpAnswer.Complete(reply.status, body = reply.body)
    }

    /** Records [recorded], then answers it as the endpoint it targets. */
    suspend fun handle(recorded: RecordedRequest): Reply {
        requests += recorded
        return when {
            recorded.method == "POST" && recorded.path == "/api/device/oauth/device" ->
                deviceCode(recorded)
            recorded.method == "POST" && recorded.path == "/api/device/oauth/token" ->
                if (recorded.isRefresh) refresh(recorded) else devicePoll(recorded)
            recorded.method == "GET" && recorded.path == "/api/device/me" -> me(recorded)
            recorded.method == "GET" && recorded.path == "/api/device/routes" -> routes(recorded)
            recorded.method == "POST" &&
                recorded.path.startsWith("/api/device/routes/") &&
                recorded.path.endsWith("/sync") -> sync(recorded)
            else -> {
                unexpected += recorded
                Reply(404, "unexpected request")
            }
        }
    }

    private fun HttpRequestData.record(): RecordedRequest {
        val text =
            when (val b = body) {
                is TextContent -> b.text
                is OutgoingContent.ByteArrayContent -> b.bytes().decodeToString()
                else -> ""
            }
        return RecordedRequest(
            method = method.value,
            path = url.encodedPath,
            query = url.parameters.entries().associate { it.key to it.value.first() },
            bearer = headers[HttpHeaders.Authorization]?.removePrefix("Bearer "),
            body = text,
        )
    }
}

/** A header of [this] request, its name read without case as HTTP does. */
fun OnHttpResponse.MakeHttpRequest.header(name: String): String? =
    headers.entries.firstOrNull { it.key.equals(name, ignoreCase = true) }?.value
