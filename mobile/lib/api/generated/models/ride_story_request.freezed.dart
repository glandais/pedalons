// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_story_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideStoryRequest {

/// Who came, in words, up to 120 characters
 String? get turnout;/// How the ride went, plain text, up to 2000 characters
 String? get text;/// The version of the text being replaced; omitted when none was seen. A mismatch is a 409 RIDE_STORY_CONFLICT.
 int? get expectedVersion;
/// Create a copy of RideStoryRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideStoryRequestCopyWith<RideStoryRequest> get copyWith => _$RideStoryRequestCopyWithImpl<RideStoryRequest>(this as RideStoryRequest, _$identity);

  /// Serializes this RideStoryRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideStoryRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideStoryRequest&&(identical(other.turnout, _this.turnout) || other.turnout == _this.turnout)&&(identical(other.text, _this.text) || other.text == _this.text)&&(identical(other.expectedVersion, _this.expectedVersion) || other.expectedVersion == _this.expectedVersion));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideStoryRequest;
  return Object.hash(runtimeType,_this.turnout,_this.text,_this.expectedVersion);
}

@override
String toString() {
  final _this = this as RideStoryRequest;
  return 'RideStoryRequest(turnout: ${_this.turnout}, text: ${_this.text}, expectedVersion: ${_this.expectedVersion})';
}


}

/// @nodoc
abstract mixin class $RideStoryRequestCopyWith<$Res>  {
  factory $RideStoryRequestCopyWith(RideStoryRequest value, $Res Function(RideStoryRequest) _then) = _$RideStoryRequestCopyWithImpl;
@useResult
$Res call({
 String? turnout, String? text, int? expectedVersion
});




}
/// @nodoc
class _$RideStoryRequestCopyWithImpl<$Res>
    implements $RideStoryRequestCopyWith<$Res> {
  _$RideStoryRequestCopyWithImpl(this._self, this._then);

  final RideStoryRequest _self;
  final $Res Function(RideStoryRequest) _then;

/// Create a copy of RideStoryRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? turnout = freezed,Object? text = freezed,Object? expectedVersion = freezed,}) {
  return _then(RideStoryRequest(
turnout: freezed == turnout ? _self.turnout : turnout // ignore: cast_nullable_to_non_nullable
as String?,text: freezed == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String?,expectedVersion: freezed == expectedVersion ? _self.expectedVersion : expectedVersion // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}

}


/// Adds pattern-matching-related methods to [RideStoryRequest].
extension RideStoryRequestPatterns on RideStoryRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideStoryRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideStoryRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideStoryRequest value)  $default,){
final _that = this;
switch (_that) {
case _RideStoryRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideStoryRequest value)?  $default,){
final _that = this;
switch (_that) {
case _RideStoryRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String? turnout,  String? text,  int? expectedVersion)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideStoryRequest() when $default != null:
return $default(_that.turnout,_that.text,_that.expectedVersion);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String? turnout,  String? text,  int? expectedVersion)  $default,) {final _that = this;
switch (_that) {
case _RideStoryRequest():
return $default(_that.turnout,_that.text,_that.expectedVersion);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String? turnout,  String? text,  int? expectedVersion)?  $default,) {final _that = this;
switch (_that) {
case _RideStoryRequest() when $default != null:
return $default(_that.turnout,_that.text,_that.expectedVersion);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideStoryRequest implements RideStoryRequest {
  const _RideStoryRequest({this.turnout, this.text, this.expectedVersion});
  factory _RideStoryRequest.fromJson(Map<String, dynamic> json) => _$RideStoryRequestFromJson(json);

/// Who came, in words, up to 120 characters
@override final  String? turnout;
/// How the ride went, plain text, up to 2000 characters
@override final  String? text;
/// The version of the text being replaced; omitted when none was seen. A mismatch is a 409 RIDE_STORY_CONFLICT.
@override final  int? expectedVersion;

/// Create a copy of RideStoryRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideStoryRequestCopyWith<_RideStoryRequest> get copyWith => __$RideStoryRequestCopyWithImpl<_RideStoryRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideStoryRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideStoryRequest&&(identical(other.turnout, turnout) || other.turnout == turnout)&&(identical(other.text, text) || other.text == text)&&(identical(other.expectedVersion, expectedVersion) || other.expectedVersion == expectedVersion));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,turnout,text,expectedVersion);
}

@override
String toString() {
    return 'RideStoryRequest(turnout: $turnout, text: $text, expectedVersion: $expectedVersion)';
}


}

/// @nodoc
abstract mixin class _$RideStoryRequestCopyWith<$Res> implements $RideStoryRequestCopyWith<$Res> {
  factory _$RideStoryRequestCopyWith(_RideStoryRequest value, $Res Function(_RideStoryRequest) _then) = __$RideStoryRequestCopyWithImpl;
@override @useResult
$Res call({
 String? turnout, String? text, int? expectedVersion
});




}
/// @nodoc
class __$RideStoryRequestCopyWithImpl<$Res>
    implements _$RideStoryRequestCopyWith<$Res> {
  __$RideStoryRequestCopyWithImpl(this._self, this._then);

  final _RideStoryRequest _self;
  final $Res Function(_RideStoryRequest) _then;

/// Create a copy of RideStoryRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? turnout = freezed,Object? text = freezed,Object? expectedVersion = freezed,}) {
  return _then(_RideStoryRequest(
turnout: freezed == turnout ? _self.turnout : turnout // ignore: cast_nullable_to_non_nullable
as String?,text: freezed == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String?,expectedVersion: freezed == expectedVersion ? _self.expectedVersion : expectedVersion // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}


}

// dart format on
