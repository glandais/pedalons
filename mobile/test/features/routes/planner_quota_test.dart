import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/routes/domain/planner_quota.dart';

/// docs/LEDGER_*.md BILL-10, MOB-196: the client-side reading of the planner
/// quota — when a save is known to be refused, how a refusal's details are
/// read, and the month a counter starts again.
void main() {
  group('isPlannerQuotaSpent', () {
    test('a missing quota is never spent', () {
      expect(isPlannerQuotaSpent(null), isFalse);
    });

    test('an unlimited plan (limit null) is never spent', () {
      const PlannerQuotaDto quota = PlannerQuotaDto(
        used: 500,
        resetsOn: '2026-12-01',
      );
      expect(isPlannerQuotaSpent(quota), isFalse);
    });

    test('below the limit is not spent', () {
      const PlannerQuotaDto quota = PlannerQuotaDto(
        used: 19,
        limit: 20,
        resetsOn: '2026-12-01',
      );
      expect(isPlannerQuotaSpent(quota), isFalse);
    });

    test('at the limit is spent', () {
      const PlannerQuotaDto quota = PlannerQuotaDto(
        used: 20,
        limit: 20,
        resetsOn: '2026-12-01',
      );
      expect(isPlannerQuotaSpent(quota), isTrue);
    });

    test('above the limit (a save that slipped through) is spent', () {
      const PlannerQuotaDto quota = PlannerQuotaDto(
        used: 21,
        limit: 20,
        resetsOn: '2026-12-01',
      );
      expect(isPlannerQuotaSpent(quota), isTrue);
    });

    test('a platform admin is exempt even at the limit', () {
      const PlannerQuotaDto quota = PlannerQuotaDto(
        used: 20,
        limit: 20,
        resetsOn: '2026-12-01',
      );
      expect(isPlannerQuotaSpent(quota, platformAdmin: true), isFalse);
    });
  });

  group('PlannerQuotaRefusal.fromJson', () {
    test('reads a TEAM refusal with its team name', () {
      final PlannerQuotaRefusal? refusal = PlannerQuotaRefusal.fromJson(
        <String, Object?>{
          'scope': 'TEAM',
          'limit': 20,
          'resetsOn': '2026-12-01',
          'teamName': 'Les Rouleurs',
        },
      );
      expect(refusal, isNotNull);
      expect(refusal!.team, isTrue);
      expect(refusal.limit, 20);
      expect(refusal.resetsOn, '2026-12-01');
      expect(refusal.teamName, 'Les Rouleurs');
    });

    test('reads a PERSONAL refusal, without team name', () {
      final PlannerQuotaRefusal? refusal = PlannerQuotaRefusal.fromJson(
        <String, Object?>{
          'scope': 'PERSONAL',
          'limit': 10,
          'resetsOn': '2027-01-01',
        },
      );
      expect(refusal, isNotNull);
      expect(refusal!.team, isFalse);
      expect(refusal.limit, 10);
      expect(refusal.resetsOn, '2027-01-01');
      expect(refusal.teamName, isNull);
    });

    test('accepts a limit sent as a double (JSON number from the WebView)', () {
      final PlannerQuotaRefusal? refusal = PlannerQuotaRefusal.fromJson(
        <String, Object?>{
          'scope': 'PERSONAL',
          'limit': 10.0,
          'resetsOn': '2027-01-01',
        },
      );
      expect(refusal?.limit, 10);
    });

    test('an unknown scope is read as a team refusal', () {
      // Only PERSONAL means the GPX tools' personal quota.
      final PlannerQuotaRefusal? refusal = PlannerQuotaRefusal.fromJson(
        <String, Object?>{
          'scope': 'SOMETHING_NEW',
          'limit': 5,
          'resetsOn': '2026-12-01',
        },
      );
      expect(refusal?.team, isTrue);
    });

    test('returns null when the details are not a map', () {
      expect(PlannerQuotaRefusal.fromJson(null), isNull);
      expect(PlannerQuotaRefusal.fromJson('PERSONAL'), isNull);
      expect(PlannerQuotaRefusal.fromJson(<Object?>[]), isNull);
    });

    test('returns null when a field needed for the message is missing', () {
      expect(
        PlannerQuotaRefusal.fromJson(<String, Object?>{
          'limit': 10,
          'resetsOn': '2026-12-01',
        }),
        isNull,
      );
      expect(
        PlannerQuotaRefusal.fromJson(<String, Object?>{
          'scope': 'TEAM',
          'resetsOn': '2026-12-01',
        }),
        isNull,
      );
      expect(
        PlannerQuotaRefusal.fromJson(<String, Object?>{
          'scope': 'TEAM',
          'limit': 10,
        }),
        isNull,
      );
    });

    test('returns null when a field has the wrong type', () {
      expect(
        PlannerQuotaRefusal.fromJson(<String, Object?>{
          'scope': 'TEAM',
          'limit': '10',
          'resetsOn': '2026-12-01',
        }),
        isNull,
      );
      expect(
        PlannerQuotaRefusal.fromJson(<String, Object?>{
          'scope': 1,
          'limit': 10,
          'resetsOn': '2026-12-01',
        }),
        isNull,
      );
    });
  });

  group('plannerQuotaRefusalOf', () {
    DioException refusalOf(Object? data) {
      final RequestOptions options = RequestOptions(path: '/x');
      return DioException(
        requestOptions: options,
        response: Response<Object?>(
          requestOptions: options,
          statusCode: 403,
          data: data,
        ),
      );
    }

    test('reads a PLANNER_QUOTA_REACHED response', () {
      final PlannerQuotaRefusal? refusal = plannerQuotaRefusalOf(
        refusalOf(<String, Object?>{
          'code': 'PLANNER_QUOTA_REACHED',
          'errorDetails': <String, Object?>{
            'scope': 'PERSONAL',
            'limit': 10,
            'resetsOn': '2026-12-01',
          },
        }),
      );
      expect(refusal?.team, isFalse);
      expect(refusal?.limit, 10);
    });

    test('ignores another 403 and non-Dio errors', () {
      expect(
        plannerQuotaRefusalOf(
          refusalOf(<String, Object?>{'code': 'FORBIDDEN'}),
        ),
        isNull,
      );
      expect(plannerQuotaRefusalOf(StateError('boom')), isNull);
    });
  });

  group('monthOfLocalDate', () {
    test('reads the month of a local date', () {
      expect(monthOfLocalDate('2026-12-01'), 12);
      expect(monthOfLocalDate('2027-01-01'), 1);
      expect(monthOfLocalDate('2026-07-15'), 7);
    });

    test('returns null for a malformed date', () {
      expect(monthOfLocalDate(''), isNull);
      expect(monthOfLocalDate('2026'), isNull);
      expect(monthOfLocalDate('2026-xx-01'), isNull);
    });

    test('returns null for a month out of range', () {
      expect(monthOfLocalDate('2026-00-01'), isNull);
      expect(monthOfLocalDate('2026-13-01'), isNull);
    });
  });
}
