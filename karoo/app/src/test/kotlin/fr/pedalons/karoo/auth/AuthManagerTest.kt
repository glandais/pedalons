package fr.pedalons.karoo.auth

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import fr.pedalons.karoo.api.TokenResponse
import java.time.Clock
import java.time.Instant
import java.time.ZoneId
import java.time.ZoneOffset
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/**
 * The real [AuthManager] on its real DataStore (docs/LEDGER_*.md API-190): the plain JVM tests use
 * `FakeTokenStore`, the behaviour tests only read what a sign-in left. Here: the 5-minute margin
 * measured on its own clock, the rotation of the refresh token (SEC-11), what « signed in » needs.
 */
@RunWith(RobolectricTestRunner::class)
class AuthManagerTest {

    /** A clock the test moves by hand. */
    private class MovingClock(var now: Instant) : Clock() {
        override fun getZone(): ZoneId = ZoneOffset.UTC

        override fun withZone(zone: ZoneId): Clock = this

        override fun instant(): Instant = now
    }

    private val context: Context = ApplicationProvider.getApplicationContext()
    private val start = Instant.parse("2026-12-18T08:00:00Z")
    private val clock = MovingClock(start)
    private val auth = AuthManager(context, clock)

    @Before fun setUp() = runBlocking { auth.clearTokens() }

    @After fun tearDown() = runBlocking { auth.clearTokens() }

    private fun save(access: String, refresh: String?, expiresIn: Int = 3600) = runBlocking {
        auth.saveTokens(TokenResponse(access, "Bearer", expiresIn, refresh))
    }

    private fun at(secondsAfterSave: Long) {
        clock.now = start.plusSeconds(secondsAfterSave)
    }

    @Test
    fun save_thenTheAccessTokenIsUsable_untilFiveMinutesBeforeItsExpiry() = runBlocking {
        save("acc", "ref", expiresIn = 3600)

        assertEquals("acc", auth.getValidAccessToken())
        assertFalse(auth.needsRefresh())

        // One second before the margin: still usable.
        at(3600 - 300 - 1)
        assertEquals("acc", auth.getValidAccessToken())
        assertFalse(auth.needsRefresh())

        // Five minutes before its expiry: no longer handed out, a refresh is due.
        at(3600 - 300)
        assertNull(auth.getValidAccessToken())
        assertTrue(auth.needsRefresh())
        // The refresh token itself does not expire on the Karoo's side.
        assertEquals("ref", auth.getRefreshToken())
    }

    @Test
    fun anAnswerWithoutRefreshToken_keepsTheStoredOne() = runBlocking {
        save("acc-1", "ref-1")
        // A refresh that raced another: the server sends no new refresh token.
        save("acc-2", null)

        assertEquals("acc-2", auth.getValidAccessToken())
        assertEquals("ref-1", auth.getRefreshToken())
        assertTrue(auth.isAuthenticated.first())
    }

    @Test
    fun aNewRefreshToken_replacesTheStoredOne() = runBlocking {
        save("acc-1", "ref-1")
        // SEC-11: the refresh token rotates; keeping the old one would be taken for a replay.
        save("acc-2", "ref-2")

        assertEquals("acc-2", auth.getValidAccessToken())
        assertEquals("ref-2", auth.getRefreshToken())
    }

    @Test
    fun isAuthenticated_needsBothTokens() = runBlocking {
        assertFalse(auth.isAuthenticated.first())

        // An access token alone (no refresh token was ever stored) is not a session.
        save("acc", null)
        assertFalse(auth.isAuthenticated.first())

        save("acc", "ref")
        assertTrue(auth.isAuthenticated.first())

        // An expired access token still counts: Session refreshes it.
        at(7200)
        assertTrue(auth.isAuthenticated.first())
    }

    @Test
    fun needsRefresh_withoutAnExpiry_isTrue() = runBlocking {
        assertTrue(auth.needsRefresh())
        assertNull(auth.getValidAccessToken())
        assertNull(auth.getRefreshToken())
    }

    @Test
    fun clear_forgetsEverything() = runBlocking {
        save("acc", "ref")
        auth.clearTokens()

        assertNull(auth.getValidAccessToken())
        assertNull(auth.getRefreshToken())
        assertTrue(auth.needsRefresh())
        assertFalse(auth.isAuthenticated.first())
        // Through the TokenStore interface Session uses, too.
        assertNull(auth.validAccessToken())
        assertNull(auth.refreshToken())
    }
}
