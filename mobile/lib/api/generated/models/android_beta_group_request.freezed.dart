// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'android_beta_group_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$AndroidBetaGroupRequest {

 bool get added;
/// Create a copy of AndroidBetaGroupRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$AndroidBetaGroupRequestCopyWith<AndroidBetaGroupRequest> get copyWith => _$AndroidBetaGroupRequestCopyWithImpl<AndroidBetaGroupRequest>(this as AndroidBetaGroupRequest, _$identity);

  /// Serializes this AndroidBetaGroupRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as AndroidBetaGroupRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AndroidBetaGroupRequest&&(identical(other.added, _this.added) || other.added == _this.added));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as AndroidBetaGroupRequest;
  return Object.hash(runtimeType,_this.added);
}

@override
String toString() {
  final _this = this as AndroidBetaGroupRequest;
  return 'AndroidBetaGroupRequest(added: ${_this.added})';
}


}

/// @nodoc
abstract mixin class $AndroidBetaGroupRequestCopyWith<$Res>  {
  factory $AndroidBetaGroupRequestCopyWith(AndroidBetaGroupRequest value, $Res Function(AndroidBetaGroupRequest) _then) = _$AndroidBetaGroupRequestCopyWithImpl;
@useResult
$Res call({
 bool added
});




}
/// @nodoc
class _$AndroidBetaGroupRequestCopyWithImpl<$Res>
    implements $AndroidBetaGroupRequestCopyWith<$Res> {
  _$AndroidBetaGroupRequestCopyWithImpl(this._self, this._then);

  final AndroidBetaGroupRequest _self;
  final $Res Function(AndroidBetaGroupRequest) _then;

/// Create a copy of AndroidBetaGroupRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? added = null,}) {
  return _then(AndroidBetaGroupRequest(
added: null == added ? _self.added : added // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [AndroidBetaGroupRequest].
extension AndroidBetaGroupRequestPatterns on AndroidBetaGroupRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _AndroidBetaGroupRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _AndroidBetaGroupRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _AndroidBetaGroupRequest value)  $default,){
final _that = this;
switch (_that) {
case _AndroidBetaGroupRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _AndroidBetaGroupRequest value)?  $default,){
final _that = this;
switch (_that) {
case _AndroidBetaGroupRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool added)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _AndroidBetaGroupRequest() when $default != null:
return $default(_that.added);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool added)  $default,) {final _that = this;
switch (_that) {
case _AndroidBetaGroupRequest():
return $default(_that.added);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool added)?  $default,) {final _that = this;
switch (_that) {
case _AndroidBetaGroupRequest() when $default != null:
return $default(_that.added);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _AndroidBetaGroupRequest implements AndroidBetaGroupRequest {
  const _AndroidBetaGroupRequest({required this.added});
  factory _AndroidBetaGroupRequest.fromJson(Map<String, dynamic> json) => _$AndroidBetaGroupRequestFromJson(json);

@override final  bool added;

/// Create a copy of AndroidBetaGroupRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$AndroidBetaGroupRequestCopyWith<_AndroidBetaGroupRequest> get copyWith => __$AndroidBetaGroupRequestCopyWithImpl<_AndroidBetaGroupRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$AndroidBetaGroupRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _AndroidBetaGroupRequest&&(identical(other.added, added) || other.added == added));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,added);
}

@override
String toString() {
    return 'AndroidBetaGroupRequest(added: $added)';
}


}

/// @nodoc
abstract mixin class _$AndroidBetaGroupRequestCopyWith<$Res> implements $AndroidBetaGroupRequestCopyWith<$Res> {
  factory _$AndroidBetaGroupRequestCopyWith(_AndroidBetaGroupRequest value, $Res Function(_AndroidBetaGroupRequest) _then) = __$AndroidBetaGroupRequestCopyWithImpl;
@override @useResult
$Res call({
 bool added
});




}
/// @nodoc
class __$AndroidBetaGroupRequestCopyWithImpl<$Res>
    implements _$AndroidBetaGroupRequestCopyWith<$Res> {
  __$AndroidBetaGroupRequestCopyWithImpl(this._self, this._then);

  final _AndroidBetaGroupRequest _self;
  final $Res Function(_AndroidBetaGroupRequest) _then;

/// Create a copy of AndroidBetaGroupRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? added = null,}) {
  return _then(_AndroidBetaGroupRequest(
added: null == added ? _self.added : added // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
