// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_match_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteMatchResponse {

/// One entry per requested line, in the same order
 List<RouteMatchTrack> get tracks;/// True when the elevations of a track could not all be read from the elevation source
 bool get elevationFallback;
/// Create a copy of RouteMatchResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteMatchResponseCopyWith<RouteMatchResponse> get copyWith => _$RouteMatchResponseCopyWithImpl<RouteMatchResponse>(this as RouteMatchResponse, _$identity);

  /// Serializes this RouteMatchResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteMatchResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteMatchResponse&&const DeepCollectionEquality().equals(other.tracks, _this.tracks)&&(identical(other.elevationFallback, _this.elevationFallback) || other.elevationFallback == _this.elevationFallback));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteMatchResponse;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.tracks),_this.elevationFallback);
}

@override
String toString() {
  final _this = this as RouteMatchResponse;
  return 'RouteMatchResponse(tracks: ${_this.tracks}, elevationFallback: ${_this.elevationFallback})';
}


}

/// @nodoc
abstract mixin class $RouteMatchResponseCopyWith<$Res>  {
  factory $RouteMatchResponseCopyWith(RouteMatchResponse value, $Res Function(RouteMatchResponse) _then) = _$RouteMatchResponseCopyWithImpl;
@useResult
$Res call({
 List<RouteMatchTrack> tracks, bool elevationFallback
});




}
/// @nodoc
class _$RouteMatchResponseCopyWithImpl<$Res>
    implements $RouteMatchResponseCopyWith<$Res> {
  _$RouteMatchResponseCopyWithImpl(this._self, this._then);

  final RouteMatchResponse _self;
  final $Res Function(RouteMatchResponse) _then;

/// Create a copy of RouteMatchResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? tracks = null,Object? elevationFallback = null,}) {
  return _then(RouteMatchResponse(
tracks: null == tracks ? _self.tracks : tracks // ignore: cast_nullable_to_non_nullable
as List<RouteMatchTrack>,elevationFallback: null == elevationFallback ? _self.elevationFallback : elevationFallback // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteMatchResponse].
extension RouteMatchResponsePatterns on RouteMatchResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteMatchResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteMatchResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteMatchResponse value)  $default,){
final _that = this;
switch (_that) {
case _RouteMatchResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteMatchResponse value)?  $default,){
final _that = this;
switch (_that) {
case _RouteMatchResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<RouteMatchTrack> tracks,  bool elevationFallback)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteMatchResponse() when $default != null:
return $default(_that.tracks,_that.elevationFallback);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<RouteMatchTrack> tracks,  bool elevationFallback)  $default,) {final _that = this;
switch (_that) {
case _RouteMatchResponse():
return $default(_that.tracks,_that.elevationFallback);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<RouteMatchTrack> tracks,  bool elevationFallback)?  $default,) {final _that = this;
switch (_that) {
case _RouteMatchResponse() when $default != null:
return $default(_that.tracks,_that.elevationFallback);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteMatchResponse implements RouteMatchResponse {
  const _RouteMatchResponse({required  List<RouteMatchTrack> tracks, required this.elevationFallback}): _tracks = tracks;
  factory _RouteMatchResponse.fromJson(Map<String, dynamic> json) => _$RouteMatchResponseFromJson(json);

/// One entry per requested line, in the same order
 final  List<RouteMatchTrack> _tracks;
/// One entry per requested line, in the same order
@override List<RouteMatchTrack> get tracks {
  if (_tracks is EqualUnmodifiableListView) return _tracks;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_tracks);
}

/// True when the elevations of a track could not all be read from the elevation source
@override final  bool elevationFallback;

/// Create a copy of RouteMatchResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteMatchResponseCopyWith<_RouteMatchResponse> get copyWith => __$RouteMatchResponseCopyWithImpl<_RouteMatchResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteMatchResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteMatchResponse&&const DeepCollectionEquality().equals(other.tracks, _tracks)&&(identical(other.elevationFallback, elevationFallback) || other.elevationFallback == elevationFallback));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_tracks),elevationFallback);
}

@override
String toString() {
    return 'RouteMatchResponse(tracks: $tracks, elevationFallback: $elevationFallback)';
}


}

/// @nodoc
abstract mixin class _$RouteMatchResponseCopyWith<$Res> implements $RouteMatchResponseCopyWith<$Res> {
  factory _$RouteMatchResponseCopyWith(_RouteMatchResponse value, $Res Function(_RouteMatchResponse) _then) = __$RouteMatchResponseCopyWithImpl;
@override @useResult
$Res call({
 List<RouteMatchTrack> tracks, bool elevationFallback
});




}
/// @nodoc
class __$RouteMatchResponseCopyWithImpl<$Res>
    implements _$RouteMatchResponseCopyWith<$Res> {
  __$RouteMatchResponseCopyWithImpl(this._self, this._then);

  final _RouteMatchResponse _self;
  final $Res Function(_RouteMatchResponse) _then;

/// Create a copy of RouteMatchResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? tracks = null,Object? elevationFallback = null,}) {
  return _then(_RouteMatchResponse(
tracks: null == tracks ? _self._tracks : tracks // ignore: cast_nullable_to_non_nullable
as List<RouteMatchTrack>,elevationFallback: null == elevationFallback ? _self.elevationFallback : elevationFallback // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
