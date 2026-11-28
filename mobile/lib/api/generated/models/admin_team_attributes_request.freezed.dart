// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'admin_team_attributes_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$AdminTeamAttributesRequest {

/// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
@Deprecated('This is marked as deprecated') bool? get visibilityEditable;/// Deprecated: team admins now set it through TeamRequest.joinable. Still applied when present, so an older client keeps working; omitted: left as it is.
@Deprecated('This is marked as deprecated') bool? get joinable;/// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
@Deprecated('This is marked as deprecated') bool? get addMemberAllowed;/// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
@Deprecated('This is marked as deprecated') bool? get enableRoutePlanner;/// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
@Deprecated('This is marked as deprecated') bool? get publicContentAllowed;/// The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps. Omitted: left as it is (FREE for a new team).
 String? get tier;/// Why the team has its plan, for the platform admin only (« club pilote », « offert par … »). Omitted: left as it is; blank clears it.
 String? get tierNote;
/// Create a copy of AdminTeamAttributesRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$AdminTeamAttributesRequestCopyWith<AdminTeamAttributesRequest> get copyWith => _$AdminTeamAttributesRequestCopyWithImpl<AdminTeamAttributesRequest>(this as AdminTeamAttributesRequest, _$identity);

  /// Serializes this AdminTeamAttributesRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as AdminTeamAttributesRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AdminTeamAttributesRequest&&(identical(other.visibilityEditable, _this.visibilityEditable) || other.visibilityEditable == _this.visibilityEditable)&&(identical(other.joinable, _this.joinable) || other.joinable == _this.joinable)&&(identical(other.addMemberAllowed, _this.addMemberAllowed) || other.addMemberAllowed == _this.addMemberAllowed)&&(identical(other.enableRoutePlanner, _this.enableRoutePlanner) || other.enableRoutePlanner == _this.enableRoutePlanner)&&(identical(other.publicContentAllowed, _this.publicContentAllowed) || other.publicContentAllowed == _this.publicContentAllowed)&&(identical(other.tier, _this.tier) || other.tier == _this.tier)&&(identical(other.tierNote, _this.tierNote) || other.tierNote == _this.tierNote));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as AdminTeamAttributesRequest;
  return Object.hash(runtimeType,_this.visibilityEditable,_this.joinable,_this.addMemberAllowed,_this.enableRoutePlanner,_this.publicContentAllowed,_this.tier,_this.tierNote);
}

@override
String toString() {
  final _this = this as AdminTeamAttributesRequest;
  return 'AdminTeamAttributesRequest(visibilityEditable: ${_this.visibilityEditable}, joinable: ${_this.joinable}, addMemberAllowed: ${_this.addMemberAllowed}, enableRoutePlanner: ${_this.enableRoutePlanner}, publicContentAllowed: ${_this.publicContentAllowed}, tier: ${_this.tier}, tierNote: ${_this.tierNote})';
}


}

