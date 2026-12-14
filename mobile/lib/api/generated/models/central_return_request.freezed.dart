// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'central_return_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$CentralReturnRequest {

/// alias:<id>, the client_id of the sign-in request
 String get clientId;/// A path on that site
 String? get next;
/// Create a copy of CentralReturnRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$CentralReturnRequestCopyWith<CentralReturnRequest> get copyWith => _$CentralReturnRequestCopyWithImpl<CentralReturnRequest>(this as CentralReturnRequest, _$identity);

  /// Serializes this CentralReturnRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as CentralReturnRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is CentralReturnRequest&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId)&&(identical(other.next, _this.next) || other.next == _this.next));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as CentralReturnRequest;
  return Object.hash(runtimeType,_this.clientId,_this.next);
}

@override
String toString() {
  final _this = this as CentralReturnRequest;
  return 'CentralReturnRequest(clientId: ${_this.clientId}, next: ${_this.next})';
}


}

/// @nodoc
abstract mixin class $CentralReturnRequestCopyWith<$Res>  {
  factory $CentralReturnRequestCopyWith(CentralReturnRequest value, $Res Function(CentralReturnRequest) _then) = _$CentralReturnRequestCopyWithImpl;
@useResult
$Res call({
 String clientId, String? next
});




}
/// @nodoc
class _$CentralReturnRequestCopyWithImpl<$Res>
    implements $CentralReturnRequestCopyWith<$Res> {
  _$CentralReturnRequestCopyWithImpl(this._self, this._then);

  final CentralReturnRequest _self;
  final $Res Function(CentralReturnRequest) _then;

/// Create a copy of CentralReturnRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? clientId = null,Object? next = freezed,}) {
  return _then(CentralReturnRequest(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,next: freezed == next ? _self.next : next // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [CentralReturnRequest].
extension CentralReturnRequestPatterns on CentralReturnRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _CentralReturnRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _CentralReturnRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _CentralReturnRequest value)  $default,){
final _that = this;
switch (_that) {
case _CentralReturnRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _CentralReturnRequest value)?  $default,){
final _that = this;
switch (_that) {
case _CentralReturnRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String clientId,  String? next)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _CentralReturnRequest() when $default != null:
return $default(_that.clientId,_that.next);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String clientId,  String? next)  $default,) {final _that = this;
switch (_that) {
case _CentralReturnRequest():
return $default(_that.clientId,_that.next);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String clientId,  String? next)?  $default,) {final _that = this;
switch (_that) {
case _CentralReturnRequest() when $default != null:
return $default(_that.clientId,_that.next);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _CentralReturnRequest implements CentralReturnRequest {
  const _CentralReturnRequest({required this.clientId, this.next});
  factory _CentralReturnRequest.fromJson(Map<String, dynamic> json) => _$CentralReturnRequestFromJson(json);

/// alias:<id>, the client_id of the sign-in request
@override final  String clientId;
/// A path on that site
@override final  String? next;

/// Create a copy of CentralReturnRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$CentralReturnRequestCopyWith<_CentralReturnRequest> get copyWith => __$CentralReturnRequestCopyWithImpl<_CentralReturnRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$CentralReturnRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _CentralReturnRequest&&(identical(other.clientId, clientId) || other.clientId == clientId)&&(identical(other.next, next) || other.next == next));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,clientId,next);
}

@override
String toString() {
    return 'CentralReturnRequest(clientId: $clientId, next: $next)';
}


}

/// @nodoc
abstract mixin class _$CentralReturnRequestCopyWith<$Res> implements $CentralReturnRequestCopyWith<$Res> {
  factory _$CentralReturnRequestCopyWith(_CentralReturnRequest value, $Res Function(_CentralReturnRequest) _then) = __$CentralReturnRequestCopyWithImpl;
@override @useResult
$Res call({
 String clientId, String? next
});




}
/// @nodoc
class __$CentralReturnRequestCopyWithImpl<$Res>
    implements _$CentralReturnRequestCopyWith<$Res> {
  __$CentralReturnRequestCopyWithImpl(this._self, this._then);

  final _CentralReturnRequest _self;
  final $Res Function(_CentralReturnRequest) _then;

/// Create a copy of CentralReturnRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? clientId = null,Object? next = freezed,}) {
  return _then(_CentralReturnRequest(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,next: freezed == next ? _self.next : next // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
