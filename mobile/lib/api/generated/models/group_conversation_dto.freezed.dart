// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'group_conversation_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$GroupConversationDto {

/// ID (TSID) of the group
 String get groupId;/// Whether the caller reads the group's channel. False says nothing of whether there is one: registering to the group is what opens it
 bool get readable;/// Whether the caller may open the channel: the captain, an organizer
 bool get canOpen;/// The channel; null when not opened, or not readable
 ConversationDto? get conversation;/// How many people read or would read it; null if not readable
 int? get readerCount;
/// Create a copy of GroupConversationDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$GroupConversationDtoCopyWith<GroupConversationDto> get copyWith => _$GroupConversationDtoCopyWithImpl<GroupConversationDto>(this as GroupConversationDto, _$identity);

  /// Serializes this GroupConversationDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as GroupConversationDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is GroupConversationDto&&(identical(other.groupId, _this.groupId) || other.groupId == _this.groupId)&&(identical(other.readable, _this.readable) || other.readable == _this.readable)&&(identical(other.canOpen, _this.canOpen) || other.canOpen == _this.canOpen)&&(identical(other.conversation, _this.conversation) || other.conversation == _this.conversation)&&(identical(other.readerCount, _this.readerCount) || other.readerCount == _this.readerCount));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as GroupConversationDto;
  return Object.hash(runtimeType,_this.groupId,_this.readable,_this.canOpen,_this.conversation,_this.readerCount);
}

@override
String toString() {
  final _this = this as GroupConversationDto;
  return 'GroupConversationDto(groupId: ${_this.groupId}, readable: ${_this.readable}, canOpen: ${_this.canOpen}, conversation: ${_this.conversation}, readerCount: ${_this.readerCount})';
}


}

