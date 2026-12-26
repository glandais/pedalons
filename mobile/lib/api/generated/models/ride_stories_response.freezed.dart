// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_stories_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideStoriesResponse {

/// The groups that have left and have a text the caller may read, or that the caller may write; in the ride's order. Empty when the team turned the feature off or the ride is not published.
 List<RideGroupStoryDto> get groups;
/// Create a copy of RideStoriesResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideStoriesResponseCopyWith<RideStoriesResponse> get copyWith => _$RideStoriesResponseCopyWithImpl<RideStoriesResponse>(this as RideStoriesResponse, _$identity);

  /// Serializes this RideStoriesResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideStoriesResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideStoriesResponse&&const DeepCollectionEquality().equals(other.groups, _this.groups));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideStoriesResponse;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.groups));
}

@override
String toString() {
  final _this = this as RideStoriesResponse;
  return 'RideStoriesResponse(groups: ${_this.groups})';
}


}

/// @nodoc
abstract mixin class $RideStoriesResponseCopyWith<$Res>  {
  factory $RideStoriesResponseCopyWith(RideStoriesResponse value, $Res Function(RideStoriesResponse) _then) = _$RideStoriesResponseCopyWithImpl;
@useResult
$Res call({
 List<RideGroupStoryDto> groups
});




}
/// @nodoc
class _$RideStoriesResponseCopyWithImpl<$Res>
    implements $RideStoriesResponseCopyWith<$Res> {
  _$RideStoriesResponseCopyWithImpl(this._self, this._then);

  final RideStoriesResponse _self;
  final $Res Function(RideStoriesResponse) _then;

/// Create a copy of RideStoriesResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? groups = null,}) {
  return _then(RideStoriesResponse(
groups: null == groups ? _self.groups : groups // ignore: cast_nullable_to_non_nullable
as List<RideGroupStoryDto>,
  ));
}

}


/// Adds pattern-matching-related methods to [RideStoriesResponse].
extension RideStoriesResponsePatterns on RideStoriesResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideStoriesResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideStoriesResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideStoriesResponse value)  $default,){
final _that = this;
switch (_that) {
case _RideStoriesResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideStoriesResponse value)?  $default,){
final _that = this;
switch (_that) {
case _RideStoriesResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<RideGroupStoryDto> groups)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideStoriesResponse() when $default != null:
return $default(_that.groups);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<RideGroupStoryDto> groups)  $default,) {final _that = this;
switch (_that) {
case _RideStoriesResponse():
return $default(_that.groups);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<RideGroupStoryDto> groups)?  $default,) {final _that = this;
switch (_that) {
case _RideStoriesResponse() when $default != null:
return $default(_that.groups);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideStoriesResponse implements RideStoriesResponse {
  const _RideStoriesResponse({required  List<RideGroupStoryDto> groups}): _groups = groups;
  factory _RideStoriesResponse.fromJson(Map<String, dynamic> json) => _$RideStoriesResponseFromJson(json);

/// The groups that have left and have a text the caller may read, or that the caller may write; in the ride's order. Empty when the team turned the feature off or the ride is not published.
 final  List<RideGroupStoryDto> _groups;
/// The groups that have left and have a text the caller may read, or that the caller may write; in the ride's order. Empty when the team turned the feature off or the ride is not published.
@override List<RideGroupStoryDto> get groups {
  if (_groups is EqualUnmodifiableListView) return _groups;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_groups);
}


/// Create a copy of RideStoriesResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideStoriesResponseCopyWith<_RideStoriesResponse> get copyWith => __$RideStoriesResponseCopyWithImpl<_RideStoriesResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideStoriesResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideStoriesResponse&&const DeepCollectionEquality().equals(other.groups, _groups));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_groups));
}

@override
String toString() {
    return 'RideStoriesResponse(groups: $groups)';
}


}

/// @nodoc
abstract mixin class _$RideStoriesResponseCopyWith<$Res> implements $RideStoriesResponseCopyWith<$Res> {
  factory _$RideStoriesResponseCopyWith(_RideStoriesResponse value, $Res Function(_RideStoriesResponse) _then) = __$RideStoriesResponseCopyWithImpl;
@override @useResult
$Res call({
 List<RideGroupStoryDto> groups
});




}
/// @nodoc
class __$RideStoriesResponseCopyWithImpl<$Res>
    implements _$RideStoriesResponseCopyWith<$Res> {
  __$RideStoriesResponseCopyWithImpl(this._self, this._then);

  final _RideStoriesResponse _self;
  final $Res Function(_RideStoriesResponse) _then;

/// Create a copy of RideStoriesResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? groups = null,}) {
  return _then(_RideStoriesResponse(
groups: null == groups ? _self._groups : groups // ignore: cast_nullable_to_non_nullable
as List<RideGroupStoryDto>,
  ));
}


}

// dart format on
