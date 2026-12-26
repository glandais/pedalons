// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'roll_call_mark.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RollCallMark {

/// User ID (TSID)
 String get userId;/// Whether the person is there
 bool get present;
/// Create a copy of RollCallMark
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RollCallMarkCopyWith<RollCallMark> get copyWith => _$RollCallMarkCopyWithImpl<RollCallMark>(this as RollCallMark, _$identity);

  /// Serializes this RollCallMark to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RollCallMark;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RollCallMark&&(identical(other.userId, _this.userId) || other.userId == _this.userId)&&(identical(other.present, _this.present) || other.present == _this.present));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RollCallMark;
  return Object.hash(runtimeType,_this.userId,_this.present);
}

@override
String toString() {
  final _this = this as RollCallMark;
  return 'RollCallMark(userId: ${_this.userId}, present: ${_this.present})';
}


}

/// @nodoc
abstract mixin class $RollCallMarkCopyWith<$Res>  {
  factory $RollCallMarkCopyWith(RollCallMark value, $Res Function(RollCallMark) _then) = _$RollCallMarkCopyWithImpl;
@useResult
$Res call({
 String userId, bool present
});




}
/// @nodoc
class _$RollCallMarkCopyWithImpl<$Res>
    implements $RollCallMarkCopyWith<$Res> {
  _$RollCallMarkCopyWithImpl(this._self, this._then);

  final RollCallMark _self;
  final $Res Function(RollCallMark) _then;

/// Create a copy of RollCallMark
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? userId = null,Object? present = null,}) {
  return _then(RollCallMark(
userId: null == userId ? _self.userId : userId // ignore: cast_nullable_to_non_nullable
as String,present: null == present ? _self.present : present // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [RollCallMark].
extension RollCallMarkPatterns on RollCallMark {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RollCallMark value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RollCallMark() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RollCallMark value)  $default,){
final _that = this;
switch (_that) {
case _RollCallMark():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RollCallMark value)?  $default,){
final _that = this;
switch (_that) {
case _RollCallMark() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String userId,  bool present)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RollCallMark() when $default != null:
return $default(_that.userId,_that.present);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String userId,  bool present)  $default,) {final _that = this;
switch (_that) {
case _RollCallMark():
return $default(_that.userId,_that.present);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String userId,  bool present)?  $default,) {final _that = this;
switch (_that) {
case _RollCallMark() when $default != null:
return $default(_that.userId,_that.present);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RollCallMark implements RollCallMark {
  const _RollCallMark({required this.userId, required this.present});
  factory _RollCallMark.fromJson(Map<String, dynamic> json) => _$RollCallMarkFromJson(json);

/// User ID (TSID)
@override final  String userId;
/// Whether the person is there
@override final  bool present;

/// Create a copy of RollCallMark
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RollCallMarkCopyWith<_RollCallMark> get copyWith => __$RollCallMarkCopyWithImpl<_RollCallMark>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RollCallMarkToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RollCallMark&&(identical(other.userId, userId) || other.userId == userId)&&(identical(other.present, present) || other.present == present));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,userId,present);
}

@override
String toString() {
    return 'RollCallMark(userId: $userId, present: $present)';
}


}

/// @nodoc
abstract mixin class _$RollCallMarkCopyWith<$Res> implements $RollCallMarkCopyWith<$Res> {
  factory _$RollCallMarkCopyWith(_RollCallMark value, $Res Function(_RollCallMark) _then) = __$RollCallMarkCopyWithImpl;
@override @useResult
$Res call({
 String userId, bool present
});




}
/// @nodoc
class __$RollCallMarkCopyWithImpl<$Res>
    implements _$RollCallMarkCopyWith<$Res> {
  __$RollCallMarkCopyWithImpl(this._self, this._then);

  final _RollCallMark _self;
  final $Res Function(_RollCallMark) _then;

/// Create a copy of RollCallMark
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? userId = null,Object? present = null,}) {
  return _then(_RollCallMark(
userId: null == userId ? _self.userId : userId // ignore: cast_nullable_to_non_nullable
as String,present: null == present ? _self.present : present // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