/// @nodoc
abstract mixin class $AdminTeamAttributesRequestCopyWith<$Res>  {
  factory $AdminTeamAttributesRequestCopyWith(AdminTeamAttributesRequest value, $Res Function(AdminTeamAttributesRequest) _then) = _$AdminTeamAttributesRequestCopyWithImpl;
@useResult
$Res call({
@Deprecated('This is marked as deprecated') bool? visibilityEditable,@Deprecated('This is marked as deprecated') bool? joinable,@Deprecated('This is marked as deprecated') bool? addMemberAllowed,@Deprecated('This is marked as deprecated') bool? enableRoutePlanner,@Deprecated('This is marked as deprecated') bool? publicContentAllowed, String? tier, String? tierNote
});




}
/// @nodoc
class _$AdminTeamAttributesRequestCopyWithImpl<$Res>
    implements $AdminTeamAttributesRequestCopyWith<$Res> {
  _$AdminTeamAttributesRequestCopyWithImpl(this._self, this._then);

  final AdminTeamAttributesRequest _self;
  final $Res Function(AdminTeamAttributesRequest) _then;

/// Create a copy of AdminTeamAttributesRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? visibilityEditable = freezed,Object? joinable = freezed,Object? addMemberAllowed = freezed,Object? enableRoutePlanner = freezed,Object? publicContentAllowed = freezed,Object? tier = freezed,Object? tierNote = freezed,}) {
  return _then(AdminTeamAttributesRequest(
visibilityEditable: freezed == visibilityEditable ? _self.visibilityEditable : visibilityEditable // ignore: cast_nullable_to_non_nullable
as bool?,joinable: freezed == joinable ? _self.joinable : joinable // ignore: cast_nullable_to_non_nullable
as bool?,addMemberAllowed: freezed == addMemberAllowed ? _self.addMemberAllowed : addMemberAllowed // ignore: cast_nullable_to_non_nullable
as bool?,enableRoutePlanner: freezed == enableRoutePlanner ? _self.enableRoutePlanner : enableRoutePlanner // ignore: cast_nullable_to_non_nullable
as bool?,publicContentAllowed: freezed == publicContentAllowed ? _self.publicContentAllowed : publicContentAllowed // ignore: cast_nullable_to_non_nullable
as bool?,tier: freezed == tier ? _self.tier : tier // ignore: cast_nullable_to_non_nullable
as String?,tierNote: freezed == tierNote ? _self.tierNote : tierNote // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [AdminTeamAttributesRequest].
extension AdminTeamAttributesRequestPatterns on AdminTeamAttributesRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _AdminTeamAttributesRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _AdminTeamAttributesRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _AdminTeamAttributesRequest value)  $default,){
final _that = this;
switch (_that) {
case _AdminTeamAttributesRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _AdminTeamAttributesRequest value)?  $default,){
final _that = this;
switch (_that) {
case _AdminTeamAttributesRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function(@Deprecated('This is marked as deprecated')  bool? visibilityEditable, @Deprecated('This is marked as deprecated')  bool? joinable, @Deprecated('This is marked as deprecated')  bool? addMemberAllowed, @Deprecated('This is marked as deprecated')  bool? enableRoutePlanner, @Deprecated('This is marked as deprecated')  bool? publicContentAllowed,  String? tier,  String? tierNote)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _AdminTeamAttributesRequest() when $default != null:
return $default(_that.visibilityEditable,_that.joinable,_that.addMemberAllowed,_that.enableRoutePlanner,_that.publicContentAllowed,_that.tier,_that.tierNote);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function(@Deprecated('This is marked as deprecated')  bool? visibilityEditable, @Deprecated('This is marked as deprecated')  bool? joinable, @Deprecated('This is marked as deprecated')  bool? addMemberAllowed, @Deprecated('This is marked as deprecated')  bool? enableRoutePlanner, @Deprecated('This is marked as deprecated')  bool? publicContentAllowed,  String? tier,  String? tierNote)  $default,) {final _that = this;
switch (_that) {
case _AdminTeamAttributesRequest():
return $default(_that.visibilityEditable,_that.joinable,_that.addMemberAllowed,_that.enableRoutePlanner,_that.publicContentAllowed,_that.tier,_that.tierNote);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function(@Deprecated('This is marked as deprecated')  bool? visibilityEditable, @Deprecated('This is marked as deprecated')  bool? joinable, @Deprecated('This is marked as deprecated')  bool? addMemberAllowed, @Deprecated('This is marked as deprecated')  bool? enableRoutePlanner, @Deprecated('This is marked as deprecated')  bool? publicContentAllowed,  String? tier,  String? tierNote)?  $default,) {final _that = this;
switch (_that) {
case _AdminTeamAttributesRequest() when $default != null:
return $default(_that.visibilityEditable,_that.joinable,_that.addMemberAllowed,_that.enableRoutePlanner,_that.publicContentAllowed,_that.tier,_that.tierNote);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _AdminTeamAttributesRequest implements AdminTeamAttributesRequest {
  const _AdminTeamAttributesRequest({@Deprecated('This is marked as deprecated') this.visibilityEditable, @Deprecated('This is marked as deprecated') this.joinable, @Deprecated('This is marked as deprecated') this.addMemberAllowed, @Deprecated('This is marked as deprecated') this.enableRoutePlanner, @Deprecated('This is marked as deprecated') this.publicContentAllowed, this.tier, this.tierNote});
  factory _AdminTeamAttributesRequest.fromJson(Map<String, dynamic> json) => _$AdminTeamAttributesRequestFromJson(json);

/// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
@override@Deprecated('This is marked as deprecated') final  bool? visibilityEditable;
/// Deprecated: team admins now set it through TeamRequest.joinable. Still applied when present, so an older client keeps working; omitted: left as it is.
@override@Deprecated('This is marked as deprecated') final  bool? joinable;
/// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
@override@Deprecated('This is marked as deprecated') final  bool? addMemberAllowed;
/// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
@override@Deprecated('This is marked as deprecated') final  bool? enableRoutePlanner;
/// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
@override@Deprecated('This is marked as deprecated') final  bool? publicContentAllowed;
/// The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps. Omitted: left as it is (FREE for a new team).
@override final  String? tier;
/// Why the team has its plan, for the platform admin only (« club pilote », « offert par … »). Omitted: left as it is; blank clears it.
@override final  String? tierNote;

/// Create a copy of AdminTeamAttributesRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$AdminTeamAttributesRequestCopyWith<_AdminTeamAttributesRequest> get copyWith => __$AdminTeamAttributesRequestCopyWithImpl<_AdminTeamAttributesRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$AdminTeamAttributesRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _AdminTeamAttributesRequest&&(identical(other.visibilityEditable, visibilityEditable) || other.visibilityEditable == visibilityEditable)&&(identical(other.joinable, joinable) || other.joinable == joinable)&&(identical(other.addMemberAllowed, addMemberAllowed) || other.addMemberAllowed == addMemberAllowed)&&(identical(other.enableRoutePlanner, enableRoutePlanner) || other.enableRoutePlanner == enableRoutePlanner)&&(identical(other.publicContentAllowed, publicContentAllowed) || other.publicContentAllowed == publicContentAllowed)&&(identical(other.tier, tier) || other.tier == tier)&&(identical(other.tierNote, tierNote) || other.tierNote == tierNote));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,visibilityEditable,joinable,addMemberAllowed,enableRoutePlanner,publicContentAllowed,tier,tierNote);
}

@override
String toString() {
    return 'AdminTeamAttributesRequest(visibilityEditable: $visibilityEditable, joinable: $joinable, addMemberAllowed: $addMemberAllowed, enableRoutePlanner: $enableRoutePlanner, publicContentAllowed: $publicContentAllowed, tier: $tier, tierNote: $tierNote)';
}


}

/// @nodoc
abstract mixin class _$AdminTeamAttributesRequestCopyWith<$Res> implements $AdminTeamAttributesRequestCopyWith<$Res> {
  factory _$AdminTeamAttributesRequestCopyWith(_AdminTeamAttributesRequest value, $Res Function(_AdminTeamAttributesRequest) _then) = __$AdminTeamAttributesRequestCopyWithImpl;
@override @useResult
$Res call({
@Deprecated('This is marked as deprecated') bool? visibilityEditable,@Deprecated('This is marked as deprecated') bool? joinable,@Deprecated('This is marked as deprecated') bool? addMemberAllowed,@Deprecated('This is marked as deprecated') bool? enableRoutePlanner,@Deprecated('This is marked as deprecated') bool? publicContentAllowed, String? tier, String? tierNote
});




}
/// @nodoc
class __$AdminTeamAttributesRequestCopyWithImpl<$Res>
    implements _$AdminTeamAttributesRequestCopyWith<$Res> {
  __$AdminTeamAttributesRequestCopyWithImpl(this._self, this._then);

  final _AdminTeamAttributesRequest _self;
  final $Res Function(_AdminTeamAttributesRequest) _then;

/// Create a copy of AdminTeamAttributesRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? visibilityEditable = freezed,Object? joinable = freezed,Object? addMemberAllowed = freezed,Object? enableRoutePlanner = freezed,Object? publicContentAllowed = freezed,Object? tier = freezed,Object? tierNote = freezed,}) {
  return _then(_AdminTeamAttributesRequest(
visibilityEditable: freezed == visibilityEditable ? _self.visibilityEditable : visibilityEditable // ignore: cast_nullable_to_non_nullable
as bool?,joinable: freezed == joinable ? _self.joinable : joinable // ignore: cast_nullable_to_non_nullable
as bool?,addMemberAllowed: freezed == addMemberAllowed ? _self.addMemberAllowed : addMemberAllowed // ignore: cast_nullable_to_non_nullable
as bool?,enableRoutePlanner: freezed == enableRoutePlanner ? _self.enableRoutePlanner : enableRoutePlanner // ignore: cast_nullable_to_non_nullable
as bool?,publicContentAllowed: freezed == publicContentAllowed ? _self.publicContentAllowed : publicContentAllowed // ignore: cast_nullable_to_non_nullable
as bool?,tier: freezed == tier ? _self.tier : tier // ignore: cast_nullable_to_non_nullable
as String?,tierNote: freezed == tierNote ? _self.tierNote : tierNote // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
