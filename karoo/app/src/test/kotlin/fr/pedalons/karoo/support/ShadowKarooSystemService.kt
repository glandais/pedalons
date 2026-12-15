package fr.pedalons.karoo.support

import android.os.Bundle
import io.hammerhead.karooext.KarooSystemService
import io.hammerhead.karooext.aidl.IHandler
import io.hammerhead.karooext.aidl.IKarooSystem
import io.hammerhead.karooext.internal.DefaultJson
import io.hammerhead.karooext.internal.KarooSystemListener
import io.hammerhead.karooext.models.HttpResponseState
import io.hammerhead.karooext.models.KarooEventParams
import io.hammerhead.karooext.models.OnHttpResponse
import io.hammerhead.karooext.models.UserProfile
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.serialization.json.Json
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements

/**
 * Stands in for the Karoo System Service, which only exists on a Hammerhead device: connected at
 * once, and consumers registered through `addConsumer` can be fed from the test
 * ([emitUserProfile]). The real class still runs its constructor; only the service-bound methods
 * are replaced.
 *
 * It also answers the HTTP requests of the real `ktor-client-karoo` engine (docs/LEDGER_*.md
 * API-190): an `OnHttpResponse.MakeHttpRequest` is recorded in [httpRequests] and answered by
 * [http], encoded as the library decodes it. The tests that keep the `MockEngine` never reach it.
 */
@Implements(KarooSystemService::class)
class ShadowKarooSystemService {

    @Implementation
    fun connect(onConnection: ((Boolean) -> Unit)?) {
        onConnection?.invoke(true)
    }

    @Implementation fun getConnected(): Boolean = connected

    @Implementation
    fun disconnect() {
        calls += "disconnect"
    }

    @Implementation
    fun addConsumer(listener: KarooSystemListener): String {
        calls += "add:${listener.id}"
        listener.register(controller)
        return listener.id
    }

    @Implementation
    fun removeConsumer(id: String) {
        calls += "remove:$id"
        handlers.remove(id)
        httpHandlers.remove(id)
    }

    companion object {
        /** Consumers that are not HTTP requests (the user profile). */
        private val handlers = ConcurrentHashMap<String, IHandler>()

        /** Consumers of the HTTP engine still registered, by id. */
        private val httpHandlers = ConcurrentHashMap<String, IHandler>()

        /**
         * Every call the app made to the service since [reset], in order: `add:<id>`,
         * `remove:<id>`, `disconnect`. Shared by all the instances (one per activity).
         */
        val calls: MutableList<String> = CopyOnWriteArrayList()

        /** Every HTTP request the engine handed to the service since [reset], in order. */
        val httpRequests: MutableList<OnHttpResponse.MakeHttpRequest> = CopyOnWriteArrayList()

        /** The consumer id of each of [httpRequests], same order. */
        val httpConsumerIds: MutableList<String> = CopyOnWriteArrayList()

        /**
         * What the service answers to an HTTP request; suspending, so a test can hold an answer
         * back. Null (the default) answers 404, so a forgotten script fails fast.
         */
        @Volatile var http: (suspend (OnHttpResponse.MakeHttpRequest) -> KarooHttpAnswer)? = null

        /** What `connected` returns: the engine refuses to send anything while it is false. */
        @Volatile var connected: Boolean = true

        @Volatile private var scope = newScope()

        private fun newScope() = CoroutineScope(SupervisorJob() + Dispatchers.IO)

        private val controller =
            object : IKarooSystem.Stub() {
                override fun libVersion(): String = "test"

                override fun info(): Bundle = Bundle()

                override fun dispatchEffect(effect: Bundle?) {}

                override fun addEventConsumer(id: String, params: Bundle?, handler: IHandler) {
                    val request = params?.getString("value")?.let(::httpRequestOf)
                    if (request == null) {
                        handlers[id] = handler
                        return
                    }
                    httpHandlers[id] = handler
                    httpConsumerIds += id
                    httpRequests += request
                    val answerer = http
                    scope.launch {
                        val answer =
                            answerer?.invoke(request)
                                ?: KarooHttpAnswer.Complete(404, body = "no answer scripted")
                        answer(id, answer)
                    }
                }

                override fun removeEventConsumer(id: String) {
                    handlers.remove(id)
                    httpHandlers.remove(id)
                }
            }

        private fun httpRequestOf(value: String): OnHttpResponse.MakeHttpRequest? =
            runCatching {
                DefaultJson.decodeFromString(KarooEventParams.serializer(), value)
            }
                .getOrNull() as? OnHttpResponse.MakeHttpRequest

        private fun answer(id: String, answer: KarooHttpAnswer) {
            when (answer) {
                is KarooHttpAnswer.Complete -> send(id, answer.toState())
                is KarooHttpAnswer.Staged -> {
                    send(id, HttpResponseState.Queued)
                    send(id, HttpResponseState.InProgress)
                    send(id, answer.complete.toState())
                }
                is KarooHttpAnswer.Failed ->
                    send(id, HttpResponseState.Complete(0, emptyMap(), null, answer.error))
                KarooHttpAnswer.Silent -> {}
            }
        }

        private fun KarooHttpAnswer.Complete.toState() =
            HttpResponseState.Complete(status, headers, body?.encodeToByteArray(), null)

        /** Delivers [state] to the consumer [id], as long as it is still registered. */
        private fun send(id: String, state: HttpResponseState) {
            val handler = httpHandlers[id] ?: return
            val value =
                DefaultJson.encodeToString(OnHttpResponse.serializer(), OnHttpResponse(state))
            handler.onNext(Bundle().apply { putString("value", value) })
        }

        private val json = Json {
            encodeDefaults = true
            ignoreUnknownKeys = true
        }

        /** Delivers a user profile (preferred units) to whoever listens for it. */
        fun emitUserProfile(profile: UserProfile) {
            val bundle =
                Bundle().apply {
                    putString("value", json.encodeToString(UserProfile.serializer(), profile))
                }
            handlers.values.toList().forEach { it.onNext(bundle) }
        }

        /** The HTTP consumers still registered: none once every request has ended. */
        fun liveHttpConsumers(): Set<String> = httpHandlers.keys.toSet()

        fun reset() {
            scope.cancel()
            scope = newScope()
            handlers.clear()
            httpHandlers.clear()
            calls.clear()
            httpRequests.clear()
            httpConsumerIds.clear()
            http = null
            connected = true
        }
    }
}
