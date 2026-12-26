// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_conversation_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideConversationRequest {

/// ID (TSID) of a group, for its channel; null for the ride
 String? get groupId;
/// Create a copy of RideConversationRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideConversationRequestCopyWith<RideConversationRequest> get copyWith => _$RideConversationRequestCopyWithImpl<RideConversationRequest>(this as RideConversationRequest, _$identity);

  /// Serializes this RideConversationRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideConversationRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideConversationRequest&&(identical(other.groupId, _this.groupId) || other.groupId == _this.groupId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideConversationRequest;
  return Object.hash(runtimeType,_this.groupId);
}

@override
String toString() {
  final _this = this as RideConversationRequest;
  return 'RideConversationRequest(groupId: ${_this.groupId})';
}


}

/// @nodoc
abstract mixin class $RideConversationRequestCopyWith<$Res>  {
  factory $RideConversationRequestCopyWith(RideConversationRequest value, $Res Function(RideConversationRequest) _then) = _$RideConversationRequestCopyWithImpl;
@useResult
$Res call({
 String? groupId
});




}
/// @nodoc
class _$RideConversationRequestCopyWithImpl<$Res>
    implements $RideConversationRequestCopyWith<$Res> {
  _$RideConversationRequestCopyWithImpl(this._self, this._then);

  final RideConversationRequest _self;
  final $Res Function(RideConversationRequest) _then;

/// Create a copy of RideConversationRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? groupId = freezed,}) {
  return _then(RideConversationRequest(
groupId: freezed == groupId ? _self.groupId : groupId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [RideConversationRequest].
extension RideConversationRequestPatterns on RideConversationRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideConversationRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideConversationRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideConversationRequest value)  $default,){
final _that = this;
switch (_that) {
case _RideConversationRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideConversationRequest value)?  $default,){
final _that = this;
switch (_that) {
case _RideConversationRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String? groupId)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideConversationRequest() when $default != null:
return $default(_that.groupId);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String? groupId)  $default,) {final _that = this;
switch (_that) {
case _RideConversationRequest():
return $default(_that.groupId);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String? groupId)?  $default,) {final _that = this;
switch (_that) {
case _RideConversationRequest() when $default != null:
return $default(_that.groupId);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideConversationRequest implements RideConversationRequest {
  const _RideConversationRequest({this.groupId});
  factory _RideConversationRequest.fromJson(Map<String, dynamic> json) => _$RideConversationRequestFromJson(json);

/// ID (TSID) of a group, for its channel; null for the ride
@override final  String? groupId;

/// Create a copy of RideConversationRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideConversationRequestCopyWith<_RideConversationRequest> get copyWith => __$RideConversationRequestCopyWithImpl<_RideConversationRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideConversationRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideConversationRequest&&(identical(other.groupId, groupId) || other.groupId == groupId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,groupId);
}

@override
String toString() {
    return 'RideConversationRequest(groupId: $groupId)';
}


}

/// @nodoc
abstract mixin class _$RideConversationRequestCopyWith<$Res> implements $RideConversationRequestCopyWith<$Res> {
  factory _$RideConversationRequestCopyWith(_RideConversationRequest value, $Res Function(_RideConversationRequest) _then) = __$RideConversationRequestCopyWithImpl;
@override @useResult
$Res call({
 String? groupId
});




}
/// @nodoc
class __$RideConversationRequestCopyWithImpl<$Res>
    implements _$RideConversationRequestCopyWith<$Res> {
  __$RideConversationRequestCopyWithImpl(this._self, this._then);

  final _RideConversationRequest _self;
  final $Res Function(_RideConversationRequest) _then;

/// Create a copy of RideConversationRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? groupId = freezed,}) {
  return _then(_RideConversationRequest(
groupId: freezed == groupId ? _self.groupId : groupId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
