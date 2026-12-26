// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'conversation_notifications_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ConversationNotificationsRequest {

/// ALL, MENTIONS (answers to one's own messages) or NONE; null for the default
 String? get level;/// Pause every push until then; null for no pause
 String? get mutedUntil;
/// Create a copy of ConversationNotificationsRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ConversationNotificationsRequestCopyWith<ConversationNotificationsRequest> get copyWith => _$ConversationNotificationsRequestCopyWithImpl<ConversationNotificationsRequest>(this as ConversationNotificationsRequest, _$identity);

  /// Serializes this ConversationNotificationsRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ConversationNotificationsRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ConversationNotificationsRequest&&(identical(other.level, _this.level) || other.level == _this.level)&&(identical(other.mutedUntil, _this.mutedUntil) || other.mutedUntil == _this.mutedUntil));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ConversationNotificationsRequest;
  return Object.hash(runtimeType,_this.level,_this.mutedUntil);
}

@override
String toString() {
  final _this = this as ConversationNotificationsRequest;
  return 'ConversationNotificationsRequest(level: ${_this.level}, mutedUntil: ${_this.mutedUntil})';
}


}

/// @nodoc
abstract mixin class $ConversationNotificationsRequestCopyWith<$Res>  {
  factory $ConversationNotificationsRequestCopyWith(ConversationNotificationsRequest value, $Res Function(ConversationNotificationsRequest) _then) = _$ConversationNotificationsRequestCopyWithImpl;
@useResult
$Res call({
 String? level, String? mutedUntil
});




}
/// @nodoc
class _$ConversationNotificationsRequestCopyWithImpl<$Res>
    implements $ConversationNotificationsRequestCopyWith<$Res> {
  _$ConversationNotificationsRequestCopyWithImpl(this._self, this._then);

  final ConversationNotificationsRequest _self;
  final $Res Function(ConversationNotificationsRequest) _then;

/// Create a copy of ConversationNotificationsRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? level = freezed,Object? mutedUntil = freezed,}) {
  return _then(ConversationNotificationsRequest(
level: freezed == level ? _self.level : level // ignore: cast_nullable_to_non_nullable
as String?,mutedUntil: freezed == mutedUntil ? _self.mutedUntil : mutedUntil // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [ConversationNotificationsRequest].
extension ConversationNotificationsRequestPatterns on ConversationNotificationsRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ConversationNotificationsRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ConversationNotificationsRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ConversationNotificationsRequest value)  $default,){
final _that = this;
switch (_that) {
case _ConversationNotificationsRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ConversationNotificationsRequest value)?  $default,){
final _that = this;
switch (_that) {
case _ConversationNotificationsRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String? level,  String? mutedUntil)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ConversationNotificationsRequest() when $default != null:
return $default(_that.level,_that.mutedUntil);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String? level,  String? mutedUntil)  $default,) {final _that = this;
switch (_that) {
case _ConversationNotificationsRequest():
return $default(_that.level,_that.mutedUntil);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String? level,  String? mutedUntil)?  $default,) {final _that = this;
switch (_that) {
case _ConversationNotificationsRequest() when $default != null:
return $default(_that.level,_that.mutedUntil);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ConversationNotificationsRequest implements ConversationNotificationsRequest {
  const _ConversationNotificationsRequest({this.level, this.mutedUntil});
  factory _ConversationNotificationsRequest.fromJson(Map<String, dynamic> json) => _$ConversationNotificationsRequestFromJson(json);

/// ALL, MENTIONS (answers to one's own messages) or NONE; null for the default
@override final  String? level;
/// Pause every push until then; null for no pause
@override final  String? mutedUntil;

/// Create a copy of ConversationNotificationsRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ConversationNotificationsRequestCopyWith<_ConversationNotificationsRequest> get copyWith => __$ConversationNotificationsRequestCopyWithImpl<_ConversationNotificationsRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ConversationNotificationsRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ConversationNotificationsRequest&&(identical(other.level, level) || other.level == level)&&(identical(other.mutedUntil, mutedUntil) || other.mutedUntil == mutedUntil));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,level,mutedUntil);
}

@override
String toString() {
    return 'ConversationNotificationsRequest(level: $level, mutedUntil: $mutedUntil)';
}


}

/// @nodoc
abstract mixin class _$ConversationNotificationsRequestCopyWith<$Res> implements $ConversationNotificationsRequestCopyWith<$Res> {
  factory _$ConversationNotificationsRequestCopyWith(_ConversationNotificationsRequest value, $Res Function(_ConversationNotificationsRequest) _then) = __$ConversationNotificationsRequestCopyWithImpl;
@override @useResult
$Res call({
 String? level, String? mutedUntil
});




}
/// @nodoc
class __$ConversationNotificationsRequestCopyWithImpl<$Res>
    implements _$ConversationNotificationsRequestCopyWith<$Res> {
  __$ConversationNotificationsRequestCopyWithImpl(this._self, this._then);

  final _ConversationNotificationsRequest _self;
  final $Res Function(_ConversationNotificationsRequest) _then;

/// Create a copy of ConversationNotificationsRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? level = freezed,Object? mutedUntil = freezed,}) {
  return _then(_ConversationNotificationsRequest(
level: freezed == level ? _self.level : level // ignore: cast_nullable_to_non_nullable
as String?,mutedUntil: freezed == mutedUntil ? _self.mutedUntil : mutedUntil // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
