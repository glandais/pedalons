// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'conversation_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ConversationDto {

/// Conversation ID (TSID)
 String get id;/// Slug of its team
 String get teamSlug;/// Name of its team
 String get teamName;/// Slug of the ride it is about
 String get rideSlug;/// Name of the ride it is about
 String get rideName;/// When that ride leaves
 String get rideDateTime;/// Who reads it: TEAM, everybody in it; REGISTERED, the group's people
 String get audience;/// OPEN, or closed by an organizer
 String get state;/// Whether the caller writes in it: false once closed, or 30 days after the ride
 bool get canWrite;/// Whether the caller closes it and deletes anyone's message
 bool get canModerate;/// Place of the last message
 int get lastSeq;/// Number of the last change, for sinceRev
 int get lastRev;/// Place of the last message the caller read
 int get lastReadSeq;/// How many messages they have not read
 int get unread;/// Whether it is about something they take part in: its unread messages count on the badge, the others only show a dot
 bool get followed;/// What is pushed to them, their choice or the default
 String get notifyLevel;/// ID (TSID) of the ride's group; null for the whole ride
 String? get groupId;/// Name of that group; null for the whole ride, or a deleted group
 String? get groupName;/// How many people read it, the caller included; absent from a list
 int? get readerCount;/// Until when they paused the pushes of this conversation
 String? get mutedUntil;/// When the last message was sent
 String? get lastMessageAt;/// The last message; absent outside a list
 MessageDto? get lastMessage;
/// Create a copy of ConversationDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ConversationDtoCopyWith<ConversationDto> get copyWith => _$ConversationDtoCopyWithImpl<ConversationDto>(this as ConversationDto, _$identity);

  /// Serializes this ConversationDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ConversationDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ConversationDto&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.teamSlug, _this.teamSlug) || other.teamSlug == _this.teamSlug)&&(identical(other.teamName, _this.teamName) || other.teamName == _this.teamName)&&(identical(other.rideSlug, _this.rideSlug) || other.rideSlug == _this.rideSlug)&&(identical(other.rideName, _this.rideName) || other.rideName == _this.rideName)&&(identical(other.rideDateTime, _this.rideDateTime) || other.rideDateTime == _this.rideDateTime)&&(identical(other.audience, _this.audience) || other.audience == _this.audience)&&(identical(other.state, _this.state) || other.state == _this.state)&&(identical(other.canWrite, _this.canWrite) || other.canWrite == _this.canWrite)&&(identical(other.canModerate, _this.canModerate) || other.canModerate == _this.canModerate)&&(identical(other.lastSeq, _this.lastSeq) || other.lastSeq == _this.lastSeq)&&(identical(other.lastRev, _this.lastRev) || other.lastRev == _this.lastRev)&&(identical(other.lastReadSeq, _this.lastReadSeq) || other.lastReadSeq == _this.lastReadSeq)&&(identical(other.unread, _this.unread) || other.unread == _this.unread)&&(identical(other.followed, _this.followed) || other.followed == _this.followed)&&(identical(other.notifyLevel, _this.notifyLevel) || other.notifyLevel == _this.notifyLevel)&&(identical(other.groupId, _this.groupId) || other.groupId == _this.groupId)&&(identical(other.groupName, _this.groupName) || other.groupName == _this.groupName)&&(identical(other.readerCount, _this.readerCount) || other.readerCount == _this.readerCount)&&(identical(other.mutedUntil, _this.mutedUntil) || other.mutedUntil == _this.mutedUntil)&&(identical(other.lastMessageAt, _this.lastMessageAt) || other.lastMessageAt == _this.lastMessageAt)&&(identical(other.lastMessage, _this.lastMessage) || other.lastMessage == _this.lastMessage));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ConversationDto;
  return Object.hashAll([runtimeType,_this.id,_this.teamSlug,_this.teamName,_this.rideSlug,_this.rideName,_this.rideDateTime,_this.audience,_this.state,_this.canWrite,_this.canModerate,_this.lastSeq,_this.lastRev,_this.lastReadSeq,_this.unread,_this.followed,_this.notifyLevel,_this.groupId,_this.groupName,_this.readerCount,_this.mutedUntil,_this.lastMessageAt,_this.lastMessage]);
}

