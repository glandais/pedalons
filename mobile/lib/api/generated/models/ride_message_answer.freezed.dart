// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_message_answer.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideMessageAnswer {

/// How many people it was written to, the sender left out
 int get recipientCount;
/// Create a copy of RideMessageAnswer
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideMessageAnswerCopyWith<RideMessageAnswer> get copyWith => _$RideMessageAnswerCopyWithImpl<RideMessageAnswer>(this as RideMessageAnswer, _$identity);

  /// Serializes this RideMessageAnswer to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideMessageAnswer;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideMessageAnswer&&(identical(other.recipientCount, _this.recipientCount) || other.recipientCount == _this.recipientCount));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideMessageAnswer;
  return Object.hash(runtimeType,_this.recipientCount);
}

@override
String toString() {
  final _this = this as RideMessageAnswer;
  return 'RideMessageAnswer(recipientCount: ${_this.recipientCount})';
}


}

/// @nodoc
abstract mixin class $RideMessageAnswerCopyWith<$Res>  {
  factory $RideMessageAnswerCopyWith(RideMessageAnswer value, $Res Function(RideMessageAnswer) _then) = _$RideMessageAnswerCopyWithImpl;
@useResult
$Res call({
 int recipientCount
});




}
/// @nodoc
class _$RideMessageAnswerCopyWithImpl<$Res>
    implements $RideMessageAnswerCopyWith<$Res> {
  _$RideMessageAnswerCopyWithImpl(this._self, this._then);

  final RideMessageAnswer _self;
  final $Res Function(RideMessageAnswer) _then;

/// Create a copy of RideMessageAnswer
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? recipientCount = null,}) {
  return _then(RideMessageAnswer(
recipientCount: null == recipientCount ? _self.recipientCount : recipientCount // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [RideMessageAnswer].
extension RideMessageAnswerPatterns on RideMessageAnswer {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideMessageAnswer value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideMessageAnswer() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideMessageAnswer value)  $default,){
final _that = this;
switch (_that) {
case _RideMessageAnswer():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideMessageAnswer value)?  $default,){
final _that = this;
switch (_that) {
case _RideMessageAnswer() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( int recipientCount)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideMessageAnswer() when $default != null:
return $default(_that.recipientCount);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( int recipientCount)  $default,) {final _that = this;
switch (_that) {
case _RideMessageAnswer():
return $default(_that.recipientCount);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( int recipientCount)?  $default,) {final _that = this;
switch (_that) {
case _RideMessageAnswer() when $default != null:
return $default(_that.recipientCount);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideMessageAnswer implements RideMessageAnswer {
  const _RideMessageAnswer({required this.recipientCount});
  factory _RideMessageAnswer.fromJson(Map<String, dynamic> json) => _$RideMessageAnswerFromJson(json);

/// How many people it was written to, the sender left out
@override final  int recipientCount;

/// Create a copy of RideMessageAnswer
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideMessageAnswerCopyWith<_RideMessageAnswer> get copyWith => __$RideMessageAnswerCopyWithImpl<_RideMessageAnswer>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideMessageAnswerToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideMessageAnswer&&(identical(other.recipientCount, recipientCount) || other.recipientCount == recipientCount));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,recipientCount);
}

@override
String toString() {
    return 'RideMessageAnswer(recipientCount: $recipientCount)';
}


}

/// @nodoc
abstract mixin class _$RideMessageAnswerCopyWith<$Res> implements $RideMessageAnswerCopyWith<$Res> {
  factory _$RideMessageAnswerCopyWith(_RideMessageAnswer value, $Res Function(_RideMessageAnswer) _then) = __$RideMessageAnswerCopyWithImpl;
@override @useResult
$Res call({
 int recipientCount
});




}
/// @nodoc
class __$RideMessageAnswerCopyWithImpl<$Res>
    implements _$RideMessageAnswerCopyWith<$Res> {
  __$RideMessageAnswerCopyWithImpl(this._self, this._then);

  final _RideMessageAnswer _self;
  final $Res Function(_RideMessageAnswer) _then;

/// Create a copy of RideMessageAnswer
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? recipientCount = null,}) {
  return _then(_RideMessageAnswer(
recipientCount: null == recipientCount ? _self.recipientCount : recipientCount // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
