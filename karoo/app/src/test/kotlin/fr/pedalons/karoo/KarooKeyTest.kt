package fr.pedalons.karoo

import android.view.KeyEvent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * The four Android key codes the app listens to. Which physical button sends which code is only
 * known on a real Karoo (docs/LEDGER_*.md API-190).
 */
class KarooKeyTest {

    @Test
    fun theFourKeys() {
        assertEquals(KarooKey.NEXT, KarooKey.fromKeyCode(KeyEvent.KEYCODE_NAVIGATE_NEXT))
        assertEquals(KarooKey.PREVIOUS, KarooKey.fromKeyCode(KeyEvent.KEYCODE_NAVIGATE_PREVIOUS))
        assertEquals(KarooKey.SELECT, KarooKey.fromKeyCode(KeyEvent.KEYCODE_NAVIGATE_IN))
        assertEquals(KarooKey.BACK, KarooKey.fromKeyCode(KeyEvent.KEYCODE_BACK))
    }

    @Test
    fun anyOtherKey_isIgnored() {
        // KEY_UP / KEY_DOWN / KEY_SELECT / KEY_CANCEL as getevent reads them, and the usual
        // suspects: none of them reaches the app's navigation.
        for (code in
            listOf(
                KeyEvent.KEYCODE_DPAD_UP,
                KeyEvent.KEYCODE_DPAD_DOWN,
                KeyEvent.KEYCODE_DPAD_CENTER,
                KeyEvent.KEYCODE_ENTER,
                KeyEvent.KEYCODE_ESCAPE,
                KeyEvent.KEYCODE_NAVIGATE_OUT,
                KeyEvent.KEYCODE_UNKNOWN,
            )) {
            assertNull("code $code", KarooKey.fromKeyCode(code))
        }
    }
}
