// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'invite_link_preview_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$InviteLinkPreviewDto {

/// Name of the team
 String get teamName;/// Set only when the caller is already a member of the team
 String? get teamSlug;
/// Create a copy of InviteLinkPreviewDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$InviteLinkPreviewDtoCopyWith<InviteLinkPreviewDto> get copyWith => _$InviteLinkPreviewDtoCopyWithImpl<InviteLinkPreviewDto>(this as InviteLinkPreviewDto, _$identity);

  /// Serializes this InviteLinkPreviewDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as InviteLinkPreviewDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is InviteLinkPreviewDto&&(identical(other.teamName, _this.teamName) || other.teamName == _this.teamName)&&(identical(other.teamSlug, _this.teamSlug) || other.teamSlug == _this.teamSlug));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as InviteLinkPreviewDto;
  return Object.hash(runtimeType,_this.teamName,_this.teamSlug);
}

@override
String toString() {
  final _this = this as InviteLinkPreviewDto;
  return 'InviteLinkPreviewDto(teamName: ${_this.teamName}, teamSlug: ${_this.teamSlug})';
}


}

/// @nodoc
abstract mixin class $InviteLinkPreviewDtoCopyWith<$Res>  {
  factory $InviteLinkPreviewDtoCopyWith(InviteLinkPreviewDto value, $Res Function(InviteLinkPreviewDto) _then) = _$InviteLinkPreviewDtoCopyWithImpl;
@useResult
$Res call({
 String teamName, String? teamSlug
});




}
/// @nodoc
class _$InviteLinkPreviewDtoCopyWithImpl<$Res>
    implements $InviteLinkPreviewDtoCopyWith<$Res> {
  _$InviteLinkPreviewDtoCopyWithImpl(this._self, this._then);

  final InviteLinkPreviewDto _self;
  final $Res Function(InviteLinkPreviewDto) _then;

/// Create a copy of InviteLinkPreviewDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? teamName = null,Object? teamSlug = freezed,}) {
  return _then(InviteLinkPreviewDto(
teamName: null == teamName ? _self.teamName : teamName // ignore: cast_nullable_to_non_nullable
as String,teamSlug: freezed == teamSlug ? _self.teamSlug : teamSlug // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [InviteLinkPreviewDto].
extension InviteLinkPreviewDtoPatterns on InviteLinkPreviewDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _InviteLinkPreviewDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _InviteLinkPreviewDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _InviteLinkPreviewDto value)  $default,){
final _that = this;
switch (_that) {
case _InviteLinkPreviewDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _InviteLinkPreviewDto value)?  $default,){
final _that = this;
switch (_that) {
case _InviteLinkPreviewDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String teamName,  String? teamSlug)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _InviteLinkPreviewDto() when $default != null:
return $default(_that.teamName,_that.teamSlug);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String teamName,  String? teamSlug)  $default,) {final _that = this;
switch (_that) {
case _InviteLinkPreviewDto():
return $default(_that.teamName,_that.teamSlug);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String teamName,  String? teamSlug)?  $default,) {final _that = this;
switch (_that) {
case _InviteLinkPreviewDto() when $default != null:
return $default(_that.teamName,_that.teamSlug);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _InviteLinkPreviewDto implements InviteLinkPreviewDto {
  const _InviteLinkPreviewDto({required this.teamName, this.teamSlug});
  factory _InviteLinkPreviewDto.fromJson(Map<String, dynamic> json) => _$InviteLinkPreviewDtoFromJson(json);

/// Name of the team
@override final  String teamName;
/// Set only when the caller is already a member of the team
@override final  String? teamSlug;

/// Create a copy of InviteLinkPreviewDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$InviteLinkPreviewDtoCopyWith<_InviteLinkPreviewDto> get copyWith => __$InviteLinkPreviewDtoCopyWithImpl<_InviteLinkPreviewDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$InviteLinkPreviewDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _InviteLinkPreviewDto&&(identical(other.teamName, teamName) || other.teamName == teamName)&&(identical(other.teamSlug, teamSlug) || other.teamSlug == teamSlug));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,teamName,teamSlug);
}

@override
String toString() {
    return 'InviteLinkPreviewDto(teamName: $teamName, teamSlug: $teamSlug)';
}


}

/// @nodoc
abstract mixin class _$InviteLinkPreviewDtoCopyWith<$Res> implements $InviteLinkPreviewDtoCopyWith<$Res> {
  factory _$InviteLinkPreviewDtoCopyWith(_InviteLinkPreviewDto value, $Res Function(_InviteLinkPreviewDto) _then) = __$InviteLinkPreviewDtoCopyWithImpl;
@override @useResult
$Res call({
 String teamName, String? teamSlug
});




}
/// @nodoc
class __$InviteLinkPreviewDtoCopyWithImpl<$Res>
    implements _$InviteLinkPreviewDtoCopyWith<$Res> {
  __$InviteLinkPreviewDtoCopyWithImpl(this._self, this._then);

  final _InviteLinkPreviewDto _self;
  final $Res Function(_InviteLinkPreviewDto) _then;

/// Create a copy of InviteLinkPreviewDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? teamName = null,Object? teamSlug = freezed,}) {
  return _then(_InviteLinkPreviewDto(
teamName: null == teamName ? _self.teamName : teamName // ignore: cast_nullable_to_non_nullable
as String,teamSlug: freezed == teamSlug ? _self.teamSlug : teamSlug // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
