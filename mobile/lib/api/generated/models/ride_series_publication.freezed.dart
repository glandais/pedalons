// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_series_publication.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideSeriesPublication {

/// Days before the ride's date, 0 to 30
 int get daysBefore;/// Wall time of the publication, in the ride's zone
 String get time;
/// Create a copy of RideSeriesPublication
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideSeriesPublicationCopyWith<RideSeriesPublication> get copyWith => _$RideSeriesPublicationCopyWithImpl<RideSeriesPublication>(this as RideSeriesPublication, _$identity);

  /// Serializes this RideSeriesPublication to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideSeriesPublication;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideSeriesPublication&&(identical(other.daysBefore, _this.daysBefore) || other.daysBefore == _this.daysBefore)&&(identical(other.time, _this.time) || other.time == _this.time));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideSeriesPublication;
  return Object.hash(runtimeType,_this.daysBefore,_this.time);
}

@override
String toString() {
  final _this = this as RideSeriesPublication;
  return 'RideSeriesPublication(daysBefore: ${_this.daysBefore}, time: ${_this.time})';
}


}

/// @nodoc
abstract mixin class $RideSeriesPublicationCopyWith<$Res>  {
  factory $RideSeriesPublicationCopyWith(RideSeriesPublication value, $Res Function(RideSeriesPublication) _then) = _$RideSeriesPublicationCopyWithImpl;
@useResult
$Res call({
 int daysBefore, String time
});




}
/// @nodoc
class _$RideSeriesPublicationCopyWithImpl<$Res>
    implements $RideSeriesPublicationCopyWith<$Res> {
  _$RideSeriesPublicationCopyWithImpl(this._self, this._then);

  final RideSeriesPublication _self;
  final $Res Function(RideSeriesPublication) _then;

/// Create a copy of RideSeriesPublication
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? daysBefore = null,Object? time = null,}) {
  return _then(RideSeriesPublication(
daysBefore: null == daysBefore ? _self.daysBefore : daysBefore // ignore: cast_nullable_to_non_nullable
as int,time: null == time ? _self.time : time // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [RideSeriesPublication].
extension RideSeriesPublicationPatterns on RideSeriesPublication {
/// A variant of `map` that fallback to returning `orElse`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideSeriesPublication value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideSeriesPublication() when $default != null:
return $default(_that);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// Callbacks receives the raw object, upcasted.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case final Subclass2 value:
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideSeriesPublication value)  $default,){
final _that = this;
switch (_that) {
case _RideSeriesPublication():
return $default(_that);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `map` that fallback to returning `null`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideSeriesPublication value)?  $default,){
final _that = this;
switch (_that) {
case _RideSeriesPublication() when $default != null:
return $default(_that);case _:
  return null;

}
}
/// A variant of `when` that fallback to an `orElse` callback.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( int daysBefore,  String time)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideSeriesPublication() when $default != null:
return $default(_that.daysBefore,_that.time);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// As opposed to `map`, this offers destructuring.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case Subclass2(:final field2):
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( int daysBefore,  String time)  $default,) {final _that = this;
switch (_that) {
case _RideSeriesPublication():
return $default(_that.daysBefore,_that.time);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `when` that fallback to returning `null`
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( int daysBefore,  String time)?  $default,) {final _that = this;
switch (_that) {
case _RideSeriesPublication() when $default != null:
return $default(_that.daysBefore,_that.time);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideSeriesPublication implements RideSeriesPublication {
  const _RideSeriesPublication({required this.daysBefore, required this.time});
  factory _RideSeriesPublication.fromJson(Map<String, dynamic> json) => _$RideSeriesPublicationFromJson(json);

/// Days before the ride's date, 0 to 30
@override final  int daysBefore;
/// Wall time of the publication, in the ride's zone
@override final  String time;

/// Create a copy of RideSeriesPublication
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideSeriesPublicationCopyWith<_RideSeriesPublication> get copyWith => __$RideSeriesPublicationCopyWithImpl<_RideSeriesPublication>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideSeriesPublicationToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideSeriesPublication&&(identical(other.daysBefore, daysBefore) || other.daysBefore == daysBefore)&&(identical(other.time, time) || other.time == time));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,daysBefore,time);
}

@override
String toString() {
    return 'RideSeriesPublication(daysBefore: $daysBefore, time: $time)';
}


}

/// @nodoc
abstract mixin class _$RideSeriesPublicationCopyWith<$Res> implements $RideSeriesPublicationCopyWith<$Res> {
  factory _$RideSeriesPublicationCopyWith(_RideSeriesPublication value, $Res Function(_RideSeriesPublication) _then) = __$RideSeriesPublicationCopyWithImpl;
@override @useResult
$Res call({
 int daysBefore, String time
});




}
/// @nodoc
class __$RideSeriesPublicationCopyWithImpl<$Res>
    implements _$RideSeriesPublicationCopyWith<$Res> {
  __$RideSeriesPublicationCopyWithImpl(this._self, this._then);

  final _RideSeriesPublication _self;
  final $Res Function(_RideSeriesPublication) _then;

/// Create a copy of RideSeriesPublication
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? daysBefore = null,Object? time = null,}) {
  return _then(_RideSeriesPublication(
daysBefore: null == daysBefore ? _self.daysBefore : daysBefore // ignore: cast_nullable_to_non_nullable
as int,time: null == time ? _self.time : time // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
