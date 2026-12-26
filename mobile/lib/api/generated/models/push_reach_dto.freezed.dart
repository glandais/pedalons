// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'push_reach_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$PushReachDto {

/// False when the server cannot send push notifications
 bool get available;/// How many people the count is about
 int get total;/// Rounded down to ten; at least this many. Null when the number could point at someone, or when push is not available. Never who.
 int? get reachable;
/// Create a copy of PushReachDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$PushReachDtoCopyWith<PushReachDto> get copyWith => _$PushReachDtoCopyWithImpl<PushReachDto>(this as PushReachDto, _$identity);

  /// Serializes this PushReachDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as PushReachDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is PushReachDto&&(identical(other.available, _this.available) || other.available == _this.available)&&(identical(other.total, _this.total) || other.total == _this.total)&&(identical(other.reachable, _this.reachable) || other.reachable == _this.reachable));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as PushReachDto;
  return Object.hash(runtimeType,_this.available,_this.total,_this.reachable);
}

@override
String toString() {
  final _this = this as PushReachDto;
  return 'PushReachDto(available: ${_this.available}, total: ${_this.total}, reachable: ${_this.reachable})';
}


}

/// @nodoc
abstract mixin class $PushReachDtoCopyWith<$Res>  {
  factory $PushReachDtoCopyWith(PushReachDto value, $Res Function(PushReachDto) _then) = _$PushReachDtoCopyWithImpl;
@useResult
$Res call({
 bool available, int total, int? reachable
});




}
/// @nodoc
class _$PushReachDtoCopyWithImpl<$Res>
    implements $PushReachDtoCopyWith<$Res> {
  _$PushReachDtoCopyWithImpl(this._self, this._then);

  final PushReachDto _self;
  final $Res Function(PushReachDto) _then;

/// Create a copy of PushReachDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? available = null,Object? total = null,Object? reachable = freezed,}) {
  return _then(PushReachDto(
available: null == available ? _self.available : available // ignore: cast_nullable_to_non_nullable
as bool,total: null == total ? _self.total : total // ignore: cast_nullable_to_non_nullable
as int,reachable: freezed == reachable ? _self.reachable : reachable // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}

}


/// Adds pattern-matching-related methods to [PushReachDto].
extension PushReachDtoPatterns on PushReachDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _PushReachDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _PushReachDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _PushReachDto value)  $default,){
final _that = this;
switch (_that) {
case _PushReachDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _PushReachDto value)?  $default,){
final _that = this;
switch (_that) {
case _PushReachDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool available,  int total,  int? reachable)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _PushReachDto() when $default != null:
return $default(_that.available,_that.total,_that.reachable);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool available,  int total,  int? reachable)  $default,) {final _that = this;
switch (_that) {
case _PushReachDto():
return $default(_that.available,_that.total,_that.reachable);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool available,  int total,  int? reachable)?  $default,) {final _that = this;
switch (_that) {
case _PushReachDto() when $default != null:
return $default(_that.available,_that.total,_that.reachable);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _PushReachDto implements PushReachDto {
  const _PushReachDto({required this.available, required this.total, this.reachable});
  factory _PushReachDto.fromJson(Map<String, dynamic> json) => _$PushReachDtoFromJson(json);

/// False when the server cannot send push notifications
@override final  bool available;
/// How many people the count is about
@override final  int total;
/// Rounded down to ten; at least this many. Null when the number could point at someone, or when push is not available. Never who.
@override final  int? reachable;

/// Create a copy of PushReachDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$PushReachDtoCopyWith<_PushReachDto> get copyWith => __$PushReachDtoCopyWithImpl<_PushReachDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$PushReachDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _PushReachDto&&(identical(other.available, available) || other.available == available)&&(identical(other.total, total) || other.total == total)&&(identical(other.reachable, reachable) || other.reachable == reachable));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,available,total,reachable);
}

@override
String toString() {
    return 'PushReachDto(available: $available, total: $total, reachable: $reachable)';
}


}

/// @nodoc
abstract mixin class _$PushReachDtoCopyWith<$Res> implements $PushReachDtoCopyWith<$Res> {
  factory _$PushReachDtoCopyWith(_PushReachDto value, $Res Function(_PushReachDto) _then) = __$PushReachDtoCopyWithImpl;
@override @useResult
$Res call({
 bool available, int total, int? reachable
});




}
/// @nodoc
class __$PushReachDtoCopyWithImpl<$Res>
    implements _$PushReachDtoCopyWith<$Res> {
  __$PushReachDtoCopyWithImpl(this._self, this._then);

  final _PushReachDto _self;
  final $Res Function(_PushReachDto) _then;

/// Create a copy of PushReachDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? available = null,Object? total = null,Object? reachable = freezed,}) {
  return _then(_PushReachDto(
available: null == available ? _self.available : available // ignore: cast_nullable_to_non_nullable
as bool,total: null == total ? _self.total : total // ignore: cast_nullable_to_non_nullable
as int,reachable: freezed == reachable ? _self.reachable : reachable // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}


}

// dart format on
