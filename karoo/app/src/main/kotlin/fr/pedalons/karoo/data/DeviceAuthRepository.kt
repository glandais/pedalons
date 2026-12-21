package fr.pedalons.karoo.data

import fr.pedalons.karoo.api.ApiException
import fr.pedalons.karoo.api.AuthorizationPendingException
import fr.pedalons.karoo.api.DeviceCodeResponse
import fr.pedalons.karoo.api.PedalonsApiClient
import fr.pedalons.karoo.api.SlowDownException
import fr.pedalons.karoo.api.TokenExpiredException
import fr.pedalons.karoo.api.TokenResponse
import kotlinx.coroutines.CancellationException

internal sealed interface DeviceCodeResult {
    data class Issued(val code: DeviceCodeResponse) : DeviceCodeResult

    data class Failed(val message: String?) : DeviceCodeResult
}

internal sealed interface DevicePoll {
    data class Authorized(val token: TokenResponse) : DevicePoll

    data object Pending : DevicePoll

    data object Expired : DevicePoll

    /** RFC 8628 §3.5: still pending, but the interval must grow by 5 s. */
    data object SlowDown : DevicePoll

    /**
     * No answer, or one that says « later » (a 5xx, 429, 408): the code may still be good, the loop
     * polls again (docs/LEDGER_*.md AUD-29).
     */
    data object Unavailable : DevicePoll

    /** The server refused the code: polling again cannot help. */
    data class Failed(val message: String?) : DevicePoll
}

/** The RFC 8628 calls of the sign-in, with their outcomes as values rather than exceptions. */
internal class DeviceAuthRepository(private val api: PedalonsApiClient) {

    suspend fun requestCode(): DeviceCodeResult =
        api.requestDeviceCode()
            .fold(
                onSuccess = { DeviceCodeResult.Issued(it) },
                onFailure = {
                    if (it is CancellationException) throw it
                    DeviceCodeResult.Failed(it.message)
                },
            )

    suspend fun poll(deviceCode: String): DevicePoll =
        api.pollForToken(deviceCode)
            .fold(
                onSuccess = { DevicePoll.Authorized(it) },
                onFailure = {
                    when (it) {
                        is CancellationException -> throw it
                        is AuthorizationPendingException -> DevicePoll.Pending
                        is SlowDownException -> DevicePoll.SlowDown
                        is TokenExpiredException -> DevicePoll.Expired
                        is ApiException ->
                            if (it.status >= 500 || it.status == 429 || it.status == 408) {
                                DevicePoll.Unavailable
                            } else {
                                DevicePoll.Failed(it.message)
                            }
                        // No answer at all (network, a body that does not read): try again.
                        else -> DevicePoll.Unavailable
                    }
                },
            )
}
