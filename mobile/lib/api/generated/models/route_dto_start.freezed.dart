// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_dto_start.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteDtoStart {

 RouteDtoStartTypeType get type;/// Coordinates [longitude, latitude]
 List<double> get coordinates;
/// Create a copy of RouteDtoStart
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteDtoStartCopyWith<RouteDtoStart> get copyWith => _$RouteDtoStartCopyWithImpl<RouteDtoStart>(this as RouteDtoStart, _$identity);

  /// Serializes this RouteDtoStart to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteDtoStart;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteDtoStart&&(identical(other.type, _this.type) || other.type == _this.type)&&const DeepCollectionEquality().equals(other.coordinates, _this.coordinates));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteDtoStart;
  return Object.hash(runtimeType,_this.type,const DeepCollectionEquality().hash(_this.coordinates));
}

@override
String toString() {
  final _this = this as RouteDtoStart;
  return 'RouteDtoStart(type: ${_this.type}, coordinates: ${_this.coordinates})';
}


}

/// @nodoc
abstract mixin class $RouteDtoStartCopyWith<$Res>  {
  factory $RouteDtoStartCopyWith(RouteDtoStart value, $Res Function(RouteDtoStart) _then) = _$RouteDtoStartCopyWithImpl;
@useResult
$Res call({
 RouteDtoStartTypeType type, List<double> coordinates
});




}
/// @nodoc
class _$RouteDtoStartCopyWithImpl<$Res>
    implements $RouteDtoStartCopyWith<$Res> {
  _$RouteDtoStartCopyWithImpl(this._self, this._then);

  final RouteDtoStart _self;
  final $Res Function(RouteDtoStart) _then;

/// Create a copy of RouteDtoStart
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? type = null,Object? coordinates = null,}) {
  return _then(RouteDtoStart(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as RouteDtoStartTypeType,coordinates: null == coordinates ? _self.coordinates : coordinates // ignore: cast_nullable_to_non_nullable
as List<double>,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteDtoStart].
extension RouteDtoStartPatterns on RouteDtoStart {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteDtoStart value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteDtoStart() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteDtoStart value)  $default,){
final _that = this;
switch (_that) {
case _RouteDtoStart():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteDtoStart value)?  $default,){
final _that = this;
switch (_that) {
case _RouteDtoStart() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( RouteDtoStartTypeType type,  List<double> coordinates)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteDtoStart() when $default != null:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( RouteDtoStartTypeType type,  List<double> coordinates)  $default,) {final _that = this;
switch (_that) {
case _RouteDtoStart():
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( RouteDtoStartTypeType type,  List<double> coordinates)?  $default,) {final _that = this;
switch (_that) {
case _RouteDtoStart() when $default != null:
return $default(_that.type,_that.coordinates);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteDtoStart implements RouteDtoStart {
  const _RouteDtoStart({required this.type, required  List<double> coordinates}): _coordinates = coordinates;
  factory _RouteDtoStart.fromJson(Map<String, dynamic> json) => _$RouteDtoStartFromJson(json);

@override final  RouteDtoStartTypeType type;
/// Coordinates [longitude, latitude]
 final  List<double> _coordinates;
/// Coordinates [longitude, latitude]
@override List<double> get coordinates {
  if (_coordinates is EqualUnmodifiableListView) return _coordinates;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_coordinates);
}


/// Create a copy of RouteDtoStart
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteDtoStartCopyWith<_RouteDtoStart> get copyWith => __$RouteDtoStartCopyWithImpl<_RouteDtoStart>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteDtoStartToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteDtoStart&&(identical(other.type, type) || other.type == type)&&const DeepCollectionEquality().equals(other.coordinates, _coordinates));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,type,const DeepCollectionEquality().hash(_coordinates));
}

@override
String toString() {
    return 'RouteDtoStart(type: $type, coordinates: $coordinates)';
}


}

/// @nodoc
abstract mixin class _$RouteDtoStartCopyWith<$Res> implements $RouteDtoStartCopyWith<$Res> {
  factory _$RouteDtoStartCopyWith(_RouteDtoStart value, $Res Function(_RouteDtoStart) _then) = __$RouteDtoStartCopyWithImpl;
@override @useResult
$Res call({
 RouteDtoStartTypeType type, List<double> coordinates
});




}
/// @nodoc
class __$RouteDtoStartCopyWithImpl<$Res>
    implements _$RouteDtoStartCopyWith<$Res> {
  __$RouteDtoStartCopyWithImpl(this._self, this._then);

  final _RouteDtoStart _self;
  final $Res Function(_RouteDtoStart) _then;

/// Create a copy of RouteDtoStart
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? type = null,Object? coordinates = null,}) {
  return _then(_RouteDtoStart(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as RouteDtoStartTypeType,coordinates: null == coordinates ? _self._coordinates : coordinates // ignore: cast_nullable_to_non_nullable
as List<double>,
  ));
}


}

// dart format on
