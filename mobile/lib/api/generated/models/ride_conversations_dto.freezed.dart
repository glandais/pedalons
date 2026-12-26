// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_conversations_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideConversationsDto {

/// Whether the caller may write the first message of the discussion
 bool get canOpenDiscussion;/// How many people read the discussion
 int get readerCount;/// One per group of the ride
 List<GroupConversationDto> get groups;/// The discussion of the whole ride; null until someone writes
 ConversationDto? get discussion;
/// Create a copy of RideConversationsDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideConversationsDtoCopyWith<RideConversationsDto> get copyWith => _$RideConversationsDtoCopyWithImpl<RideConversationsDto>(this as RideConversationsDto, _$identity);

  /// Serializes this RideConversationsDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideConversationsDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideConversationsDto&&(identical(other.canOpenDiscussion, _this.canOpenDiscussion) || other.canOpenDiscussion == _this.canOpenDiscussion)&&(identical(other.readerCount, _this.readerCount) || other.readerCount == _this.readerCount)&&const DeepCollectionEquality().equals(other.groups, _this.groups)&&(identical(other.discussion, _this.discussion) || other.discussion == _this.discussion));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideConversationsDto;
  return Object.hash(runtimeType,_this.canOpenDiscussion,_this.readerCount,const DeepCollectionEquality().hash(_this.groups),_this.discussion);
}

@override
String toString() {
  final _this = this as RideConversationsDto;
  return 'RideConversationsDto(canOpenDiscussion: ${_this.canOpenDiscussion}, readerCount: ${_this.readerCount}, groups: ${_this.groups}, discussion: ${_this.discussion})';
}


}

/// @nodoc
abstract mixin class $RideConversationsDtoCopyWith<$Res>  {
  factory $RideConversationsDtoCopyWith(RideConversationsDto value, $Res Function(RideConversationsDto) _then) = _$RideConversationsDtoCopyWithImpl;
@useResult
$Res call({
 bool canOpenDiscussion, int readerCount, List<GroupConversationDto> groups, ConversationDto? discussion
});


$ConversationDtoCopyWith<$Res>? get discussion;

}
/// @nodoc
class _$RideConversationsDtoCopyWithImpl<$Res>
    implements $RideConversationsDtoCopyWith<$Res> {
  _$RideConversationsDtoCopyWithImpl(this._self, this._then);

  final RideConversationsDto _self;
  final $Res Function(RideConversationsDto) _then;

/// Create a copy of RideConversationsDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? canOpenDiscussion = null,Object? readerCount = null,Object? groups = null,Object? discussion = freezed,}) {
  return _then(RideConversationsDto(
canOpenDiscussion: null == canOpenDiscussion ? _self.canOpenDiscussion : canOpenDiscussion // ignore: cast_nullable_to_non_nullable
as bool,readerCount: null == readerCount ? _self.readerCount : readerCount // ignore: cast_nullable_to_non_nullable
as int,groups: null == groups ? _self.groups : groups // ignore: cast_nullable_to_non_nullable
as List<GroupConversationDto>,discussion: freezed == discussion ? _self.discussion : discussion // ignore: cast_nullable_to_non_nullable
as ConversationDto?,
  ));
}
/// Create a copy of RideConversationsDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ConversationDtoCopyWith<$Res>? get discussion {
    if (_self.discussion == null) {
    return null;
  }

  return $ConversationDtoCopyWith<$Res>(_self.discussion!, (value) {
    return _then(_self.copyWith(discussion: value));
  });
}
}