@override
String toString() {
  final _this = this as ConversationDto;
  return 'ConversationDto(id: ${_this.id}, teamSlug: ${_this.teamSlug}, teamName: ${_this.teamName}, rideSlug: ${_this.rideSlug}, rideName: ${_this.rideName}, rideDateTime: ${_this.rideDateTime}, audience: ${_this.audience}, state: ${_this.state}, canWrite: ${_this.canWrite}, canModerate: ${_this.canModerate}, lastSeq: ${_this.lastSeq}, lastRev: ${_this.lastRev}, lastReadSeq: ${_this.lastReadSeq}, unread: ${_this.unread}, followed: ${_this.followed}, notifyLevel: ${_this.notifyLevel}, groupId: ${_this.groupId}, groupName: ${_this.groupName}, readerCount: ${_this.readerCount}, mutedUntil: ${_this.mutedUntil}, lastMessageAt: ${_this.lastMessageAt}, lastMessage: ${_this.lastMessage})';
}


}

/// @nodoc
abstract mixin class $ConversationDtoCopyWith<$Res>  {
  factory $ConversationDtoCopyWith(ConversationDto value, $Res Function(ConversationDto) _then) = _$ConversationDtoCopyWithImpl;
@useResult
$Res call({
 String id, String teamSlug, String teamName, String rideSlug, String rideName, String rideDateTime, String audience, String state, bool canWrite, bool canModerate, int lastSeq, int lastRev, int lastReadSeq, int unread, bool followed, String notifyLevel, String? groupId, String? groupName, int? readerCount, String? mutedUntil, String? lastMessageAt, MessageDto? lastMessage
});


$MessageDtoCopyWith<$Res>? get lastMessage;

}
/// @nodoc
class _$ConversationDtoCopyWithImpl<$Res>
    implements $ConversationDtoCopyWith<$Res> {
  _$ConversationDtoCopyWithImpl(this._self, this._then);

  final ConversationDto _self;
  final $Res Function(ConversationDto) _then;

/// Create a copy of ConversationDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? teamSlug = null,Object? teamName = null,Object? rideSlug = null,Object? rideName = null,Object? rideDateTime = null,Object? audience = null,Object? state = null,Object? canWrite = null,Object? canModerate = null,Object? lastSeq = null,Object? lastRev = null,Object? lastReadSeq = null,Object? unread = null,Object? followed = null,Object? notifyLevel = null,Object? groupId = freezed,Object? groupName = freezed,Object? readerCount = freezed,Object? mutedUntil = freezed,Object? lastMessageAt = freezed,Object? lastMessage = freezed,}) {
  return _then(ConversationDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,teamSlug: null == teamSlug ? _self.teamSlug : teamSlug // ignore: cast_nullable_to_non_nullable
as String,teamName: null == teamName ? _self.teamName : teamName // ignore: cast_nullable_to_non_nullable
as String,rideSlug: null == rideSlug ? _self.rideSlug : rideSlug // ignore: cast_nullable_to_non_nullable
as String,rideName: null == rideName ? _self.rideName : rideName // ignore: cast_nullable_to_non_nullable
as String,rideDateTime: null == rideDateTime ? _self.rideDateTime : rideDateTime // ignore: cast_nullable_to_non_nullable
as String,audience: null == audience ? _self.audience : audience // ignore: cast_nullable_to_non_nullable
as String,state: null == state ? _self.state : state // ignore: cast_nullable_to_non_nullable
as String,canWrite: null == canWrite ? _self.canWrite : canWrite // ignore: cast_nullable_to_non_nullable
as bool,canModerate: null == canModerate ? _self.canModerate : canModerate // ignore: cast_nullable_to_non_nullable
as bool,lastSeq: null == lastSeq ? _self.lastSeq : lastSeq // ignore: cast_nullable_to_non_nullable
as int,lastRev: null == lastRev ? _self.lastRev : lastRev // ignore: cast_nullable_to_non_nullable
as int,lastReadSeq: null == lastReadSeq ? _self.lastReadSeq : lastReadSeq // ignore: cast_nullable_to_non_nullable
as int,unread: null == unread ? _self.unread : unread // ignore: cast_nullable_to_non_nullable
as int,followed: null == followed ? _self.followed : followed // ignore: cast_nullable_to_non_nullable
as bool,notifyLevel: null == notifyLevel ? _self.notifyLevel : notifyLevel // ignore: cast_nullable_to_non_nullable
as String,groupId: freezed == groupId ? _self.groupId : groupId // ignore: cast_nullable_to_non_nullable
as String?,groupName: freezed == groupName ? _self.groupName : groupName // ignore: cast_nullable_to_non_nullable
as String?,readerCount: freezed == readerCount ? _self.readerCount : readerCount // ignore: cast_nullable_to_non_nullable
as int?,mutedUntil: freezed == mutedUntil ? _self.mutedUntil : mutedUntil // ignore: cast_nullable_to_non_nullable
as String?,lastMessageAt: freezed == lastMessageAt ? _self.lastMessageAt : lastMessageAt // ignore: cast_nullable_to_non_nullable
as String?,lastMessage: freezed == lastMessage ? _self.lastMessage : lastMessage // ignore: cast_nullable_to_non_nullable
as MessageDto?,
  ));
}
/// Create a copy of ConversationDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MessageDtoCopyWith<$Res>? get lastMessage {
    if (_self.lastMessage == null) {
    return null;
  }

  return $MessageDtoCopyWith<$Res>(_self.lastMessage!, (value) {
    return _then(_self.copyWith(lastMessage: value));
  });
}
}


