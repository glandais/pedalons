// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'conversation_state_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ConversationStateRequest {

/// Whether it takes messages
 bool get open;
/// Create a copy of ConversationStateRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ConversationStateRequestCopyWith<ConversationStateRequest> get copyWith => _$ConversationStateRequestCopyWithImpl<ConversationStateRequest>(this as ConversationStateRequest, _$identity);

  /// Serializes this ConversationStateRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ConversationStateRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ConversationStateRequest&&(identical(other.open, _this.open) || other.open == _this.open));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ConversationStateRequest;
  return Object.hash(runtimeType,_this.open);
}

@override
String toString() {
  final _this = this as ConversationStateRequest;
  return 'ConversationStateRequest(open: ${_this.open})';
}


}

/// @nodoc
abstract mixin class $ConversationStateRequestCopyWith<$Res>  {
  factory $ConversationStateRequestCopyWith(ConversationStateRequest value, $Res Function(ConversationStateRequest) _then) = _$ConversationStateRequestCopyWithImpl;
@useResult
$Res call({
 bool open
});




}
/// @nodoc
class _$ConversationStateRequestCopyWithImpl<$Res>
    implements $ConversationStateRequestCopyWith<$Res> {
  _$ConversationStateRequestCopyWithImpl(this._self, this._then);

  final ConversationStateRequest _self;
  final $Res Function(ConversationStateRequest) _then;

/// Create a copy of ConversationStateRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? open = null,}) {
  return _then(ConversationStateRequest(
open: null == open ? _self.open : open // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [ConversationStateRequest].
extension ConversationStateRequestPatterns on ConversationStateRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ConversationStateRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ConversationStateRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ConversationStateRequest value)  $default,){
final _that = this;
switch (_that) {
case _ConversationStateRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ConversationStateRequest value)?  $default,){
final _that = this;
switch (_that) {
case _ConversationStateRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool open)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ConversationStateRequest() when $default != null:
return $default(_that.open);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool open)  $default,) {final _that = this;
switch (_that) {
case _ConversationStateRequest():
return $default(_that.open);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool open)?  $default,) {final _that = this;
switch (_that) {
case _ConversationStateRequest() when $default != null:
return $default(_that.open);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ConversationStateRequest implements ConversationStateRequest {
  const _ConversationStateRequest({required this.open});
  factory _ConversationStateRequest.fromJson(Map<String, dynamic> json) => _$ConversationStateRequestFromJson(json);

/// Whether it takes messages
@override final  bool open;

/// Create a copy of ConversationStateRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ConversationStateRequestCopyWith<_ConversationStateRequest> get copyWith => __$ConversationStateRequestCopyWithImpl<_ConversationStateRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ConversationStateRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ConversationStateRequest&&(identical(other.open, open) || other.open == open));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,open);
}

@override
String toString() {
    return 'ConversationStateRequest(open: $open)';
}


}

/// @nodoc
abstract mixin class _$ConversationStateRequestCopyWith<$Res> implements $ConversationStateRequestCopyWith<$Res> {
  factory _$ConversationStateRequestCopyWith(_ConversationStateRequest value, $Res Function(_ConversationStateRequest) _then) = __$ConversationStateRequestCopyWithImpl;
@override @useResult
$Res call({
 bool open
});




}
/// @nodoc
class __$ConversationStateRequestCopyWithImpl<$Res>
    implements _$ConversationStateRequestCopyWith<$Res> {
  __$ConversationStateRequestCopyWithImpl(this._self, this._then);

  final _ConversationStateRequest _self;
  final $Res Function(_ConversationStateRequest) _then;

/// Create a copy of ConversationStateRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? open = null,}) {
  return _then(_ConversationStateRequest(
open: null == open ? _self.open : open // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
