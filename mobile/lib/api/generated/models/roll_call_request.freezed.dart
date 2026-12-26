// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'roll_call_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RollCallRequest {

/// At most 200, each person once
 List<RollCallMark> get marks;
/// Create a copy of RollCallRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RollCallRequestCopyWith<RollCallRequest> get copyWith => _$RollCallRequestCopyWithImpl<RollCallRequest>(this as RollCallRequest, _$identity);

  /// Serializes this RollCallRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RollCallRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RollCallRequest&&const DeepCollectionEquality().equals(other.marks, _this.marks));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RollCallRequest;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.marks));
}

@override
String toString() {
  final _this = this as RollCallRequest;
  return 'RollCallRequest(marks: ${_this.marks})';
}


}

/// @nodoc
abstract mixin class $RollCallRequestCopyWith<$Res>  {
  factory $RollCallRequestCopyWith(RollCallRequest value, $Res Function(RollCallRequest) _then) = _$RollCallRequestCopyWithImpl;
@useResult
$Res call({
 List<RollCallMark> marks
});




}
/// @nodoc
class _$RollCallRequestCopyWithImpl<$Res>
    implements $RollCallRequestCopyWith<$Res> {
  _$RollCallRequestCopyWithImpl(this._self, this._then);

  final RollCallRequest _self;
  final $Res Function(RollCallRequest) _then;

/// Create a copy of RollCallRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? marks = null,}) {
  return _then(RollCallRequest(
marks: null == marks ? _self.marks : marks // ignore: cast_nullable_to_non_nullable
as List<RollCallMark>,
  ));
}

}


/// Adds pattern-matching-related methods to [RollCallRequest].
extension RollCallRequestPatterns on RollCallRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RollCallRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RollCallRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RollCallRequest value)  $default,){
final _that = this;
switch (_that) {
case _RollCallRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RollCallRequest value)?  $default,){
final _that = this;
switch (_that) {
case _RollCallRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<RollCallMark> marks)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RollCallRequest() when $default != null:
return $default(_that.marks);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<RollCallMark> marks)  $default,) {final _that = this;
switch (_that) {
case _RollCallRequest():
return $default(_that.marks);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<RollCallMark> marks)?  $default,) {final _that = this;
switch (_that) {
case _RollCallRequest() when $default != null:
return $default(_that.marks);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RollCallRequest implements RollCallRequest {
  const _RollCallRequest({required  List<RollCallMark> marks}): _marks = marks;
  factory _RollCallRequest.fromJson(Map<String, dynamic> json) => _$RollCallRequestFromJson(json);

/// At most 200, each person once
 final  List<RollCallMark> _marks;
/// At most 200, each person once
@override List<RollCallMark> get marks {
  if (_marks is EqualUnmodifiableListView) return _marks;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_marks);
}


/// Create a copy of RollCallRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RollCallRequestCopyWith<_RollCallRequest> get copyWith => __$RollCallRequestCopyWithImpl<_RollCallRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RollCallRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RollCallRequest&&const DeepCollectionEquality().equals(other.marks, _marks));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_marks));
}

@override
String toString() {
    return 'RollCallRequest(marks: $marks)';
}


}

/// @nodoc
abstract mixin class _$RollCallRequestCopyWith<$Res> implements $RollCallRequestCopyWith<$Res> {
  factory _$RollCallRequestCopyWith(_RollCallRequest value, $Res Function(_RollCallRequest) _then) = __$RollCallRequestCopyWithImpl;
@override @useResult
$Res call({
 List<RollCallMark> marks
});




}
/// @nodoc
class __$RollCallRequestCopyWithImpl<$Res>
    implements _$RollCallRequestCopyWith<$Res> {
  __$RollCallRequestCopyWithImpl(this._self, this._then);

  final _RollCallRequest _self;
  final $Res Function(_RollCallRequest) _then;

/// Create a copy of RollCallRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? marks = null,}) {
  return _then(_RollCallRequest(
marks: null == marks ? _self._marks : marks // ignore: cast_nullable_to_non_nullable
as List<RollCallMark>,
  ));
}


}

// dart format on
