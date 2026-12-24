// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_message_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideMessageRequest {

/// Plain text; line breaks and runs of spaces are flattened to one space
 String get message;/// ID (TSID) of the one group to write to; absent for every group
 String? get groupId;
/// Create a copy of RideMessageRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideMessageRequestCopyWith<RideMessageRequest> get copyWith => _$RideMessageRequestCopyWithImpl<RideMessageRequest>(this as RideMessageRequest, _$identity);

  /// Serializes this RideMessageRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideMessageRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideMessageRequest&&(identical(other.message, _this.message) || other.message == _this.message)&&(identical(other.groupId, _this.groupId) || other.groupId == _this.groupId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideMessageRequest;
  return Object.hash(runtimeType,_this.message,_this.groupId);
}

@override
String toString() {
  final _this = this as RideMessageRequest;
  return 'RideMessageRequest(message: ${_this.message}, groupId: ${_this.groupId})';
}


}

/// @nodoc
abstract mixin class $RideMessageRequestCopyWith<$Res>  {
  factory $RideMessageRequestCopyWith(RideMessageRequest value, $Res Function(RideMessageRequest) _then) = _$RideMessageRequestCopyWithImpl;
@useResult
$Res call({
 String message, String? groupId
});




}
/// @nodoc
class _$RideMessageRequestCopyWithImpl<$Res>
    implements $RideMessageRequestCopyWith<$Res> {
  _$RideMessageRequestCopyWithImpl(this._self, this._then);

  final RideMessageRequest _self;
  final $Res Function(RideMessageRequest) _then;

/// Create a copy of RideMessageRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? message = null,Object? groupId = freezed,}) {
  return _then(RideMessageRequest(
message: null == message ? _self.message : message // ignore: cast_nullable_to_non_nullable
as String,groupId: freezed == groupId ? _self.groupId : groupId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [RideMessageRequest].
extension RideMessageRequestPatterns on RideMessageRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideMessageRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideMessageRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideMessageRequest value)  $default,){
final _that = this;
switch (_that) {
case _RideMessageRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideMessageRequest value)?  $default,){
final _that = this;
switch (_that) {
case _RideMessageRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String message,  String? groupId)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideMessageRequest() when $default != null:
return $default(_that.message,_that.groupId);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String message,  String? groupId)  $default,) {final _that = this;
switch (_that) {
case _RideMessageRequest():
return $default(_that.message,_that.groupId);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String message,  String? groupId)?  $default,) {final _that = this;
switch (_that) {
case _RideMessageRequest() when $default != null:
return $default(_that.message,_that.groupId);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideMessageRequest implements RideMessageRequest {
  const _RideMessageRequest({required this.message, this.groupId});
  factory _RideMessageRequest.fromJson(Map<String, dynamic> json) => _$RideMessageRequestFromJson(json);

/// Plain text; line breaks and runs of spaces are flattened to one space
@override final  String message;
/// ID (TSID) of the one group to write to; absent for every group
@override final  String? groupId;

/// Create a copy of RideMessageRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideMessageRequestCopyWith<_RideMessageRequest> get copyWith => __$RideMessageRequestCopyWithImpl<_RideMessageRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideMessageRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideMessageRequest&&(identical(other.message, message) || other.message == message)&&(identical(other.groupId, groupId) || other.groupId == groupId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,message,groupId);
}

@override
String toString() {
    return 'RideMessageRequest(message: $message, groupId: $groupId)';
}


}

/// @nodoc
abstract mixin class _$RideMessageRequestCopyWith<$Res> implements $RideMessageRequestCopyWith<$Res> {
  factory _$RideMessageRequestCopyWith(_RideMessageRequest value, $Res Function(_RideMessageRequest) _then) = __$RideMessageRequestCopyWithImpl;
@override @useResult
$Res call({
 String message, String? groupId
});




}
/// @nodoc
class __$RideMessageRequestCopyWithImpl<$Res>
    implements _$RideMessageRequestCopyWith<$Res> {
  __$RideMessageRequestCopyWithImpl(this._self, this._then);

  final _RideMessageRequest _self;
  final $Res Function(_RideMessageRequest) _then;

/// Create a copy of RideMessageRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? message = null,Object? groupId = freezed,}) {
  return _then(_RideMessageRequest(
message: null == message ? _self.message : message // ignore: cast_nullable_to_non_nullable
as String,groupId: freezed == groupId ? _self.groupId : groupId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
