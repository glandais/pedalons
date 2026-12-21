import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/utils/retry_delay.dart';

void main() {
  void expectParts(Duration wait, RetryDelayUnit unit, int count) {
    final parts = retryDelayParts(wait);
    expect(parts.unit, unit, reason: '$wait');
    expect(parts.count, count, reason: '$wait');
  }

  test('under a minute', () {
    expectParts(const Duration(seconds: 59), RetryDelayUnit.underMinute, 0);
  });

  test('minutes are rounded up, 60 included', () {
    expectParts(const Duration(seconds: 60), RetryDelayUnit.minutes, 1);
    expectParts(const Duration(seconds: 61), RetryDelayUnit.minutes, 2);
    expectParts(
      const Duration(minutes: 59, seconds: 57),
      RetryDelayUnit.minutes,
      60,
    );
    expectParts(const Duration(minutes: 60), RetryDelayUnit.minutes, 60);
  });

  test('beyond 60 minutes, hours rounded up', () {
    expectParts(
      const Duration(minutes: 60, seconds: 1),
      RetryDelayUnit.hours,
      2,
    );
    expectParts(const Duration(hours: 2), RetryDelayUnit.hours, 2);
  });
}
