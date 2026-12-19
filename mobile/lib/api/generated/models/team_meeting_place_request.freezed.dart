// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'team_meeting_place_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$TeamMeetingPlaceRequest {

/// Place name, e.g. the club house or the town hall car park
 String get name;/// Address
 String? get address;
/// Create a copy of TeamMeetingPlaceRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TeamMeetingPlaceRequestCopyWith<TeamMeetingPlaceRequest> get copyWith => _$TeamMeetingPlaceRequestCopyWithImpl<TeamMeetingPlaceRequest>(this as TeamMeetingPlaceRequest, _$identity);

  /// Serializes this TeamMeetingPlaceRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as TeamMeetingPlaceRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TeamMeetingPlaceRequest&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.address, _this.address) || other.address == _this.address));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as TeamMeetingPlaceRequest;
  return Object.hash(runtimeType,_this.name,_this.address);
}

@override
String toString() {
  final _this = this as TeamMeetingPlaceRequest;
  return 'TeamMeetingPlaceRequest(name: ${_this.name}, address: ${_this.address})';
}


}

/// @nodoc
abstract mixin class $TeamMeetingPlaceRequestCopyWith<$Res>  {
  factory $TeamMeetingPlaceRequestCopyWith(TeamMeetingPlaceRequest value, $Res Function(TeamMeetingPlaceRequest) _then) = _$TeamMeetingPlaceRequestCopyWithImpl;
@useResult
$Res call({
 String name, String? address
});




}
/// @nodoc
class _$TeamMeetingPlaceRequestCopyWithImpl<$Res>
    implements $TeamMeetingPlaceRequestCopyWith<$Res> {
  _$TeamMeetingPlaceRequestCopyWithImpl(this._self, this._then);

  final TeamMeetingPlaceRequest _self;
  final $Res Function(TeamMeetingPlaceRequest) _then;

/// Create a copy of TeamMeetingPlaceRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? name = null,Object? address = freezed,}) {
  return _then(TeamMeetingPlaceRequest(
name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,address: freezed == address ? _self.address : address // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [TeamMeetingPlaceRequest].
extension TeamMeetingPlaceRequestPatterns on TeamMeetingPlaceRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _TeamMeetingPlaceRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _TeamMeetingPlaceRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _TeamMeetingPlaceRequest value)  $default,){
final _that = this;
switch (_that) {
case _TeamMeetingPlaceRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _TeamMeetingPlaceRequest value)?  $default,){
final _that = this;
switch (_that) {
case _TeamMeetingPlaceRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String name,  String? address)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _TeamMeetingPlaceRequest() when $default != null:
return $default(_that.name,_that.address);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String name,  String? address)  $default,) {final _that = this;
switch (_that) {
case _TeamMeetingPlaceRequest():
return $default(_that.name,_that.address);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String name,  String? address)?  $default,) {final _that = this;
switch (_that) {
case _TeamMeetingPlaceRequest() when $default != null:
return $default(_that.name,_that.address);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _TeamMeetingPlaceRequest implements TeamMeetingPlaceRequest {
  const _TeamMeetingPlaceRequest({required this.name, this.address});
  factory _TeamMeetingPlaceRequest.fromJson(Map<String, dynamic> json) => _$TeamMeetingPlaceRequestFromJson(json);

/// Place name, e.g. the club house or the town hall car park
@override final  String name;
/// Address
@override final  String? address;

/// Create a copy of TeamMeetingPlaceRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$TeamMeetingPlaceRequestCopyWith<_TeamMeetingPlaceRequest> get copyWith => __$TeamMeetingPlaceRequestCopyWithImpl<_TeamMeetingPlaceRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$TeamMeetingPlaceRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _TeamMeetingPlaceRequest&&(identical(other.name, name) || other.name == name)&&(identical(other.address, address) || other.address == address));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,name,address);
}

@override
String toString() {
    return 'TeamMeetingPlaceRequest(name: $name, address: $address)';
}


}

/// @nodoc
abstract mixin class _$TeamMeetingPlaceRequestCopyWith<$Res> implements $TeamMeetingPlaceRequestCopyWith<$Res> {
  factory _$TeamMeetingPlaceRequestCopyWith(_TeamMeetingPlaceRequest value, $Res Function(_TeamMeetingPlaceRequest) _then) = __$TeamMeetingPlaceRequestCopyWithImpl;
@override @useResult
$Res call({
 String name, String? address
});




}
/// @nodoc
class __$TeamMeetingPlaceRequestCopyWithImpl<$Res>
    implements _$TeamMeetingPlaceRequestCopyWith<$Res> {
  __$TeamMeetingPlaceRequestCopyWithImpl(this._self, this._then);

  final _TeamMeetingPlaceRequest _self;
  final $Res Function(_TeamMeetingPlaceRequest) _then;

/// Create a copy of TeamMeetingPlaceRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? name = null,Object? address = freezed,}) {
  return _then(_TeamMeetingPlaceRequest(
name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,address: freezed == address ? _self.address : address // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
