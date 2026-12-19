// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'admin_android_beta_signup_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$AdminAndroidBetaSignupDto {

/// Sign-up ID (TSID)
 String get id;/// Member ID (TSID)
 String get userId; String get displayName; String get email;/// Domain hostname
 String get domainName; String get createdAt;/// When an admin ticked the member as added to the testers' Google group
 String? get groupAddedAt;/// When the store link is to be mailed; absent when none is owed
 String? get linkDueAt;/// The last time the store link was mailed
 String? get linkSentAt;
/// Create a copy of AdminAndroidBetaSignupDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$AdminAndroidBetaSignupDtoCopyWith<AdminAndroidBetaSignupDto> get copyWith => _$AdminAndroidBetaSignupDtoCopyWithImpl<AdminAndroidBetaSignupDto>(this as AdminAndroidBetaSignupDto, _$identity);

  /// Serializes this AdminAndroidBetaSignupDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as AdminAndroidBetaSignupDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AdminAndroidBetaSignupDto&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.userId, _this.userId) || other.userId == _this.userId)&&(identical(other.displayName, _this.displayName) || other.displayName == _this.displayName)&&(identical(other.email, _this.email) || other.email == _this.email)&&(identical(other.domainName, _this.domainName) || other.domainName == _this.domainName)&&(identical(other.createdAt, _this.createdAt) || other.createdAt == _this.createdAt)&&(identical(other.groupAddedAt, _this.groupAddedAt) || other.groupAddedAt == _this.groupAddedAt)&&(identical(other.linkDueAt, _this.linkDueAt) || other.linkDueAt == _this.linkDueAt)&&(identical(other.linkSentAt, _this.linkSentAt) || other.linkSentAt == _this.linkSentAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as AdminAndroidBetaSignupDto;
  return Object.hash(runtimeType,_this.id,_this.userId,_this.displayName,_this.email,_this.domainName,_this.createdAt,_this.groupAddedAt,_this.linkDueAt,_this.linkSentAt);
}

@override
String toString() {
  final _this = this as AdminAndroidBetaSignupDto;
  return 'AdminAndroidBetaSignupDto(id: ${_this.id}, userId: ${_this.userId}, displayName: ${_this.displayName}, email: ${_this.email}, domainName: ${_this.domainName}, createdAt: ${_this.createdAt}, groupAddedAt: ${_this.groupAddedAt}, linkDueAt: ${_this.linkDueAt}, linkSentAt: ${_this.linkSentAt})';
}


}