/// Adds pattern-matching-related methods to [RideConversationsDto].
extension RideConversationsDtoPatterns on RideConversationsDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideConversationsDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideConversationsDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideConversationsDto value)  $default,){
final _that = this;
switch (_that) {
case _RideConversationsDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideConversationsDto value)?  $default,){
final _that = this;
switch (_that) {
case _RideConversationsDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool canOpenDiscussion,  int readerCount,  List<GroupConversationDto> groups,  ConversationDto? discussion)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideConversationsDto() when $default != null:
return $default(_that.canOpenDiscussion,_that.readerCount,_that.groups,_that.discussion);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool canOpenDiscussion,  int readerCount,  List<GroupConversationDto> groups,  ConversationDto? discussion)  $default,) {final _that = this;
switch (_that) {
case _RideConversationsDto():
return $default(_that.canOpenDiscussion,_that.readerCount,_that.groups,_that.discussion);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool canOpenDiscussion,  int readerCount,  List<GroupConversationDto> groups,  ConversationDto? discussion)?  $default,) {final _that = this;
switch (_that) {
case _RideConversationsDto() when $default != null:
return $default(_that.canOpenDiscussion,_that.readerCount,_that.groups,_that.discussion);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideConversationsDto implements RideConversationsDto {
  const _RideConversationsDto({required this.canOpenDiscussion, required this.readerCount, required  List<GroupConversationDto> groups, this.discussion}): _groups = groups;
  factory _RideConversationsDto.fromJson(Map<String, dynamic> json) => _$RideConversationsDtoFromJson(json);

/// Whether the caller may write the first message of the discussion
@override final  bool canOpenDiscussion;
/// How many people read the discussion
@override final  int readerCount;
/// One per group of the ride
 final  List<GroupConversationDto> _groups;
/// One per group of the ride
@override List<GroupConversationDto> get groups {
  if (_groups is EqualUnmodifiableListView) return _groups;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_groups);
}

/// The discussion of the whole ride; null until someone writes
@override final  ConversationDto? discussion;

/// Create a copy of RideConversationsDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideConversationsDtoCopyWith<_RideConversationsDto> get copyWith => __$RideConversationsDtoCopyWithImpl<_RideConversationsDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideConversationsDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideConversationsDto&&(identical(other.canOpenDiscussion, canOpenDiscussion) || other.canOpenDiscussion == canOpenDiscussion)&&(identical(other.readerCount, readerCount) || other.readerCount == readerCount)&&const DeepCollectionEquality().equals(other.groups, _groups)&&(identical(other.discussion, discussion) || other.discussion == discussion));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,canOpenDiscussion,readerCount,const DeepCollectionEquality().hash(_groups),discussion);
}

@override
String toString() {
    return 'RideConversationsDto(canOpenDiscussion: $canOpenDiscussion, readerCount: $readerCount, groups: $groups, discussion: $discussion)';
}


}

/// @nodoc
abstract mixin class _$RideConversationsDtoCopyWith<$Res> implements $RideConversationsDtoCopyWith<$Res> {
  factory _$RideConversationsDtoCopyWith(_RideConversationsDto value, $Res Function(_RideConversationsDto) _then) = __$RideConversationsDtoCopyWithImpl;
@override @useResult
$Res call({
 bool canOpenDiscussion, int readerCount, List<GroupConversationDto> groups, ConversationDto? discussion
});


@override $ConversationDtoCopyWith<$Res>? get discussion;

}
/// @nodoc
class __$RideConversationsDtoCopyWithImpl<$Res>
    implements _$RideConversationsDtoCopyWith<$Res> {
  __$RideConversationsDtoCopyWithImpl(this._self, this._then);

  final _RideConversationsDto _self;
  final $Res Function(_RideConversationsDto) _then;

/// Create a copy of RideConversationsDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? canOpenDiscussion = null,Object? readerCount = null,Object? groups = null,Object? discussion = freezed,}) {
  return _then(_RideConversationsDto(
canOpenDiscussion: null == canOpenDiscussion ? _self.canOpenDiscussion : canOpenDiscussion // ignore: cast_nullable_to_non_nullable
as bool,readerCount: null == readerCount ? _self.readerCount : readerCount // ignore: cast_nullable_to_non_nullable
as int,groups: null == groups ? _self._groups : groups // ignore: cast_nullable_to_non_nullable
as List<GroupConversationDto>,discussion: freezed == discussion ? _self.discussion : discussion // ignore: cast_nullable_to_non_nullable
as ConversationDto?,
  ));
}

/// Create a copy of RideConversationsDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ConversationDtoCopyWith<$Res>? get discussion {
    if (_self.discussion == null) {
    return null;
  }

  return $ConversationDtoCopyWith<$Res>(_self.discussion!, (value) {
    return _then(_self.copyWith(discussion: value));
  });
}
}

// dart format on
