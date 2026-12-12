// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'json_web_key_set_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$JsonWebKeySetDto {

/// The public keys: the current one, then those still accepted
 List<JsonWebKeyDto> get keys;
/// Create a copy of JsonWebKeySetDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$JsonWebKeySetDtoCopyWith<JsonWebKeySetDto> get copyWith => _$JsonWebKeySetDtoCopyWithImpl<JsonWebKeySetDto>(this as JsonWebKeySetDto, _$identity);

  /// Serializes this JsonWebKeySetDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as JsonWebKeySetDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is JsonWebKeySetDto&&const DeepCollectionEquality().equals(other.keys, _this.keys));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as JsonWebKeySetDto;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.keys));
}

@override
String toString() {
  final _this = this as JsonWebKeySetDto;
  return 'JsonWebKeySetDto(keys: ${_this.keys})';
}


}

/// @nodoc
abstract mixin class $JsonWebKeySetDtoCopyWith<$Res>  {
  factory $JsonWebKeySetDtoCopyWith(JsonWebKeySetDto value, $Res Function(JsonWebKeySetDto) _then) = _$JsonWebKeySetDtoCopyWithImpl;
@useResult
$Res call({
 List<JsonWebKeyDto> keys
});




}
/// @nodoc
class _$JsonWebKeySetDtoCopyWithImpl<$Res>
    implements $JsonWebKeySetDtoCopyWith<$Res> {
  _$JsonWebKeySetDtoCopyWithImpl(this._self, this._then);

  final JsonWebKeySetDto _self;
  final $Res Function(JsonWebKeySetDto) _then;

/// Create a copy of JsonWebKeySetDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? keys = null,}) {
  return _then(JsonWebKeySetDto(
keys: null == keys ? _self.keys : keys // ignore: cast_nullable_to_non_nullable
as List<JsonWebKeyDto>,
  ));
}

}


/// Adds pattern-matching-related methods to [JsonWebKeySetDto].
extension JsonWebKeySetDtoPatterns on JsonWebKeySetDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _JsonWebKeySetDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _JsonWebKeySetDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _JsonWebKeySetDto value)  $default,){
final _that = this;
switch (_that) {
case _JsonWebKeySetDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _JsonWebKeySetDto value)?  $default,){
final _that = this;
switch (_that) {
case _JsonWebKeySetDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<JsonWebKeyDto> keys)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _JsonWebKeySetDto() when $default != null:
return $default(_that.keys);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<JsonWebKeyDto> keys)  $default,) {final _that = this;
switch (_that) {
case _JsonWebKeySetDto():
return $default(_that.keys);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<JsonWebKeyDto> keys)?  $default,) {final _that = this;
switch (_that) {
case _JsonWebKeySetDto() when $default != null:
return $default(_that.keys);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _JsonWebKeySetDto implements JsonWebKeySetDto {
  const _JsonWebKeySetDto({required  List<JsonWebKeyDto> keys}): _keys = keys;
  factory _JsonWebKeySetDto.fromJson(Map<String, dynamic> json) => _$JsonWebKeySetDtoFromJson(json);

/// The public keys: the current one, then those still accepted
 final  List<JsonWebKeyDto> _keys;
/// The public keys: the current one, then those still accepted
@override List<JsonWebKeyDto> get keys {
  if (_keys is EqualUnmodifiableListView) return _keys;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_keys);
}


/// Create a copy of JsonWebKeySetDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$JsonWebKeySetDtoCopyWith<_JsonWebKeySetDto> get copyWith => __$JsonWebKeySetDtoCopyWithImpl<_JsonWebKeySetDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$JsonWebKeySetDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _JsonWebKeySetDto&&const DeepCollectionEquality().equals(other.keys, _keys));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_keys));
}

@override
String toString() {
    return 'JsonWebKeySetDto(keys: $keys)';
}


}

/// @nodoc
abstract mixin class _$JsonWebKeySetDtoCopyWith<$Res> implements $JsonWebKeySetDtoCopyWith<$Res> {
  factory _$JsonWebKeySetDtoCopyWith(_JsonWebKeySetDto value, $Res Function(_JsonWebKeySetDto) _then) = __$JsonWebKeySetDtoCopyWithImpl;
@override @useResult
$Res call({
 List<JsonWebKeyDto> keys
});




}
/// @nodoc
class __$JsonWebKeySetDtoCopyWithImpl<$Res>
    implements _$JsonWebKeySetDtoCopyWith<$Res> {
  __$JsonWebKeySetDtoCopyWithImpl(this._self, this._then);

  final _JsonWebKeySetDto _self;
  final $Res Function(_JsonWebKeySetDto) _then;

/// Create a copy of JsonWebKeySetDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? keys = null,}) {
  return _then(_JsonWebKeySetDto(
keys: null == keys ? _self._keys : keys // ignore: cast_nullable_to_non_nullable
as List<JsonWebKeyDto>,
  ));
}


}

// dart format on
