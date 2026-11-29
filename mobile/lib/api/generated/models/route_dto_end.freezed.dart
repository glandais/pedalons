// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_dto_end.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteDtoEnd {

 RouteDtoEndTypeType get type;/// Coordinates [longitude, latitude]
 List<double> get coordinates;
/// Create a copy of RouteDtoEnd
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteDtoEndCopyWith<RouteDtoEnd> get copyWith => _$RouteDtoEndCopyWithImpl<RouteDtoEnd>(this as RouteDtoEnd, _$identity);

  /// Serializes this RouteDtoEnd to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteDtoEnd;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteDtoEnd&&(identical(other.type, _this.type) || other.type == _this.type)&&const DeepCollectionEquality().equals(other.coordinates, _this.coordinates));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteDtoEnd;
  return Object.hash(runtimeType,_this.type,const DeepCollectionEquality().hash(_this.coordinates));
}

@override
String toString() {
  final _this = this as RouteDtoEnd;
  return 'RouteDtoEnd(type: ${_this.type}, coordinates: ${_this.coordinates})';
}


}

/// @nodoc
abstract mixin class $RouteDtoEndCopyWith<$Res>  {
  factory $RouteDtoEndCopyWith(RouteDtoEnd value, $Res Function(RouteDtoEnd) _then) = _$RouteDtoEndCopyWithImpl;
@useResult
$Res call({
 RouteDtoEndTypeType type, List<double> coordinates
});




}
/// @nodoc
class _$RouteDtoEndCopyWithImpl<$Res>
    implements $RouteDtoEndCopyWith<$Res> {
  _$RouteDtoEndCopyWithImpl(this._self, this._then);

  final RouteDtoEnd _self;
  final $Res Function(RouteDtoEnd) _then;

/// Create a copy of RouteDtoEnd
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? type = null,Object? coordinates = null,}) {
  return _then(RouteDtoEnd(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as RouteDtoEndTypeType,coordinates: null == coordinates ? _self.coordinates : coordinates // ignore: cast_nullable_to_non_nullable
as List<double>,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteDtoEnd].
extension RouteDtoEndPatterns on RouteDtoEnd {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteDtoEnd value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteDtoEnd() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteDtoEnd value)  $default,){
final _that = this;
switch (_that) {
case _RouteDtoEnd():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteDtoEnd value)?  $default,){
final _that = this;
switch (_that) {
case _RouteDtoEnd() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( RouteDtoEndTypeType type,  List<double> coordinates)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteDtoEnd() when $default != null:
return $default(_that.type,_that.coordinates);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( RouteDtoEndTypeType type,  List<double> coordinates)  $default,) {final _that = this;
switch (_that) {
case _RouteDtoEnd():
return $default(_that.type,_that.coordinates);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( RouteDtoEndTypeType type,  List<double> coordinates)?  $default,) {final _that = this;
switch (_that) {
case _RouteDtoEnd() when $default != null:
return $default(_that.type,_that.coordinates);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteDtoEnd implements RouteDtoEnd {
  const _RouteDtoEnd({required this.type, required  List<double> coordinates}): _coordinates = coordinates;
  factory _RouteDtoEnd.fromJson(Map<String, dynamic> json) => _$RouteDtoEndFromJson(json);

@override final  RouteDtoEndTypeType type;
/// Coordinates [longitude, latitude]
 final  List<double> _coordinates;
/// Coordinates [longitude, latitude]
@override List<double> get coordinates {
  if (_coordinates is EqualUnmodifiableListView) return _coordinates;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_coordinates);
}


/// Create a copy of RouteDtoEnd
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteDtoEndCopyWith<_RouteDtoEnd> get copyWith => __$RouteDtoEndCopyWithImpl<_RouteDtoEnd>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteDtoEndToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteDtoEnd&&(identical(other.type, type) || other.type == type)&&const DeepCollectionEquality().equals(other.coordinates, _coordinates));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,type,const DeepCollectionEquality().hash(_coordinates));
}

@override
String toString() {
    return 'RouteDtoEnd(type: $type, coordinates: $coordinates)';
}


}

/// @nodoc
abstract mixin class _$RouteDtoEndCopyWith<$Res> implements $RouteDtoEndCopyWith<$Res> {
  factory _$RouteDtoEndCopyWith(_RouteDtoEnd value, $Res Function(_RouteDtoEnd) _then) = __$RouteDtoEndCopyWithImpl;
@override @useResult
$Res call({
 RouteDtoEndTypeType type, List<double> coordinates
});




}
/// @nodoc
class __$RouteDtoEndCopyWithImpl<$Res>
    implements _$RouteDtoEndCopyWith<$Res> {
  __$RouteDtoEndCopyWithImpl(this._self, this._then);

  final _RouteDtoEnd _self;
  final $Res Function(_RouteDtoEnd) _then;

/// Create a copy of RouteDtoEnd
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? type = null,Object? coordinates = null,}) {
  return _then(_RouteDtoEnd(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as RouteDtoEndTypeType,coordinates: null == coordinates ? _self._coordinates : coordinates // ignore: cast_nullable_to_non_nullable
as List<double>,
  ));
}


}

// dart format on
