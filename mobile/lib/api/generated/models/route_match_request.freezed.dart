// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_match_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteMatchRequest {

/// Bicycle profile whose ride type the engine fits for: BIKE and FASTBIKE (road), GRAVEL, MTB. Any other profile is refused (VALIDATION).
 String get profile;/// The lines to fit, 1 to 8, each an encoded polyline (precision 6, latitude then longitude) ALREADY in the wanted direction: the server never reverses anything. Several lines because straight lines drawn on purpose stay as they are: the client only sends the pieces between them. Each is bounded in points and in length by the engine's announced limits; too large is ROUTING_SEGMENT_TOO_LONG, unreadable or under two distinct points is VALIDATION.
 List<String> get lines;/// Slug of the team the route is being drawn for. When present, the team must have the route planner enabled and the caller must be allowed to create routes in it. When absent, the domain's GPX planner must be enabled.
 String? get teamSlug;
/// Create a copy of RouteMatchRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteMatchRequestCopyWith<RouteMatchRequest> get copyWith => _$RouteMatchRequestCopyWithImpl<RouteMatchRequest>(this as RouteMatchRequest, _$identity);

  /// Serializes this RouteMatchRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteMatchRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteMatchRequest&&(identical(other.profile, _this.profile) || other.profile == _this.profile)&&const DeepCollectionEquality().equals(other.lines, _this.lines)&&(identical(other.teamSlug, _this.teamSlug) || other.teamSlug == _this.teamSlug));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteMatchRequest;
  return Object.hash(runtimeType,_this.profile,const DeepCollectionEquality().hash(_this.lines),_this.teamSlug);
}

@override
String toString() {
  final _this = this as RouteMatchRequest;
  return 'RouteMatchRequest(profile: ${_this.profile}, lines: ${_this.lines}, teamSlug: ${_this.teamSlug})';
}


}

/// @nodoc
abstract mixin class $RouteMatchRequestCopyWith<$Res>  {
  factory $RouteMatchRequestCopyWith(RouteMatchRequest value, $Res Function(RouteMatchRequest) _then) = _$RouteMatchRequestCopyWithImpl;
@useResult
$Res call({
 String profile, List<String> lines, String? teamSlug
});




}
/// @nodoc
class _$RouteMatchRequestCopyWithImpl<$Res>
    implements $RouteMatchRequestCopyWith<$Res> {
  _$RouteMatchRequestCopyWithImpl(this._self, this._then);

  final RouteMatchRequest _self;
  final $Res Function(RouteMatchRequest) _then;

/// Create a copy of RouteMatchRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? profile = null,Object? lines = null,Object? teamSlug = freezed,}) {
  return _then(RouteMatchRequest(
profile: null == profile ? _self.profile : profile // ignore: cast_nullable_to_non_nullable
as String,lines: null == lines ? _self.lines : lines // ignore: cast_nullable_to_non_nullable
as List<String>,teamSlug: freezed == teamSlug ? _self.teamSlug : teamSlug // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteMatchRequest].
extension RouteMatchRequestPatterns on RouteMatchRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteMatchRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteMatchRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteMatchRequest value)  $default,){
final _that = this;
switch (_that) {
case _RouteMatchRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteMatchRequest value)?  $default,){
final _that = this;
switch (_that) {
case _RouteMatchRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String profile,  List<String> lines,  String? teamSlug)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteMatchRequest() when $default != null:
return $default(_that.profile,_that.lines,_that.teamSlug);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String profile,  List<String> lines,  String? teamSlug)  $default,) {final _that = this;
switch (_that) {
case _RouteMatchRequest():
return $default(_that.profile,_that.lines,_that.teamSlug);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String profile,  List<String> lines,  String? teamSlug)?  $default,) {final _that = this;
switch (_that) {
case _RouteMatchRequest() when $default != null:
return $default(_that.profile,_that.lines,_that.teamSlug);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteMatchRequest implements RouteMatchRequest {
  const _RouteMatchRequest({required this.profile, required  List<String> lines, this.teamSlug}): _lines = lines;
  factory _RouteMatchRequest.fromJson(Map<String, dynamic> json) => _$RouteMatchRequestFromJson(json);

/// Bicycle profile whose ride type the engine fits for: BIKE and FASTBIKE (road), GRAVEL, MTB. Any other profile is refused (VALIDATION).
@override final  String profile;
/// The lines to fit, 1 to 8, each an encoded polyline (precision 6, latitude then longitude) ALREADY in the wanted direction: the server never reverses anything. Several lines because straight lines drawn on purpose stay as they are: the client only sends the pieces between them. Each is bounded in points and in length by the engine's announced limits; too large is ROUTING_SEGMENT_TOO_LONG, unreadable or under two distinct points is VALIDATION.
 final  List<String> _lines;
/// The lines to fit, 1 to 8, each an encoded polyline (precision 6, latitude then longitude) ALREADY in the wanted direction: the server never reverses anything. Several lines because straight lines drawn on purpose stay as they are: the client only sends the pieces between them. Each is bounded in points and in length by the engine's announced limits; too large is ROUTING_SEGMENT_TOO_LONG, unreadable or under two distinct points is VALIDATION.
@override List<String> get lines {
  if (_lines is EqualUnmodifiableListView) return _lines;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_lines);
}

/// Slug of the team the route is being drawn for. When present, the team must have the route planner enabled and the caller must be allowed to create routes in it. When absent, the domain's GPX planner must be enabled.
@override final  String? teamSlug;

/// Create a copy of RouteMatchRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteMatchRequestCopyWith<_RouteMatchRequest> get copyWith => __$RouteMatchRequestCopyWithImpl<_RouteMatchRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteMatchRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteMatchRequest&&(identical(other.profile, profile) || other.profile == profile)&&const DeepCollectionEquality().equals(other.lines, _lines)&&(identical(other.teamSlug, teamSlug) || other.teamSlug == teamSlug));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,profile,const DeepCollectionEquality().hash(_lines),teamSlug);
}

@override
String toString() {
    return 'RouteMatchRequest(profile: $profile, lines: $lines, teamSlug: $teamSlug)';
}


}

/// @nodoc
abstract mixin class _$RouteMatchRequestCopyWith<$Res> implements $RouteMatchRequestCopyWith<$Res> {
  factory _$RouteMatchRequestCopyWith(_RouteMatchRequest value, $Res Function(_RouteMatchRequest) _then) = __$RouteMatchRequestCopyWithImpl;
@override @useResult
$Res call({
 String profile, List<String> lines, String? teamSlug
});




}
/// @nodoc
class __$RouteMatchRequestCopyWithImpl<$Res>
    implements _$RouteMatchRequestCopyWith<$Res> {
  __$RouteMatchRequestCopyWithImpl(this._self, this._then);

  final _RouteMatchRequest _self;
  final $Res Function(_RouteMatchRequest) _then;

/// Create a copy of RouteMatchRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? profile = null,Object? lines = null,Object? teamSlug = freezed,}) {
  return _then(_RouteMatchRequest(
profile: null == profile ? _self.profile : profile // ignore: cast_nullable_to_non_nullable
as String,lines: null == lines ? _self._lines : lines // ignore: cast_nullable_to_non_nullable
as List<String>,teamSlug: freezed == teamSlug ? _self.teamSlug : teamSlug // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
