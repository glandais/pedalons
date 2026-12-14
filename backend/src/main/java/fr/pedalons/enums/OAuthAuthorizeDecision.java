package fr.pedalons.enums;

/**
 * What a client does with an authorization request once the server has read it (docs/LEDGER_*.md
 * API-270).
 */
public enum OAuthAuthorizeDecision {
  /** Show the consent screen and wait for the member. */
  ASK,
  /** The member already agreed to all of it: send the approval without a screen. */
  ISSUE,
  /** Send the browser to the error redirection, no click: the member approved this client before. */
  RETURN_ERROR,
  /** Offer a card and a click that lead to the error redirection: never an automatic redirect. */
  OFFER_RETURN
}
