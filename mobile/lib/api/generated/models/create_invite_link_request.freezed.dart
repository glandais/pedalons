// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'create_invite_link_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$CreateInviteLinkRequest {

/// How many days the link stays usable, from now
 int get validityDays;
/// Create a copy of CreateInviteLinkRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$CreateInviteLinkRequestCopyWith<CreateInviteLinkRequest> get copyWith => _$CreateInviteLinkRequestCopyWithImpl<CreateInviteLinkRequest>(this as CreateInviteLinkRequest, _$identity);

  /// Serializes this CreateInviteLinkRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as CreateInviteLinkRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is CreateInviteLinkRequest&&(identical(other.validityDays, _this.validityDays) || other.validityDays == _this.validityDays));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as CreateInviteLinkRequest;
  return Object.hash(runtimeType,_this.validityDays);
}

@override
String toString() {
  final _this = this as CreateInviteLinkRequest;
  return 'CreateInviteLinkRequest(validityDays: ${_this.validityDays})';
}


}

/// @nodoc
abstract mixin class $CreateInviteLinkRequestCopyWith<$Res>  {
  factory $CreateInviteLinkRequestCopyWith(CreateInviteLinkRequest value, $Res Function(CreateInviteLinkRequest) _then) = _$CreateInviteLinkRequestCopyWithImpl;
@useResult
$Res call({
 int validityDays
});




}
/// @nodoc
class _$CreateInviteLinkRequestCopyWithImpl<$Res>
    implements $CreateInviteLinkRequestCopyWith<$Res> {
  _$CreateInviteLinkRequestCopyWithImpl(this._self, this._then);

  final CreateInviteLinkRequest _self;
  final $Res Function(CreateInviteLinkRequest) _then;

/// Create a copy of CreateInviteLinkRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? validityDays = null,}) {
  return _then(CreateInviteLinkRequest(
validityDays: null == validityDays ? _self.validityDays : validityDays // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [CreateInviteLinkRequest].
extension CreateInviteLinkRequestPatterns on CreateInviteLinkRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _CreateInviteLinkRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _CreateInviteLinkRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _CreateInviteLinkRequest value)  $default,){
final _that = this;
switch (_that) {
case _CreateInviteLinkRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _CreateInviteLinkRequest value)?  $default,){
final _that = this;
switch (_that) {
case _CreateInviteLinkRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( int validityDays)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _CreateInviteLinkRequest() when $default != null:
return $default(_that.validityDays);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( int validityDays)  $default,) {final _that = this;
switch (_that) {
case _CreateInviteLinkRequest():
return $default(_that.validityDays);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( int validityDays)?  $default,) {final _that = this;
switch (_that) {
case _CreateInviteLinkRequest() when $default != null:
return $default(_that.validityDays);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _CreateInviteLinkRequest implements CreateInviteLinkRequest {
  const _CreateInviteLinkRequest({required this.validityDays});
  factory _CreateInviteLinkRequest.fromJson(Map<String, dynamic> json) => _$CreateInviteLinkRequestFromJson(json);

/// How many days the link stays usable, from now
@override final  int validityDays;

/// Create a copy of CreateInviteLinkRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$CreateInviteLinkRequestCopyWith<_CreateInviteLinkRequest> get copyWith => __$CreateInviteLinkRequestCopyWithImpl<_CreateInviteLinkRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$CreateInviteLinkRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _CreateInviteLinkRequest&&(identical(other.validityDays, validityDays) || other.validityDays == validityDays));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,validityDays);
}

@override
String toString() {
    return 'CreateInviteLinkRequest(validityDays: $validityDays)';
}


}

/// @nodoc
abstract mixin class _$CreateInviteLinkRequestCopyWith<$Res> implements $CreateInviteLinkRequestCopyWith<$Res> {
  factory _$CreateInviteLinkRequestCopyWith(_CreateInviteLinkRequest value, $Res Function(_CreateInviteLinkRequest) _then) = __$CreateInviteLinkRequestCopyWithImpl;
@override @useResult
$Res call({
 int validityDays
});




}
/// @nodoc
class __$CreateInviteLinkRequestCopyWithImpl<$Res>
    implements _$CreateInviteLinkRequestCopyWith<$Res> {
  __$CreateInviteLinkRequestCopyWithImpl(this._self, this._then);

  final _CreateInviteLinkRequest _self;
  final $Res Function(_CreateInviteLinkRequest) _then;

/// Create a copy of CreateInviteLinkRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? validityDays = null,}) {
  return _then(_CreateInviteLinkRequest(
validityDays: null == validityDays ? _self.validityDays : validityDays // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
