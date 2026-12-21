import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:easy_localization/easy_localization.dart';
// easy_localization does not export its loader from the barrel; the test needs
// it to install the real translation maps without booting the whole app.
// ignore: implementation_imports
import 'package:easy_localization/src/localization.dart';
// ignore: implementation_imports
import 'package:easy_localization/src/translations.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/utils/api_error_handler.dart';

/// Loads the real translation file so the test asserts the shipped copy,
/// not a stub.
void _loadLocale(String languageCode) {
  final raw = File('assets/l10n/$languageCode.json').readAsStringSync();
  final map = json.decode(raw) as Map<String, dynamic>;
  Localization.load(
    Locale(languageCode),
    translations: Translations(map),
    fallbackTranslations: Translations(map),
  );
}

DioException _dio(DioExceptionType type, {Response<dynamic>? response}) =>
    DioException(
      requestOptions: RequestOptions(path: '/api/test'),
      type: type,
      response: response,
    );

Response<dynamic> _errorResponse(Object? data) => Response<dynamic>(
  requestOptions: RequestOptions(path: '/api/test'),
  statusCode: 400,
  data: data,
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('resolveApiError', () {
    const offlineTypes = [
      DioExceptionType.connectionError,
      DioExceptionType.connectionTimeout,
      DioExceptionType.sendTimeout,
      DioExceptionType.receiveTimeout,
    ];

    test('the four connection/timeout types yield the offline kind (fr)', () {
      _loadLocale('fr');
      for (final type in offlineTypes) {
        final resolved = resolveApiError(_dio(type));
        expect(resolved.kind, ApiErrorKind.offline, reason: '$type');
        expect(resolved.isOffline, isTrue, reason: '$type');
        expect(resolved.title, 'Pas de connexion', reason: '$type');
        expect(
          resolved.message,
          'Vérifiez votre connexion internet, puis réessayez.',
          reason: '$type',
        );
        expect(resolved.message, isNot('common.error'.tr()), reason: '$type');
      }
    });

    test('the offline copy is localized in english too', () {
      _loadLocale('en');
      final resolved = resolveApiError(_dio(DioExceptionType.connectionError));
      expect(resolved.title, 'No connection');
      expect(
        resolved.message,
        'Check your internet connection, then try again.',
      );
    });

    test('a business code maps to its translation', () {
      _loadLocale('fr');
      final resolved = resolveApiError(
        _dio(
          DioExceptionType.badResponse,
          response: _errorResponse(<String, dynamic>{'code': 'GROUP_FULL'}),
        ),
      );
      expect(resolved.kind, ApiErrorKind.api);
      expect(resolved.code, 'GROUP_FULL');
      expect(resolved.message, 'Ce groupe est complet');
    });

    test('a code interpolates the scalar fields of its errorDetails', () {
      // BILL-10 : la limite de membres vient du serveur, pas de l'app.
      final Map<String, dynamic> payload = <String, dynamic>{
        'code': 'TEAM_MEMBER_LIMIT_REACHED',
        'errorDetails': <String, dynamic>{
          'type': 'TEAM_MEMBER_LIMIT_REACHED',
          'limit': 25,
          'current': 25,
        },
      };
      _loadLocale('fr');
      final fr = resolveApiError(
        _dio(DioExceptionType.badResponse, response: _errorResponse(payload)),
      );
      expect(fr.kind, ApiErrorKind.api);
      expect(fr.code, 'TEAM_MEMBER_LIMIT_REACHED');
      expect(
        fr.message,
        "Équipe complète : 25 membres, la limite de l'offre Essentielle. "
        "Pour aller au-delà, une personne qui administre l'équipe peut nous "
        'contacter.',
      );

      _loadLocale('en');
      final en = resolveApiError(
        _dio(DioExceptionType.badResponse, response: _errorResponse(payload)),
      );
      expect(
        en.message,
        startsWith('Team full: 25 members, the limit of the Essential plan'),
      );
    });

    test('the planner quota and routing limit codes have a text (MOB-194)', () {
      for (final String locale in <String>['fr', 'en']) {
        _loadLocale(locale);
        final quota = resolveApiError(
          _dio(
            DioExceptionType.badResponse,
            response: _errorResponse(<String, dynamic>{
              'code': 'PLANNER_QUOTA_REACHED',
              'errorDetails': <String, dynamic>{
                'type': 'PLANNER_QUOTA_REACHED',
                'limit': 20,
              },
            }),
          ),
        );
        expect(quota.kind, ApiErrorKind.api);
        expect(quota.message, contains('20'));
        expect(quota.message, isNot(contains('{')));

        final routing = resolveApiError(
          _dio(
            DioExceptionType.badResponse,
            response: _errorResponse(<String, dynamic>{
              'code': 'ROUTING_DAILY_LIMIT_REACHED',
            }),
          ),
        );
        expect(routing.kind, ApiErrorKind.api);
      }
    });

    test('the upcoming dated GPX files limit has its own text (WEB-133)', () {
      const Map<String, String> expected = <String, String>{
        'fr':
            'Vous avez déjà 20 fichiers GPX avec un départ à venir, le '
            "maximum. Retirez cette date de départ, ou celle d'un autre "
            'fichier, puis réessayez.',
        'en':
            'You already have 20 GPX files with an upcoming departure, which '
            'is the maximum. Remove this departure date, or the one on '
            'another file, then try again.',
      };
      for (final MapEntry<String, String> e in expected.entries) {
        _loadLocale(e.key);
        final resolved = resolveApiError(
          _dio(
            DioExceptionType.badResponse,
            response: _errorResponse(<String, dynamic>{
              'code': 'PREVIEW_UPCOMING_DATED_LIMIT_REACHED',
            }),
          ),
        );
        expect(resolved.kind, ApiErrorKind.api, reason: e.key);
        expect(resolved.message, e.value);
      }
    });

    test('a finished trip has the text of the site (WEB-349)', () {
      const Map<String, String> expected = <String, String>{
        'fr': "Ce voyage est terminé : on ne peut plus s'y inscrire",
        'en': 'This trip is over: registration is closed',
      };
      for (final MapEntry<String, String> e in expected.entries) {
        _loadLocale(e.key);
        final resolved = resolveApiError(
          _dio(
            DioExceptionType.badResponse,
            response: _errorResponse(<String, dynamic>{
              'code': 'TRIP_FINISHED',
            }),
          ),
        );
        expect(resolved.kind, ApiErrorKind.api, reason: e.key);
        expect(resolved.message, e.value);
      }
    });

    test(
      'a past publication date is refused with the text of the site (WEB-349)',
      () {
        const Map<String, String> expected = <String, String>{
          'fr': 'La date de publication programmée est déjà passée : choisissez une date à venir.',
          'en': 'The scheduled publication date has already passed: choose a later one.',
        };
        for (final MapEntry<String, String> e in expected.entries) {
          _loadLocale(e.key);
          final resolved = resolveApiError(
            _dio(
              DioExceptionType.badResponse,
              response: _errorResponse(<String, dynamic>{
                'code': 'PUBLISH_AT_IN_PAST',
              }),
            ),
          );
          expect(resolved.kind, ApiErrorKind.api, reason: e.key);
          expect(resolved.message, e.value);
        }
      },
    );

    test('an unknown business code falls back but keeps the code', () {
      _loadLocale('fr');
      final resolved = resolveApiError(
        _dio(
          DioExceptionType.badResponse,
          response: _errorResponse(<String, dynamic>{'code': 'NOPE_UNKNOWN'}),
        ),
      );
      expect(resolved.kind, ApiErrorKind.unknown);
      expect(resolved.code, 'NOPE_UNKNOWN');
      expect(resolved.message, 'Erreur');
    });

    test('a response without a code is unknown, not offline', () {
      _loadLocale('fr');
      final resolved = resolveApiError(
        _dio(DioExceptionType.badResponse, response: _errorResponse('boom')),
      );
      expect(resolved.kind, ApiErrorKind.unknown);
      expect(resolved.code, isNull);
      expect(resolved.message, 'Erreur');
    });

    test('a non-DioException is surfaced as unknown, not as offline', () {
      _loadLocale('fr');
      // Mimics a Freezed deserialization failure (the residual suspect behind
      // the bare "Erreur" on ride registration).
      final resolved = resolveApiError(
        TypeError(),
        StackTrace.fromString('fake stack'),
      );
      expect(resolved.kind, ApiErrorKind.unknown);
      expect(resolved.isOffline, isFalse);
      expect(resolved.code, isNull);
      expect(resolved.message, 'Erreur');
    });

    test('getErrorMessage stays a plain string for existing callers', () {
      _loadLocale('fr');
      expect(
        getErrorMessage(_dio(DioExceptionType.receiveTimeout)),
        'Vérifiez votre connexion internet, puis réessayez.',
      );
      expect(getErrorMessage(Exception('nope')), 'Erreur');
    });
  });
}