/// Adds pattern-matching-related methods to [ConversationDto].
extension ConversationDtoPatterns on ConversationDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ConversationDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ConversationDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ConversationDto value)  $default,){
final _that = this;
switch (_that) {
case _ConversationDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ConversationDto value)?  $default,){
final _that = this;
switch (_that) {
case _ConversationDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  String teamSlug,  String teamName,  String rideSlug,  String rideName,  String rideDateTime,  String audience,  String state,  bool canWrite,  bool canModerate,  int lastSeq,  int lastRev,  int lastReadSeq,  int unread,  bool followed,  String notifyLevel,  String? groupId,  String? groupName,  int? readerCount,  String? mutedUntil,  String? lastMessageAt,  MessageDto? lastMessage)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ConversationDto() when $default != null:
return $default(_that.id,_that.teamSlug,_that.teamName,_that.rideSlug,_that.rideName,_that.rideDateTime,_that.audience,_that.state,_that.canWrite,_that.canModerate,_that.lastSeq,_that.lastRev,_that.lastReadSeq,_that.unread,_that.followed,_that.notifyLevel,_that.groupId,_that.groupName,_that.readerCount,_that.mutedUntil,_that.lastMessageAt,_that.lastMessage);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  String teamSlug,  String teamName,  String rideSlug,  String rideName,  String rideDateTime,  String audience,  String state,  bool canWrite,  bool canModerate,  int lastSeq,  int lastRev,  int lastReadSeq,  int unread,  bool followed,  String notifyLevel,  String? groupId,  String? groupName,  int? readerCount,  String? mutedUntil,  String? lastMessageAt,  MessageDto? lastMessage)  $default,) {final _that = this;
switch (_that) {
case _ConversationDto():
return $default(_that.id,_that.teamSlug,_that.teamName,_that.rideSlug,_that.rideName,_that.rideDateTime,_that.audience,_that.state,_that.canWrite,_that.canModerate,_that.lastSeq,_that.lastRev,_that.lastReadSeq,_that.unread,_that.followed,_that.notifyLevel,_that.groupId,_that.groupName,_that.readerCount,_that.mutedUntil,_that.lastMessageAt,_that.lastMessage);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  String teamSlug,  String teamName,  String rideSlug,  String rideName,  String rideDateTime,  String audience,  String state,  bool canWrite,  bool canModerate,  int lastSeq,  int lastRev,  int lastReadSeq,  int unread,  bool followed,  String notifyLevel,  String? groupId,  String? groupName,  int? readerCount,  String? mutedUntil,  String? lastMessageAt,  MessageDto? lastMessage)?  $default,) {final _that = this;
switch (_that) {
case _ConversationDto() when $default != null:
return $default(_that.id,_that.teamSlug,_that.teamName,_that.rideSlug,_that.rideName,_that.rideDateTime,_that.audience,_that.state,_that.canWrite,_that.canModerate,_that.lastSeq,_that.lastRev,_that.lastReadSeq,_that.unread,_that.followed,_that.notifyLevel,_that.groupId,_that.groupName,_that.readerCount,_that.mutedUntil,_that.lastMessageAt,_that.lastMessage);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ConversationDto implements ConversationDto {
  const _ConversationDto({required this.id, required this.teamSlug, required this.teamName, required this.rideSlug, required this.rideName, required this.rideDateTime, required this.audience, required this.state, required this.canWrite, required this.canModerate, required this.lastSeq, required this.lastRev, required this.lastReadSeq, required this.unread, required this.followed, required this.notifyLevel, this.groupId, this.groupName, this.readerCount, this.mutedUntil, this.lastMessageAt, this.lastMessage});
  factory _ConversationDto.fromJson(Map<String, dynamic> json) => _$ConversationDtoFromJson(json);

/// Conversation ID (TSID)
@override final  String id;
/// Slug of its team
@override final  String teamSlug;
/// Name of its team
@override final  String teamName;
/// Slug of the ride it is about
@override final  String rideSlug;
/// Name of the ride it is about
@override final  String rideName;
/// When that ride leaves
@override final  String rideDateTime;
/// Who reads it: TEAM, everybody in it; REGISTERED, the group's people
@override final  String audience;
/// OPEN, or closed by an organizer
@override final  String state;
/// Whether the caller writes in it: false once closed, or 30 days after the ride
@override final  bool canWrite;
/// Whether the caller closes it and deletes anyone's message
@override final  bool canModerate;
/// Place of the last message
@override final  int lastSeq;
/// Number of the last change, for sinceRev
@override final  int lastRev;
/// Place of the last message the caller read
@override final  int lastReadSeq;
/// How many messages they have not read
@override final  int unread;
/// Whether it is about something they take part in: its unread messages count on the badge, the others only show a dot
@override final  bool followed;
/// What is pushed to them, their choice or the default
@override final  String notifyLevel;
/// ID (TSID) of the ride's group; null for the whole ride
@override final  String? groupId;
/// Name of that group; null for the whole ride, or a deleted group
@override final  String? groupName;
/// How many people read it, the caller included; absent from a list
@override final  int? readerCount;
/// Until when they paused the pushes of this conversation
@override final  String? mutedUntil;
/// When the last message was sent
@override final  String? lastMessageAt;
/// The last message; absent outside a list
@override final  MessageDto? lastMessage;

/// Create a copy of ConversationDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ConversationDtoCopyWith<_ConversationDto> get copyWith => __$ConversationDtoCopyWithImpl<_ConversationDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ConversationDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ConversationDto&&(identical(other.id, id) || other.id == id)&&(identical(other.teamSlug, teamSlug) || other.teamSlug == teamSlug)&&(identical(other.teamName, teamName) || other.teamName == teamName)&&(identical(other.rideSlug, rideSlug) || other.rideSlug == rideSlug)&&(identical(other.rideName, rideName) || other.rideName == rideName)&&(identical(other.rideDateTime, rideDateTime) || other.rideDateTime == rideDateTime)&&(identical(other.audience, audience) || other.audience == audience)&&(identical(other.state, state) || other.state == state)&&(identical(other.canWrite, canWrite) || other.canWrite == canWrite)&&(identical(other.canModerate, canModerate) || other.canModerate == canModerate)&&(identical(other.lastSeq, lastSeq) || other.lastSeq == lastSeq)&&(identical(other.lastRev, lastRev) || other.lastRev == lastRev)&&(identical(other.lastReadSeq, lastReadSeq) || other.lastReadSeq == lastReadSeq)&&(identical(other.unread, unread) || other.unread == unread)&&(identical(other.followed, followed) || other.followed == followed)&&(identical(other.notifyLevel, notifyLevel) || other.notifyLevel == notifyLevel)&&(identical(other.groupId, groupId) || other.groupId == groupId)&&(identical(other.groupName, groupName) || other.groupName == groupName)&&(identical(other.readerCount, readerCount) || other.readerCount == readerCount)&&(identical(other.mutedUntil, mutedUntil) || other.mutedUntil == mutedUntil)&&(identical(other.lastMessageAt, lastMessageAt) || other.lastMessageAt == lastMessageAt)&&(identical(other.lastMessage, lastMessage) || other.lastMessage == lastMessage));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hashAll([runtimeType,id,teamSlug,teamName,rideSlug,rideName,rideDateTime,audience,state,canWrite,canModerate,lastSeq,lastRev,lastReadSeq,unread,followed,notifyLevel,groupId,groupName,readerCount,mutedUntil,lastMessageAt,lastMessage]);
}

@override
String toString() {
    return 'ConversationDto(id: $id, teamSlug: $teamSlug, teamName: $teamName, rideSlug: $rideSlug, rideName: $rideName, rideDateTime: $rideDateTime, audience: $audience, state: $state, canWrite: $canWrite, canModerate: $canModerate, lastSeq: $lastSeq, lastRev: $lastRev, lastReadSeq: $lastReadSeq, unread: $unread, followed: $followed, notifyLevel: $notifyLevel, groupId: $groupId, groupName: $groupName, readerCount: $readerCount, mutedUntil: $mutedUntil, lastMessageAt: $lastMessageAt, lastMessage: $lastMessage)';
}


}

/// @nodoc
abstract mixin class _$ConversationDtoCopyWith<$Res> implements $ConversationDtoCopyWith<$Res> {
  factory _$ConversationDtoCopyWith(_ConversationDto value, $Res Function(_ConversationDto) _then) = __$ConversationDtoCopyWithImpl;
@override @useResult
$Res call({
 String id, String teamSlug, String teamName, String rideSlug, String rideName, String rideDateTime, String audience, String state, bool canWrite, bool canModerate, int lastSeq, int lastRev, int lastReadSeq, int unread, bool followed, String notifyLevel, String? groupId, String? groupName, int? readerCount, String? mutedUntil, String? lastMessageAt, MessageDto? lastMessage
});


@override $MessageDtoCopyWith<$Res>? get lastMessage;

}
/// @nodoc
class __$ConversationDtoCopyWithImpl<$Res>
    implements _$ConversationDtoCopyWith<$Res> {
  __$ConversationDtoCopyWithImpl(this._self, this._then);

  final _ConversationDto _self;
  final $Res Function(_ConversationDto) _then;

/// Create a copy of ConversationDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? teamSlug = null,Object? teamName = null,Object? rideSlug = null,Object? rideName = null,Object? rideDateTime = null,Object? audience = null,Object? state = null,Object? canWrite = null,Object? canModerate = null,Object? lastSeq = null,Object? lastRev = null,Object? lastReadSeq = null,Object? unread = null,Object? followed = null,Object? notifyLevel = null,Object? groupId = freezed,Object? groupName = freezed,Object? readerCount = freezed,Object? mutedUntil = freezed,Object? lastMessageAt = freezed,Object? lastMessage = freezed,}) {
  return _then(_ConversationDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,teamSlug: null == teamSlug ? _self.teamSlug : teamSlug // ignore: cast_nullable_to_non_nullable
as String,teamName: null == teamName ? _self.teamName : teamName // ignore: cast_nullable_to_non_nullable
as String,rideSlug: null == rideSlug ? _self.rideSlug : rideSlug // ignore: cast_nullable_to_non_nullable
as String,rideName: null == rideName ? _self.rideName : rideName // ignore: cast_nullable_to_non_nullable
as String,rideDateTime: null == rideDateTime ? _self.rideDateTime : rideDateTime // ignore: cast_nullable_to_non_nullable
as String,audience: null == audience ? _self.audience : audience // ignore: cast_nullable_to_non_nullable
as String,state: null == state ? _self.state : state // ignore: cast_nullable_to_non_nullable
as String,canWrite: null == canWrite ? _self.canWrite : canWrite // ignore: cast_nullable_to_non_nullable
as bool,canModerate: null == canModerate ? _self.canModerate : canModerate // ignore: cast_nullable_to_non_nullable
as bool,lastSeq: null == lastSeq ? _self.lastSeq : lastSeq // ignore: cast_nullable_to_non_nullable
as int,lastRev: null == lastRev ? _self.lastRev : lastRev // ignore: cast_nullable_to_non_nullable
as int,lastReadSeq: null == lastReadSeq ? _self.lastReadSeq : lastReadSeq // ignore: cast_nullable_to_non_nullable
as int,unread: null == unread ? _self.unread : unread // ignore: cast_nullable_to_non_nullable
as int,followed: null == followed ? _self.followed : followed // ignore: cast_nullable_to_non_nullable
as bool,notifyLevel: null == notifyLevel ? _self.notifyLevel : notifyLevel // ignore: cast_nullable_to_non_nullable
as String,groupId: freezed == groupId ? _self.groupId : groupId // ignore: cast_nullable_to_non_nullable
as String?,groupName: freezed == groupName ? _self.groupName : groupName // ignore: cast_nullable_to_non_nullable
as String?,readerCount: freezed == readerCount ? _self.readerCount : readerCount // ignore: cast_nullable_to_non_nullable
as int?,mutedUntil: freezed == mutedUntil ? _self.mutedUntil : mutedUntil // ignore: cast_nullable_to_non_nullable
as String?,lastMessageAt: freezed == lastMessageAt ? _self.lastMessageAt : lastMessageAt // ignore: cast_nullable_to_non_nullable
as String?,lastMessage: freezed == lastMessage ? _self.lastMessage : lastMessage // ignore: cast_nullable_to_non_nullable
as MessageDto?,
  ));
}

/// Create a copy of ConversationDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MessageDtoCopyWith<$Res>? get lastMessage {
    if (_self.lastMessage == null) {
    return null;
  }

  return $MessageDtoCopyWith<$Res>(_self.lastMessage!, (value) {
    return _then(_self.copyWith(lastMessage: value));
  });
}
}

// dart format on
