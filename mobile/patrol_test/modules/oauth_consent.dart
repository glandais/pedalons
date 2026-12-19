import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart' show OAuthScope;

import 'module.dart';

/// The screen an external application's `/oauth/authorize?…` link opens in the app
/// (docs/LEDGER_*.md API-200, API-201).
final class OAuthConsent extends Module {
  OAuthConsent(super.$);

  /// Existence, not hit-testing: the form is a column of spaced blocks.
  Future<void> waitUntilAsked() async {
    await $(keys.oauth.consent)
        .waitUntilExists(timeout: const Duration(seconds: 15));
  }

  /// The question names the application and the account.
  String get question => $(keys.oauth.question).text ?? '';

  /// Whether the consent screen lists [scope] among what the application asks for
  /// (docs/LEDGER_*.md API-270, MOB-248).
  bool listsScope(OAuthScope scope) => $(keys.oauth.scope(scope)).exists;

  /// How many scope rows the screen lists.
  int get scopeRows => OAuthScope.$valuesDefined.where(listsScope).length;

  /// The return address, whole. The form is a lazy list: on a short screen the address is not built
  /// until it is scrolled to.
  Future<String> readRedirectUri() async {
    await $(keys.oauth.redirectUri).scrollTo();
    return $.tester
            .widget<SelectableText>(find.byKey(keys.oauth.redirectUri))
            .data ??
        '';
  }

  Future<void> authorize() async {
    await $(keys.oauth.authorizeButton).scrollTo();
    await $(keys.oauth.authorizeButton).tap();
  }

  Future<void> deny() async {
    await $(keys.oauth.denyButton).scrollTo();
    await $(keys.oauth.denyButton).tap();
  }

  Future<void> waitUntilGranted() async {
    await $(keys.oauth.granted)
        .waitUntilExists(timeout: const Duration(seconds: 10));
  }

  Future<void> waitUntilDenied() async {
    await $(keys.oauth.denied)
        .waitUntilExists(timeout: const Duration(seconds: 10));
  }

  /// The system refused to open the return address: the banner, and « Réessayer ».
  Future<void> waitUntilCannotOpen() async {
    await $(keys.oauth.cannotOpen)
        .waitUntilExists(timeout: const Duration(seconds: 10));
    await $(keys.oauth.retryButton).waitUntilExists();
  }

  /// The server does not know the application: said in place, no button.
  Future<void> waitUntilUnknownClient() async {
    await $(keys.oauth.unknownClient)
        .waitUntilExists(timeout: const Duration(seconds: 15));
  }

  bool get showsUnknownClient => $(keys.oauth.unknownClient).exists;

  bool get showsForm => $(keys.oauth.consent).exists;

  bool get showsInvalid => $(keys.oauth.invalid).exists;

  Future<void> waitUntilInvalid() async {
    await $(keys.oauth.invalid)
        .waitUntilExists(timeout: const Duration(seconds: 15));
  }
}
