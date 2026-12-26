// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'create_join_request_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$CreateJoinRequestRequest {

/// Optional free text for the team's administrators, up to 280 characters. Erased when the request is answered or withdrawn; a report of the request keeps its own copy
 String? get message;
/// Create a copy of CreateJoinRequestRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$CreateJoinRequestRequestCopyWith<CreateJoinRequestRequest> get copyWith => _$CreateJoinRequestRequestCopyWithImpl<CreateJoinRequestRequest>(this as CreateJoinRequestRequest, _$identity);

  /// Serializes this CreateJoinRequestRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as CreateJoinRequestRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is CreateJoinRequestRequest&&(identical(other.message, _this.message) || other.message == _this.message));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as CreateJoinRequestRequest;
  return Object.hash(runtimeType,_this.message);
}

@override
String toString() {
  final _this = this as CreateJoinRequestRequest;
  return 'CreateJoinRequestRequest(message: ${_this.message})';
}


}

/// @nodoc
abstract mixin class $CreateJoinRequestRequestCopyWith<$Res>  {
  factory $CreateJoinRequestRequestCopyWith(CreateJoinRequestRequest value, $Res Function(CreateJoinRequestRequest) _then) = _$CreateJoinRequestRequestCopyWithImpl;
@useResult
$Res call({
 String? message
});




}
/// @nodoc
class _$CreateJoinRequestRequestCopyWithImpl<$Res>
    implements $CreateJoinRequestRequestCopyWith<$Res> {
  _$CreateJoinRequestRequestCopyWithImpl(this._self, this._then);

  final CreateJoinRequestRequest _self;
  final $Res Function(CreateJoinRequestRequest) _then;

/// Create a copy of CreateJoinRequestRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? message = freezed,}) {
  return _then(CreateJoinRequestRequest(
message: freezed == message ? _self.message : message // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [CreateJoinRequestRequest].
extension CreateJoinRequestRequestPatterns on CreateJoinRequestRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _CreateJoinRequestRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _CreateJoinRequestRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _CreateJoinRequestRequest value)  $default,){
final _that = this;
switch (_that) {
case _CreateJoinRequestRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _CreateJoinRequestRequest value)?  $default,){
final _that = this;
switch (_that) {
case _CreateJoinRequestRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String? message)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _CreateJoinRequestRequest() when $default != null:
return $default(_that.message);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String? message)  $default,) {final _that = this;
switch (_that) {
case _CreateJoinRequestRequest():
return $default(_that.message);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String? message)?  $default,) {final _that = this;
switch (_that) {
case _CreateJoinRequestRequest() when $default != null:
return $default(_that.message);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _CreateJoinRequestRequest implements CreateJoinRequestRequest {
  const _CreateJoinRequestRequest({this.message});
  factory _CreateJoinRequestRequest.fromJson(Map<String, dynamic> json) => _$CreateJoinRequestRequestFromJson(json);

/// Optional free text for the team's administrators, up to 280 characters. Erased when the request is answered or withdrawn; a report of the request keeps its own copy
@override final  String? message;

/// Create a copy of CreateJoinRequestRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$CreateJoinRequestRequestCopyWith<_CreateJoinRequestRequest> get copyWith => __$CreateJoinRequestRequestCopyWithImpl<_CreateJoinRequestRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$CreateJoinRequestRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _CreateJoinRequestRequest&&(identical(other.message, message) || other.message == message));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,message);
}

@override
String toString() {
    return 'CreateJoinRequestRequest(message: $message)';
}


}

/// @nodoc
abstract mixin class _$CreateJoinRequestRequestCopyWith<$Res> implements $CreateJoinRequestRequestCopyWith<$Res> {
  factory _$CreateJoinRequestRequestCopyWith(_CreateJoinRequestRequest value, $Res Function(_CreateJoinRequestRequest) _then) = __$CreateJoinRequestRequestCopyWithImpl;
@override @useResult
$Res call({
 String? message
});




}
/// @nodoc
class __$CreateJoinRequestRequestCopyWithImpl<$Res>
    implements _$CreateJoinRequestRequestCopyWith<$Res> {
  __$CreateJoinRequestRequestCopyWithImpl(this._self, this._then);

  final _CreateJoinRequestRequest _self;
  final $Res Function(_CreateJoinRequestRequest) _then;

/// Create a copy of CreateJoinRequestRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? message = freezed,}) {
  return _then(_CreateJoinRequestRequest(
message: freezed == message ? _self.message : message // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
