// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_series_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideSeriesResponse {

/// The rides created, in chronological order
 List<RideDto> get rides;
/// Create a copy of RideSeriesResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideSeriesResponseCopyWith<RideSeriesResponse> get copyWith => _$RideSeriesResponseCopyWithImpl<RideSeriesResponse>(this as RideSeriesResponse, _$identity);

  /// Serializes this RideSeriesResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideSeriesResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideSeriesResponse&&const DeepCollectionEquality().equals(other.rides, _this.rides));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideSeriesResponse;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.rides));
}

@override
String toString() {
  final _this = this as RideSeriesResponse;
  return 'RideSeriesResponse(rides: ${_this.rides})';
}


}

/// @nodoc
abstract mixin class $RideSeriesResponseCopyWith<$Res>  {
  factory $RideSeriesResponseCopyWith(RideSeriesResponse value, $Res Function(RideSeriesResponse) _then) = _$RideSeriesResponseCopyWithImpl;
@useResult
$Res call({
 List<RideDto> rides
});




}
/// @nodoc
class _$RideSeriesResponseCopyWithImpl<$Res>
    implements $RideSeriesResponseCopyWith<$Res> {
  _$RideSeriesResponseCopyWithImpl(this._self, this._then);

  final RideSeriesResponse _self;
  final $Res Function(RideSeriesResponse) _then;

/// Create a copy of RideSeriesResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? rides = null,}) {
  return _then(RideSeriesResponse(
rides: null == rides ? _self.rides : rides // ignore: cast_nullable_to_non_nullable
as List<RideDto>,
  ));
}

}


/// Adds pattern-matching-related methods to [RideSeriesResponse].
extension RideSeriesResponsePatterns on RideSeriesResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideSeriesResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideSeriesResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideSeriesResponse value)  $default,){
final _that = this;
switch (_that) {
case _RideSeriesResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideSeriesResponse value)?  $default,){
final _that = this;
switch (_that) {
case _RideSeriesResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<RideDto> rides)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideSeriesResponse() when $default != null:
return $default(_that.rides);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<RideDto> rides)  $default,) {final _that = this;
switch (_that) {
case _RideSeriesResponse():
return $default(_that.rides);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<RideDto> rides)?  $default,) {final _that = this;
switch (_that) {
case _RideSeriesResponse() when $default != null:
return $default(_that.rides);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideSeriesResponse implements RideSeriesResponse {
  const _RideSeriesResponse({required  List<RideDto> rides}): _rides = rides;
  factory _RideSeriesResponse.fromJson(Map<String, dynamic> json) => _$RideSeriesResponseFromJson(json);

/// The rides created, in chronological order
 final  List<RideDto> _rides;
/// The rides created, in chronological order
@override List<RideDto> get rides {
  if (_rides is EqualUnmodifiableListView) return _rides;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_rides);
}


/// Create a copy of RideSeriesResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideSeriesResponseCopyWith<_RideSeriesResponse> get copyWith => __$RideSeriesResponseCopyWithImpl<_RideSeriesResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideSeriesResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideSeriesResponse&&const DeepCollectionEquality().equals(other.rides, _rides));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_rides));
}

@override
String toString() {
    return 'RideSeriesResponse(rides: $rides)';
}


}

/// @nodoc
abstract mixin class _$RideSeriesResponseCopyWith<$Res> implements $RideSeriesResponseCopyWith<$Res> {
  factory _$RideSeriesResponseCopyWith(_RideSeriesResponse value, $Res Function(_RideSeriesResponse) _then) = __$RideSeriesResponseCopyWithImpl;
@override @useResult
$Res call({
 List<RideDto> rides
});




}
/// @nodoc
class __$RideSeriesResponseCopyWithImpl<$Res>
    implements _$RideSeriesResponseCopyWith<$Res> {
  __$RideSeriesResponseCopyWithImpl(this._self, this._then);

  final _RideSeriesResponse _self;
  final $Res Function(_RideSeriesResponse) _then;

/// Create a copy of RideSeriesResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? rides = null,}) {
  return _then(_RideSeriesResponse(
rides: null == rides ? _self._rides : rides // ignore: cast_nullable_to_non_nullable
as List<RideDto>,
  ));
}


}

// dart format on
