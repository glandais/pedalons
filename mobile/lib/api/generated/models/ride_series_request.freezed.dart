// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_series_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideSeriesRequest {

/// The rides' dates, 1 to 26, all distinct, each a wall time without offset read in the ride's zone like RideRequest.dateTime. In any order: the rides are numbered in chronological order.
 List<EventDateTime> get dateTimes;/// When each ride publishes itself: daysBefore days before its date, at time, both in the ride's zone. The team is notified ride by ride, at that moment. A ride whose computed time is already past, or not before its first group leaves, stays a draft with no publishAt. Omitted: no ride is scheduled.
 RideSeriesPublication? get publication;
/// Create a copy of RideSeriesRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideSeriesRequestCopyWith<RideSeriesRequest> get copyWith => _$RideSeriesRequestCopyWithImpl<RideSeriesRequest>(this as RideSeriesRequest, _$identity);

  /// Serializes this RideSeriesRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideSeriesRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideSeriesRequest&&const DeepCollectionEquality().equals(other.dateTimes, _this.dateTimes)&&(identical(other.publication, _this.publication) || other.publication == _this.publication));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideSeriesRequest;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.dateTimes),_this.publication);
}

@override
String toString() {
  final _this = this as RideSeriesRequest;
  return 'RideSeriesRequest(dateTimes: ${_this.dateTimes}, publication: ${_this.publication})';
}


}

/// @nodoc
abstract mixin class $RideSeriesRequestCopyWith<$Res>  {
  factory $RideSeriesRequestCopyWith(RideSeriesRequest value, $Res Function(RideSeriesRequest) _then) = _$RideSeriesRequestCopyWithImpl;
@useResult
$Res call({
 List<EventDateTime> dateTimes, RideSeriesPublication? publication
});


$RideSeriesPublicationCopyWith<$Res>? get publication;

}
/// @nodoc
class _$RideSeriesRequestCopyWithImpl<$Res>
    implements $RideSeriesRequestCopyWith<$Res> {
  _$RideSeriesRequestCopyWithImpl(this._self, this._then);

  final RideSeriesRequest _self;
  final $Res Function(RideSeriesRequest) _then;

/// Create a copy of RideSeriesRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? dateTimes = null,Object? publication = freezed,}) {
  return _then(RideSeriesRequest(
dateTimes: null == dateTimes ? _self.dateTimes : dateTimes // ignore: cast_nullable_to_non_nullable
as List<EventDateTime>,publication: freezed == publication ? _self.publication : publication // ignore: cast_nullable_to_non_nullable
as RideSeriesPublication?,
  ));
}
/// Create a copy of RideSeriesRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RideSeriesPublicationCopyWith<$Res>? get publication {
    if (_self.publication == null) {
    return null;
  }

  return $RideSeriesPublicationCopyWith<$Res>(_self.publication!, (value) {
    return _then(_self.copyWith(publication: value));
  });
}
}


/// Adds pattern-matching-related methods to [RideSeriesRequest].
extension RideSeriesRequestPatterns on RideSeriesRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideSeriesRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideSeriesRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideSeriesRequest value)  $default,){
final _that = this;
switch (_that) {
case _RideSeriesRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideSeriesRequest value)?  $default,){
final _that = this;
switch (_that) {
case _RideSeriesRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<EventDateTime> dateTimes,  RideSeriesPublication? publication)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideSeriesRequest() when $default != null:
return $default(_that.dateTimes,_that.publication);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<EventDateTime> dateTimes,  RideSeriesPublication? publication)  $default,) {final _that = this;
switch (_that) {
case _RideSeriesRequest():
return $default(_that.dateTimes,_that.publication);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<EventDateTime> dateTimes,  RideSeriesPublication? publication)?  $default,) {final _that = this;
switch (_that) {
case _RideSeriesRequest() when $default != null:
return $default(_that.dateTimes,_that.publication);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideSeriesRequest implements RideSeriesRequest {
  const _RideSeriesRequest({required  List<EventDateTime> dateTimes, this.publication}): _dateTimes = dateTimes;
  factory _RideSeriesRequest.fromJson(Map<String, dynamic> json) => _$RideSeriesRequestFromJson(json);

/// The rides' dates, 1 to 26, all distinct, each a wall time without offset read in the ride's zone like RideRequest.dateTime. In any order: the rides are numbered in chronological order.
 final  List<EventDateTime> _dateTimes;
/// The rides' dates, 1 to 26, all distinct, each a wall time without offset read in the ride's zone like RideRequest.dateTime. In any order: the rides are numbered in chronological order.
@override List<EventDateTime> get dateTimes {
  if (_dateTimes is EqualUnmodifiableListView) return _dateTimes;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_dateTimes);
}

/// When each ride publishes itself: daysBefore days before its date, at time, both in the ride's zone. The team is notified ride by ride, at that moment. A ride whose computed time is already past, or not before its first group leaves, stays a draft with no publishAt. Omitted: no ride is scheduled.
@override final  RideSeriesPublication? publication;

/// Create a copy of RideSeriesRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideSeriesRequestCopyWith<_RideSeriesRequest> get copyWith => __$RideSeriesRequestCopyWithImpl<_RideSeriesRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideSeriesRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideSeriesRequest&&const DeepCollectionEquality().equals(other.dateTimes, _dateTimes)&&(identical(other.publication, publication) || other.publication == publication));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_dateTimes),publication);
}

@override
String toString() {
    return 'RideSeriesRequest(dateTimes: $dateTimes, publication: $publication)';
}


}

/// @nodoc
abstract mixin class _$RideSeriesRequestCopyWith<$Res> implements $RideSeriesRequestCopyWith<$Res> {
  factory _$RideSeriesRequestCopyWith(_RideSeriesRequest value, $Res Function(_RideSeriesRequest) _then) = __$RideSeriesRequestCopyWithImpl;
@override @useResult
$Res call({
 List<EventDateTime> dateTimes, RideSeriesPublication? publication
});


@override $RideSeriesPublicationCopyWith<$Res>? get publication;

}
/// @nodoc
class __$RideSeriesRequestCopyWithImpl<$Res>
    implements _$RideSeriesRequestCopyWith<$Res> {
  __$RideSeriesRequestCopyWithImpl(this._self, this._then);

  final _RideSeriesRequest _self;
  final $Res Function(_RideSeriesRequest) _then;

/// Create a copy of RideSeriesRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? dateTimes = null,Object? publication = freezed,}) {
  return _then(_RideSeriesRequest(
dateTimes: null == dateTimes ? _self._dateTimes : dateTimes // ignore: cast_nullable_to_non_nullable
as List<EventDateTime>,publication: freezed == publication ? _self.publication : publication // ignore: cast_nullable_to_non_nullable
as RideSeriesPublication?,
  ));
}

/// Create a copy of RideSeriesRequest
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RideSeriesPublicationCopyWith<$Res>? get publication {
    if (_self.publication == null) {
    return null;
  }

  return $RideSeriesPublicationCopyWith<$Res>(_self.publication!, (value) {
    return _then(_self.copyWith(publication: value));
  });
}
}

// dart format on