/// @nodoc
abstract mixin class $GroupConversationDtoCopyWith<$Res>  {
  factory $GroupConversationDtoCopyWith(GroupConversationDto value, $Res Function(GroupConversationDto) _then) = _$GroupConversationDtoCopyWithImpl;
@useResult
$Res call({
 String groupId, bool readable, bool canOpen, ConversationDto? conversation, int? readerCount
});


$ConversationDtoCopyWith<$Res>? get conversation;

}
/// @nodoc
class _$GroupConversationDtoCopyWithImpl<$Res>
    implements $GroupConversationDtoCopyWith<$Res> {
  _$GroupConversationDtoCopyWithImpl(this._self, this._then);

  final GroupConversationDto _self;
  final $Res Function(GroupConversationDto) _then;

/// Create a copy of GroupConversationDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? groupId = null,Object? readable = null,Object? canOpen = null,Object? conversation = freezed,Object? readerCount = freezed,}) {
  return _then(GroupConversationDto(
groupId: null == groupId ? _self.groupId : groupId // ignore: cast_nullable_to_non_nullable
as String,readable: null == readable ? _self.readable : readable // ignore: cast_nullable_to_non_nullable
as bool,canOpen: null == canOpen ? _self.canOpen : canOpen // ignore: cast_nullable_to_non_nullable
as bool,conversation: freezed == conversation ? _self.conversation : conversation // ignore: cast_nullable_to_non_nullable
as ConversationDto?,readerCount: freezed == readerCount ? _self.readerCount : readerCount // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}
/// Create a copy of GroupConversationDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ConversationDtoCopyWith<$Res>? get conversation {
    if (_self.conversation == null) {
    return null;
  }

  return $ConversationDtoCopyWith<$Res>(_self.conversation!, (value) {
    return _then(_self.copyWith(conversation: value));
  });
}
}


/// Adds pattern-matching-related methods to [GroupConversationDto].
extension GroupConversationDtoPatterns on GroupConversationDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _GroupConversationDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _GroupConversationDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _GroupConversationDto value)  $default,){
final _that = this;
switch (_that) {
case _GroupConversationDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _GroupConversationDto value)?  $default,){
final _that = this;
switch (_that) {
case _GroupConversationDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String groupId,  bool readable,  bool canOpen,  ConversationDto? conversation,  int? readerCount)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _GroupConversationDto() when $default != null:
return $default(_that.groupId,_that.readable,_that.canOpen,_that.conversation,_that.readerCount);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String groupId,  bool readable,  bool canOpen,  ConversationDto? conversation,  int? readerCount)  $default,) {final _that = this;
switch (_that) {
case _GroupConversationDto():
return $default(_that.groupId,_that.readable,_that.canOpen,_that.conversation,_that.readerCount);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String groupId,  bool readable,  bool canOpen,  ConversationDto? conversation,  int? readerCount)?  $default,) {final _that = this;
switch (_that) {
case _GroupConversationDto() when $default != null:
return $default(_that.groupId,_that.readable,_that.canOpen,_that.conversation,_that.readerCount);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _GroupConversationDto implements GroupConversationDto {
  const _GroupConversationDto({required this.groupId, required this.readable, required this.canOpen, this.conversation, this.readerCount});
  factory _GroupConversationDto.fromJson(Map<String, dynamic> json) => _$GroupConversationDtoFromJson(json);

/// ID (TSID) of the group
@override final  String groupId;
/// Whether the caller reads the group's channel. False says nothing of whether there is one: registering to the group is what opens it
@override final  bool readable;
/// Whether the caller may open the channel: the captain, an organizer
@override final  bool canOpen;
/// The channel; null when not opened, or not readable
@override final  ConversationDto? conversation;
/// How many people read or would read it; null if not readable
@override final  int? readerCount;

/// Create a copy of GroupConversationDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$GroupConversationDtoCopyWith<_GroupConversationDto> get copyWith => __$GroupConversationDtoCopyWithImpl<_GroupConversationDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$GroupConversationDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _GroupConversationDto&&(identical(other.groupId, groupId) || other.groupId == groupId)&&(identical(other.readable, readable) || other.readable == readable)&&(identical(other.canOpen, canOpen) || other.canOpen == canOpen)&&(identical(other.conversation, conversation) || other.conversation == conversation)&&(identical(other.readerCount, readerCount) || other.readerCount == readerCount));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,groupId,readable,canOpen,conversation,readerCount);
}

@override
String toString() {
    return 'GroupConversationDto(groupId: $groupId, readable: $readable, canOpen: $canOpen, conversation: $conversation, readerCount: $readerCount)';
}


}

/// @nodoc
abstract mixin class _$GroupConversationDtoCopyWith<$Res> implements $GroupConversationDtoCopyWith<$Res> {
  factory _$GroupConversationDtoCopyWith(_GroupConversationDto value, $Res Function(_GroupConversationDto) _then) = __$GroupConversationDtoCopyWithImpl;
@override @useResult
$Res call({
 String groupId, bool readable, bool canOpen, ConversationDto? conversation, int? readerCount
});


@override $ConversationDtoCopyWith<$Res>? get conversation;

}
/// @nodoc
class __$GroupConversationDtoCopyWithImpl<$Res>
    implements _$GroupConversationDtoCopyWith<$Res> {
  __$GroupConversationDtoCopyWithImpl(this._self, this._then);

  final _GroupConversationDto _self;
  final $Res Function(_GroupConversationDto) _then;

/// Create a copy of GroupConversationDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? groupId = null,Object? readable = null,Object? canOpen = null,Object? conversation = freezed,Object? readerCount = freezed,}) {
  return _then(_GroupConversationDto(
groupId: null == groupId ? _self.groupId : groupId // ignore: cast_nullable_to_non_nullable
as String,readable: null == readable ? _self.readable : readable // ignore: cast_nullable_to_non_nullable
as bool,canOpen: null == canOpen ? _self.canOpen : canOpen // ignore: cast_nullable_to_non_nullable
as bool,conversation: freezed == conversation ? _self.conversation : conversation // ignore: cast_nullable_to_non_nullable
as ConversationDto?,readerCount: freezed == readerCount ? _self.readerCount : readerCount // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}

/// Create a copy of GroupConversationDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ConversationDtoCopyWith<$Res>? get conversation {
    if (_self.conversation == null) {
    return null;
  }

  return $ConversationDtoCopyWith<$Res>(_self.conversation!, (value) {
    return _then(_self.copyWith(conversation: value));
  });
}
}

// dart format on
