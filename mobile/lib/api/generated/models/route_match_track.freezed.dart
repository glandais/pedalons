// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_match_track.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteMatchTrack {

/// The fitted line processed with the FAST elevations, as an imported track: shape is the engine's raw geometry, so the editor loads it exactly like a GPX
 GpxImportTrack get track;/// The stretches the engine flags, in the order of the line
 List<RouteMatchFlag> get flags;
/// Create a copy of RouteMatchTrack
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteMatchTrackCopyWith<RouteMatchTrack> get copyWith => _$RouteMatchTrackCopyWithImpl<RouteMatchTrack>(this as RouteMatchTrack, _$identity);

  /// Serializes this RouteMatchTrack to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteMatchTrack;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteMatchTrack&&(identical(other.track, _this.track) || other.track == _this.track)&&const DeepCollectionEquality().equals(other.flags, _this.flags));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteMatchTrack;
  return Object.hash(runtimeType,_this.track,const DeepCollectionEquality().hash(_this.flags));
}

@override
String toString() {
  final _this = this as RouteMatchTrack;
  return 'RouteMatchTrack(track: ${_this.track}, flags: ${_this.flags})';
}


}

/// @nodoc
abstract mixin class $RouteMatchTrackCopyWith<$Res>  {
  factory $RouteMatchTrackCopyWith(RouteMatchTrack value, $Res Function(RouteMatchTrack) _then) = _$RouteMatchTrackCopyWithImpl;
@useResult
$Res call({
 GpxImportTrack track, List<RouteMatchFlag> flags
});


$GpxImportTrackCopyWith<$Res> get track;

}
/// @nodoc
class _$RouteMatchTrackCopyWithImpl<$Res>
    implements $RouteMatchTrackCopyWith<$Res> {
  _$RouteMatchTrackCopyWithImpl(this._self, this._then);

  final RouteMatchTrack _self;
  final $Res Function(RouteMatchTrack) _then;

/// Create a copy of RouteMatchTrack
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? track = null,Object? flags = null,}) {
  return _then(RouteMatchTrack(
track: null == track ? _self.track : track // ignore: cast_nullable_to_non_nullable
as GpxImportTrack,flags: null == flags ? _self.flags : flags // ignore: cast_nullable_to_non_nullable
as List<RouteMatchFlag>,
  ));
}
/// Create a copy of RouteMatchTrack
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$GpxImportTrackCopyWith<$Res> get track {
  
  return $GpxImportTrackCopyWith<$Res>(_self.track, (value) {
    return _then(_self.copyWith(track: value));
  });
}
}


/// Adds pattern-matching-related methods to [RouteMatchTrack].
extension RouteMatchTrackPatterns on RouteMatchTrack {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteMatchTrack value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteMatchTrack() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteMatchTrack value)  $default,){
final _that = this;
switch (_that) {
case _RouteMatchTrack():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteMatchTrack value)?  $default,){
final _that = this;
switch (_that) {
case _RouteMatchTrack() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( GpxImportTrack track,  List<RouteMatchFlag> flags)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteMatchTrack() when $default != null:
return $default(_that.track,_that.flags);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( GpxImportTrack track,  List<RouteMatchFlag> flags)  $default,) {final _that = this;
switch (_that) {
case _RouteMatchTrack():
return $default(_that.track,_that.flags);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( GpxImportTrack track,  List<RouteMatchFlag> flags)?  $default,) {final _that = this;
switch (_that) {
case _RouteMatchTrack() when $default != null:
return $default(_that.track,_that.flags);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteMatchTrack implements RouteMatchTrack {
  const _RouteMatchTrack({required this.track, required  List<RouteMatchFlag> flags}): _flags = flags;
  factory _RouteMatchTrack.fromJson(Map<String, dynamic> json) => _$RouteMatchTrackFromJson(json);

/// The fitted line processed with the FAST elevations, as an imported track: shape is the engine's raw geometry, so the editor loads it exactly like a GPX
@override final  GpxImportTrack track;
/// The stretches the engine flags, in the order of the line
 final  List<RouteMatchFlag> _flags;
/// The stretches the engine flags, in the order of the line
@override List<RouteMatchFlag> get flags {
  if (_flags is EqualUnmodifiableListView) return _flags;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_flags);
}


/// Create a copy of RouteMatchTrack
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteMatchTrackCopyWith<_RouteMatchTrack> get copyWith => __$RouteMatchTrackCopyWithImpl<_RouteMatchTrack>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteMatchTrackToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteMatchTrack&&(identical(other.track, track) || other.track == track)&&const DeepCollectionEquality().equals(other.flags, _flags));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,track,const DeepCollectionEquality().hash(_flags));
}

@override
String toString() {
    return 'RouteMatchTrack(track: $track, flags: $flags)';
}


}

/// @nodoc
abstract mixin class _$RouteMatchTrackCopyWith<$Res> implements $RouteMatchTrackCopyWith<$Res> {
  factory _$RouteMatchTrackCopyWith(_RouteMatchTrack value, $Res Function(_RouteMatchTrack) _then) = __$RouteMatchTrackCopyWithImpl;
@override @useResult
$Res call({
 GpxImportTrack track, List<RouteMatchFlag> flags
});


@override $GpxImportTrackCopyWith<$Res> get track;

}
/// @nodoc
class __$RouteMatchTrackCopyWithImpl<$Res>
    implements _$RouteMatchTrackCopyWith<$Res> {
  __$RouteMatchTrackCopyWithImpl(this._self, this._then);

  final _RouteMatchTrack _self;
  final $Res Function(_RouteMatchTrack) _then;

/// Create a copy of RouteMatchTrack
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? track = null,Object? flags = null,}) {
  return _then(_RouteMatchTrack(
track: null == track ? _self.track : track // ignore: cast_nullable_to_non_nullable
as GpxImportTrack,flags: null == flags ? _self._flags : flags // ignore: cast_nullable_to_non_nullable
as List<RouteMatchFlag>,
  ));
}

/// Create a copy of RouteMatchTrack
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$GpxImportTrackCopyWith<$Res> get track {
  
  return $GpxImportTrackCopyWith<$Res>(_self.track, (value) {
    return _then(_self.copyWith(track: value));
  });
}
}

// dart format on
