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

/// The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps. Omitted: left as it is (FREE for a new team).
 String? get tier;/// Why the team has its plan, for the platform admin only (« club pilote », « offert par … »). Omitted: left as it is; blank clears it.
 String? get tierNote;/// Turns messaging on or off for the team. On, the comments of its rides become discussions; off, the discussions become comments again and the channels of the groups are closed. Omitted: left as it is. Since 23.8.0
 bool? get messagingEnabled;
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
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AdminTeamAttributesRequest&&(identical(other.tier, _this.tier) || other.tier == _this.tier)&&(identical(other.tierNote, _this.tierNote) || other.tierNote == _this.tierNote)&&(identical(other.messagingEnabled, _this.messagingEnabled) || other.messagingEnabled == _this.messagingEnabled));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as AdminTeamAttributesRequest;
  return Object.hash(runtimeType,_this.tier,_this.tierNote,_this.messagingEnabled);
}

@override
String toString() {
  final _this = this as AdminTeamAttributesRequest;
  return 'AdminTeamAttributesRequest(tier: ${_this.tier}, tierNote: ${_this.tierNote}, messagingEnabled: ${_this.messagingEnabled})';
}


}

/// @nodoc
abstract mixin class $AdminTeamAttributesRequestCopyWith<$Res>  {
  factory $AdminTeamAttributesRequestCopyWith(AdminTeamAttributesRequest value, $Res Function(AdminTeamAttributesRequest) _then) = _$AdminTeamAttributesRequestCopyWithImpl;
@useResult
$Res call({
 String? tier, String? tierNote, bool? messagingEnabled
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
@pragma('vm:prefer-inline') @override $Res call({Object? tier = freezed,Object? tierNote = freezed,Object? messagingEnabled = freezed,}) {
  return _then(AdminTeamAttributesRequest(
tier: freezed == tier ? _self.tier : tier // ignore: cast_nullable_to_non_nullable
as String?,tierNote: freezed == tierNote ? _self.tierNote : tierNote // ignore: cast_nullable_to_non_nullable
as String?,messagingEnabled: freezed == messagingEnabled ? _self.messagingEnabled : messagingEnabled // ignore: cast_nullable_to_non_nullable
as bool?,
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String? tier,  String? tierNote,  bool? messagingEnabled)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _AdminTeamAttributesRequest() when $default != null:
return $default(_that.tier,_that.tierNote,_that.messagingEnabled);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String? tier,  String? tierNote,  bool? messagingEnabled)  $default,) {final _that = this;
switch (_that) {
case _AdminTeamAttributesRequest():
return $default(_that.tier,_that.tierNote,_that.messagingEnabled);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String? tier,  String? tierNote,  bool? messagingEnabled)?  $default,) {final _that = this;
switch (_that) {
case _AdminTeamAttributesRequest() when $default != null:
return $default(_that.tier,_that.tierNote,_that.messagingEnabled);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _AdminTeamAttributesRequest implements AdminTeamAttributesRequest {
  const _AdminTeamAttributesRequest({this.tier, this.tierNote, this.messagingEnabled});
  factory _AdminTeamAttributesRequest.fromJson(Map<String, dynamic> json) => _$AdminTeamAttributesRequestFromJson(json);

/// The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps. Omitted: left as it is (FREE for a new team).
@override final  String? tier;
/// Why the team has its plan, for the platform admin only (« club pilote », « offert par … »). Omitted: left as it is; blank clears it.
@override final  String? tierNote;
/// Turns messaging on or off for the team. On, the comments of its rides become discussions; off, the discussions become comments again and the channels of the groups are closed. Omitted: left as it is. Since 23.8.0
@override final  bool? messagingEnabled;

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
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _AdminTeamAttributesRequest&&(identical(other.tier, tier) || other.tier == tier)&&(identical(other.tierNote, tierNote) || other.tierNote == tierNote)&&(identical(other.messagingEnabled, messagingEnabled) || other.messagingEnabled == messagingEnabled));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,tier,tierNote,messagingEnabled);
}

@override
String toString() {
    return 'AdminTeamAttributesRequest(tier: $tier, tierNote: $tierNote, messagingEnabled: $messagingEnabled)';
}


}

/// @nodoc
abstract mixin class _$AdminTeamAttributesRequestCopyWith<$Res> implements $AdminTeamAttributesRequestCopyWith<$Res> {
  factory _$AdminTeamAttributesRequestCopyWith(_AdminTeamAttributesRequest value, $Res Function(_AdminTeamAttributesRequest) _then) = __$AdminTeamAttributesRequestCopyWithImpl;
@override @useResult
$Res call({
 String? tier, String? tierNote, bool? messagingEnabled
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
@override @pragma('vm:prefer-inline') $Res call({Object? tier = freezed,Object? tierNote = freezed,Object? messagingEnabled = freezed,}) {
  return _then(_AdminTeamAttributesRequest(
tier: freezed == tier ? _self.tier : tier // ignore: cast_nullable_to_non_nullable
as String?,tierNote: freezed == tierNote ? _self.tierNote : tierNote // ignore: cast_nullable_to_non_nullable
as String?,messagingEnabled: freezed == messagingEnabled ? _self.messagingEnabled : messagingEnabled // ignore: cast_nullable_to_non_nullable
as bool?,
  ));
}


}

// dart format on
