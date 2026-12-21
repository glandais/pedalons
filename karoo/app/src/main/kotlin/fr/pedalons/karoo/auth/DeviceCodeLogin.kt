package fr.pedalons.karoo.auth

import fr.pedalons.karoo.api.DeviceCodeResponse
import fr.pedalons.karoo.data.DeviceAuthRepository
import fr.pedalons.karoo.data.DeviceCodeResult
import fr.pedalons.karoo.data.DevicePoll
import java.time.Clock
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

internal sealed interface AuthState {
    data object Loading : AuthState

    data class ShowingCode(val deviceCodeResponse: DeviceCodeResponse) : AuthState

    data object Success : AuthState

    data class Error(val message: String) : AuthState

    data object Expired : AuthState
}

/**
 * The device code flow (RFC 8628): asks for a code, shows it through [state] and polls at the
 * server's interval until the rider authorizes it, the code expires or the server refuses it. A
 * poll that gets no answer, or a 5xx, is only retried at the next interval. [run] must run in the
 * composition's coroutine context (a `LaunchedEffect`), so that its delays follow the frame clock.
 */
internal class DeviceCodeLogin(
    private val repo: DeviceAuthRepository,
    private val tokens: TokenStore,
    private val clock: Clock,
) {
    private val _state = MutableStateFlow<AuthState>(AuthState.Loading)
    val state: StateFlow<AuthState> = _state.asStateFlow()

    /** True once signed in (tokens saved, success shown for a second); false when it ended. */
    suspend fun run(): Boolean {
        val code =
            when (val result = repo.requestCode()) {
                is DeviceCodeResult.Failed -> {
                    _state.value =
                        AuthState.Error(result.message ?: "Failed to start authentication")
                    return false
                }
                is DeviceCodeResult.Issued -> result.code
            }
        _state.value = AuthState.ShowingCode(code)

        // An interval of 0 or less would poll in a tight loop: 5 s by default (RFC 8628 §3.2).
        var intervalMs = (if (code.interval > 0) code.interval else DEFAULT_INTERVAL_S) * 1000L
        val expiresAt = clock.millis() + (code.expiresIn * 1000)

        while (clock.millis() < expiresAt) {
            delay(intervalMs)

            when (val poll = repo.poll(code.deviceCode)) {
                is DevicePoll.Authorized -> {
                    tokens.save(poll.token)
                    _state.value = AuthState.Success
                    delay(1000) // Show success briefly
                    return true
                }
                // Not yet; or the network or the server failed this once: the code is still
                // shown and still good until it expires, so the loop goes on (docs/LEDGER_*.md
                // AUD-29).
                DevicePoll.Pending,
                DevicePoll.Unavailable -> Unit
                // RFC 8628 §3.5: 5 s more from now on, and the loop goes on.
                DevicePoll.SlowDown -> intervalMs += SLOW_DOWN_STEP_S * 1000L
                DevicePoll.Expired -> {
                    _state.value = AuthState.Expired
                    return false
                }
                is DevicePoll.Failed -> {
                    _state.value = AuthState.Error(poll.message ?: "Unknown error")
                    return false
                }
            }
        }

        // Timeout
        _state.value = AuthState.Expired
        return false
    }

    private companion object {
        const val DEFAULT_INTERVAL_S = 5
        const val SLOW_DOWN_STEP_S = 5
    }
}
