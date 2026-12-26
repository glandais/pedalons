package fr.pedalons.service.change;

import org.jspecify.annotations.Nullable;

/**
 * The payload of the {@code pedalons_messages} Postgres channel (docs/LEDGER_*.md MSG-2): a
 * conversation changed, or someone read it. Never a text, a title or a name. A channel of its own:
 * the previous release listens to the other one and would log what it cannot read.
 *
 * <p>Unknown properties are ignored when read, as in {@link ChangeNotification}.
 *
 * @param rev the number of the change, null when this is about a reading mark
 * @param userId whose reading mark moved, told to that person's other devices alone; null for a
 *     change, told to every reader
 */
public record MessageSignal(
    long domainId, long conversationId, @Nullable Long rev, @Nullable Long userId) {}
