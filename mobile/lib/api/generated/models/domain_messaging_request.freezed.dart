// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'domain_messaging_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$DomainMessagingRequest {

/// Whether every conversation of the site is closed
 bool get suspended;
/// Create a copy of DomainMessagingRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$DomainMessagingRequestCopyWith<DomainMessagingRequest> get copyWith => _$DomainMessagingRequestCopyWithImpl<DomainMessagingRequest>(this as DomainMessagingRequest, _$identity);

  /// Serializes this DomainMessagingRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as DomainMessagingRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is DomainMessagingRequest&&(identical(other.suspended, _this.suspended) || other.suspended == _this.suspended));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as DomainMessagingRequest;
  return Object.hash(runtimeType,_this.suspended);
}

@override
String toString() {
  final _this = this as DomainMessagingRequest;
  return 'DomainMessagingRequest(suspended: ${_this.suspended})';
}


}

/// @nodoc
abstract mixin class $DomainMessagingRequestCopyWith<$Res>  {
  factory $DomainMessagingRequestCopyWith(DomainMessagingRequest value, $Res Function(DomainMessagingRequest) _then) = _$DomainMessagingRequestCopyWithImpl;
@useResult
$Res call({
 bool suspended
});




}
/// @nodoc
class _$DomainMessagingRequestCopyWithImpl<$Res>
    implements $DomainMessagingRequestCopyWith<$Res> {
  _$DomainMessagingRequestCopyWithImpl(this._self, this._then);

  final DomainMessagingRequest _self;
  final $Res Function(DomainMessagingRequest) _then;

/// Create a copy of DomainMessagingRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? suspended = null,}) {
  return _then(DomainMessagingRequest(
suspended: null == suspended ? _self.suspended : suspended // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [DomainMessagingRequest].
extension DomainMessagingRequestPatterns on DomainMessagingRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _DomainMessagingRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _DomainMessagingRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _DomainMessagingRequest value)  $default,){
final _that = this;
switch (_that) {
case _DomainMessagingRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _DomainMessagingRequest value)?  $default,){
final _that = this;
switch (_that) {
case _DomainMessagingRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool suspended)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _DomainMessagingRequest() when $default != null:
return $default(_that.suspended);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool suspended)  $default,) {final _that = this;
switch (_that) {
case _DomainMessagingRequest():
return $default(_that.suspended);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool suspended)?  $default,) {final _that = this;
switch (_that) {
case _DomainMessagingRequest() when $default != null:
return $default(_that.suspended);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _DomainMessagingRequest implements DomainMessagingRequest {
  const _DomainMessagingRequest({required this.suspended});
  factory _DomainMessagingRequest.fromJson(Map<String, dynamic> json) => _$DomainMessagingRequestFromJson(json);

/// Whether every conversation of the site is closed
@override final  bool suspended;

/// Create a copy of DomainMessagingRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$DomainMessagingRequestCopyWith<_DomainMessagingRequest> get copyWith => __$DomainMessagingRequestCopyWithImpl<_DomainMessagingRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$DomainMessagingRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _DomainMessagingRequest&&(identical(other.suspended, suspended) || other.suspended == suspended));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,suspended);
}

@override
String toString() {
    return 'DomainMessagingRequest(suspended: $suspended)';
}


}

/// @nodoc
abstract mixin class _$DomainMessagingRequestCopyWith<$Res> implements $DomainMessagingRequestCopyWith<$Res> {
  factory _$DomainMessagingRequestCopyWith(_DomainMessagingRequest value, $Res Function(_DomainMessagingRequest) _then) = __$DomainMessagingRequestCopyWithImpl;
@override @useResult
$Res call({
 bool suspended
});




}
/// @nodoc
class __$DomainMessagingRequestCopyWithImpl<$Res>
    implements _$DomainMessagingRequestCopyWith<$Res> {
  __$DomainMessagingRequestCopyWithImpl(this._self, this._then);

  final _DomainMessagingRequest _self;
  final $Res Function(_DomainMessagingRequest) _then;

/// Create a copy of DomainMessagingRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? suspended = null,}) {
  return _then(_DomainMessagingRequest(
suspended: null == suspended ? _self.suspended : suspended // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