/// @nodoc
abstract mixin class $AdminAndroidBetaSignupDtoCopyWith<$Res>  {
  factory $AdminAndroidBetaSignupDtoCopyWith(AdminAndroidBetaSignupDto value, $Res Function(AdminAndroidBetaSignupDto) _then) = _$AdminAndroidBetaSignupDtoCopyWithImpl;
@useResult
$Res call({
 String id, String userId, String displayName, String email, String domainName, String createdAt, String? groupAddedAt, String? linkDueAt, String? linkSentAt
});




}
/// @nodoc
class _$AdminAndroidBetaSignupDtoCopyWithImpl<$Res>
    implements $AdminAndroidBetaSignupDtoCopyWith<$Res> {
  _$AdminAndroidBetaSignupDtoCopyWithImpl(this._self, this._then);

  final AdminAndroidBetaSignupDto _self;
  final $Res Function(AdminAndroidBetaSignupDto) _then;

/// Create a copy of AdminAndroidBetaSignupDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? userId = null,Object? displayName = null,Object? email = null,Object? domainName = null,Object? createdAt = null,Object? groupAddedAt = freezed,Object? linkDueAt = freezed,Object? linkSentAt = freezed,}) {
  return _then(AdminAndroidBetaSignupDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,userId: null == userId ? _self.userId : userId // ignore: cast_nullable_to_non_nullable
as String,displayName: null == displayName ? _self.displayName : displayName // ignore: cast_nullable_to_non_nullable
as String,email: null == email ? _self.email : email // ignore: cast_nullable_to_non_nullable
as String,domainName: null == domainName ? _self.domainName : domainName // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,groupAddedAt: freezed == groupAddedAt ? _self.groupAddedAt : groupAddedAt // ignore: cast_nullable_to_non_nullable
as String?,linkDueAt: freezed == linkDueAt ? _self.linkDueAt : linkDueAt // ignore: cast_nullable_to_non_nullable
as String?,linkSentAt: freezed == linkSentAt ? _self.linkSentAt : linkSentAt // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [AdminAndroidBetaSignupDto].
extension AdminAndroidBetaSignupDtoPatterns on AdminAndroidBetaSignupDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _AdminAndroidBetaSignupDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _AdminAndroidBetaSignupDto value)  $default,){
final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _AdminAndroidBetaSignupDto value)?  $default,){
final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String userId,  String displayName,  String email,  String domainName,  String createdAt,  String? groupAddedAt,  String? linkDueAt,  String? linkSentAt)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupDto() when $default != null:
return $default(_that.id,_that.userId,_that.displayName,_that.email,_that.domainName,_that.createdAt,_that.groupAddedAt,_that.linkDueAt,_that.linkSentAt);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String userId,  String displayName,  String email,  String domainName,  String createdAt,  String? groupAddedAt,  String? linkDueAt,  String? linkSentAt)  $default,) {final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupDto():
return $default(_that.id,_that.userId,_that.displayName,_that.email,_that.domainName,_that.createdAt,_that.groupAddedAt,_that.linkDueAt,_that.linkSentAt);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String userId,  String displayName,  String email,  String domainName,  String createdAt,  String? groupAddedAt,  String? linkDueAt,  String? linkSentAt)?  $default,) {final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupDto() when $default != null:
return $default(_that.id,_that.userId,_that.displayName,_that.email,_that.domainName,_that.createdAt,_that.groupAddedAt,_that.linkDueAt,_that.linkSentAt);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _AdminAndroidBetaSignupDto implements AdminAndroidBetaSignupDto {
  const _AdminAndroidBetaSignupDto({required this.id, required this.userId, required this.displayName, required this.email, required this.domainName, required this.createdAt, this.groupAddedAt, this.linkDueAt, this.linkSentAt});
  factory _AdminAndroidBetaSignupDto.fromJson(Map<String, dynamic> json) => _$AdminAndroidBetaSignupDtoFromJson(json);

/// Sign-up ID (TSID)
@override final  String id;
/// Member ID (TSID)
@override final  String userId;
@override final  String displayName;
@override final  String email;
/// Domain hostname
@override final  String domainName;
@override final  String createdAt;
/// When an admin ticked the member as added to the testers' Google group
@override final  String? groupAddedAt;
/// When the store link is to be mailed; absent when none is owed
@override final  String? linkDueAt;
/// The last time the store link was mailed
@override final  String? linkSentAt;

/// Create a copy of AdminAndroidBetaSignupDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$AdminAndroidBetaSignupDtoCopyWith<_AdminAndroidBetaSignupDto> get copyWith => __$AdminAndroidBetaSignupDtoCopyWithImpl<_AdminAndroidBetaSignupDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$AdminAndroidBetaSignupDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _AdminAndroidBetaSignupDto&&(identical(other.id, id) || other.id == id)&&(identical(other.userId, userId) || other.userId == userId)&&(identical(other.displayName, displayName) || other.displayName == displayName)&&(identical(other.email, email) || other.email == email)&&(identical(other.domainName, domainName) || other.domainName == domainName)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.groupAddedAt, groupAddedAt) || other.groupAddedAt == groupAddedAt)&&(identical(other.linkDueAt, linkDueAt) || other.linkDueAt == linkDueAt)&&(identical(other.linkSentAt, linkSentAt) || other.linkSentAt == linkSentAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,id,userId,displayName,email,domainName,createdAt,groupAddedAt,linkDueAt,linkSentAt);
}

@override
String toString() {
    return 'AdminAndroidBetaSignupDto(id: $id, userId: $userId, displayName: $displayName, email: $email, domainName: $domainName, createdAt: $createdAt, groupAddedAt: $groupAddedAt, linkDueAt: $linkDueAt, linkSentAt: $linkSentAt)';
}


}

/// @nodoc
abstract mixin class _$AdminAndroidBetaSignupDtoCopyWith<$Res> implements $AdminAndroidBetaSignupDtoCopyWith<$Res> {
  factory _$AdminAndroidBetaSignupDtoCopyWith(_AdminAndroidBetaSignupDto value, $Res Function(_AdminAndroidBetaSignupDto) _then) = __$AdminAndroidBetaSignupDtoCopyWithImpl;
@override @useResult
$Res call({
 String id, String userId, String displayName, String email, String domainName, String createdAt, String? groupAddedAt, String? linkDueAt, String? linkSentAt
});




}
/// @nodoc
class __$AdminAndroidBetaSignupDtoCopyWithImpl<$Res>
    implements _$AdminAndroidBetaSignupDtoCopyWith<$Res> {
  __$AdminAndroidBetaSignupDtoCopyWithImpl(this._self, this._then);

  final _AdminAndroidBetaSignupDto _self;
  final $Res Function(_AdminAndroidBetaSignupDto) _then;

/// Create a copy of AdminAndroidBetaSignupDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? userId = null,Object? displayName = null,Object? email = null,Object? domainName = null,Object? createdAt = null,Object? groupAddedAt = freezed,Object? linkDueAt = freezed,Object? linkSentAt = freezed,}) {
  return _then(_AdminAndroidBetaSignupDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,userId: null == userId ? _self.userId : userId // ignore: cast_nullable_to_non_nullable
as String,displayName: null == displayName ? _self.displayName : displayName // ignore: cast_nullable_to_non_nullable
as String,email: null == email ? _self.email : email // ignore: cast_nullable_to_non_nullable
as String,domainName: null == domainName ? _self.domainName : domainName // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,groupAddedAt: freezed == groupAddedAt ? _self.groupAddedAt : groupAddedAt // ignore: cast_nullable_to_non_nullable
as String?,linkDueAt: freezed == linkDueAt ? _self.linkDueAt : linkDueAt // ignore: cast_nullable_to_non_nullable
as String?,linkSentAt: freezed == linkSentAt ? _self.linkSentAt : linkSentAt // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
