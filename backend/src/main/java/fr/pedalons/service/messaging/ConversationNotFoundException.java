package fr.pedalons.service.messaging;

import fr.pedalons.dto.error.ErrorDetails;
import fr.pedalons.infrastructure.exception.NotFoundException;
import org.jspecify.annotations.Nullable;

/**
 * No such conversation, or none the caller may know of: the two answers are the same to the byte
 * (docs/LEDGER_*.md MSG-1), hence no details.
 */
public class ConversationNotFoundException extends NotFoundException {

  public ConversationNotFoundException() {
    super((@Nullable ErrorDetails) null);
  }
}
