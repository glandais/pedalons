// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'message_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$MessageDto {

/// Message ID (TSID)
 String get id;/// Its place in the conversation, without a gap
 int get seq;/// Number of its last change
 int get rev;/// What it is
 String get kind;/// When it was sent
 String get createdAt;/// Who wrote it; null for a line of the site itself
 PublicUserDto? get author;/// The id its author's device drew for it; to its author only
 String? get clientId;/// Its text, plain; null when mask says why it is not shown
 String? get text;/// Place of the message it answers
 int? get replyToSeq;/// When its author last corrected it
 String? get editedAt;/// Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked
 String? get mask;
/// Create a copy of MessageDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$MessageDtoCopyWith<MessageDto> get copyWith => _$MessageDtoCopyWithImpl<MessageDto>(this as MessageDto, _$identity);

  /// Serializes this MessageDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as MessageDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is MessageDto&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.seq, _this.seq) || other.seq == _this.seq)&&(identical(other.rev, _this.rev) || other.rev == _this.rev)&&(identical(other.kind, _this.kind) || other.kind == _this.kind)&&(identical(other.createdAt, _this.createdAt) || other.createdAt == _this.createdAt)&&(identical(other.author, _this.author) || other.author == _this.author)&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId)&&(identical(other.text, _this.text) || other.text == _this.text)&&(identical(other.replyToSeq, _this.replyToSeq) || other.replyToSeq == _this.replyToSeq)&&(identical(other.editedAt, _this.editedAt) || other.editedAt == _this.editedAt)&&(identical(other.mask, _this.mask) || other.mask == _this.mask));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as MessageDto;
  return Object.hash(runtimeType,_this.id,_this.seq,_this.rev,_this.kind,_this.createdAt,_this.author,_this.clientId,_this.text,_this.replyToSeq,_this.editedAt,_this.mask);
}

@override
String toString() {
  final _this = this as MessageDto;
  return 'MessageDto(id: ${_this.id}, seq: ${_this.seq}, rev: ${_this.rev}, kind: ${_this.kind}, createdAt: ${_this.createdAt}, author: ${_this.author}, clientId: ${_this.clientId}, text: ${_this.text}, replyToSeq: ${_this.replyToSeq}, editedAt: ${_this.editedAt}, mask: ${_this.mask})';
}


}

/// @nodoc
abstract mixin class $MessageDtoCopyWith<$Res>  {
  factory $MessageDtoCopyWith(MessageDto value, $Res Function(MessageDto) _then) = _$MessageDtoCopyWithImpl;
@useResult
$Res call({
 String id, int seq, int rev, String kind, String createdAt, PublicUserDto? author, String? clientId, String? text, int? replyToSeq, String? editedAt, String? mask
});


$PublicUserDtoCopyWith<$Res>? get author;

}
/// @nodoc
class _$MessageDtoCopyWithImpl<$Res>
    implements $MessageDtoCopyWith<$Res> {
  _$MessageDtoCopyWithImpl(this._self, this._then);

  final MessageDto _self;
  final $Res Function(MessageDto) _then;

/// Create a copy of MessageDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? id = null,Object? seq = null,Object? rev = null,Object? kind = null,Object? createdAt = null,Object? author = freezed,Object? clientId = freezed,Object? text = freezed,Object? replyToSeq = freezed,Object? editedAt = freezed,Object? mask = freezed,}) {
  return _then(MessageDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,seq: null == seq ? _self.seq : seq // ignore: cast_nullable_to_non_nullable
as int,rev: null == rev ? _self.rev : rev // ignore: cast_nullable_to_non_nullable
as int,kind: null == kind ? _self.kind : kind // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,author: freezed == author ? _self.author : author // ignore: cast_nullable_to_non_nullable
as PublicUserDto?,clientId: freezed == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String?,text: freezed == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String?,replyToSeq: freezed == replyToSeq ? _self.replyToSeq : replyToSeq // ignore: cast_nullable_to_non_nullable
as int?,editedAt: freezed == editedAt ? _self.editedAt : editedAt // ignore: cast_nullable_to_non_nullable
as String?,mask: freezed == mask ? _self.mask : mask // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}
/// Create a copy of MessageDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PublicUserDtoCopyWith<$Res>? get author {
    if (_self.author == null) {
    return null;
  }

  return $PublicUserDtoCopyWith<$Res>(_self.author!, (value) {
    return _then(_self.copyWith(author: value));
  });
}
}


/// Adds pattern-matching-related methods to [MessageDto].
extension MessageDtoPatterns on MessageDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _MessageDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _MessageDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _MessageDto value)  $default,){
final _that = this;
switch (_that) {
case _MessageDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _MessageDto value)?  $default,){
final _that = this;
switch (_that) {
case _MessageDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String id,  int seq,  int rev,  String kind,  String createdAt,  PublicUserDto? author,  String? clientId,  String? text,  int? replyToSeq,  String? editedAt,  String? mask)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _MessageDto() when $default != null:
return $default(_that.id,_that.seq,_that.rev,_that.kind,_that.createdAt,_that.author,_that.clientId,_that.text,_that.replyToSeq,_that.editedAt,_that.mask);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String id,  int seq,  int rev,  String kind,  String createdAt,  PublicUserDto? author,  String? clientId,  String? text,  int? replyToSeq,  String? editedAt,  String? mask)  $default,) {final _that = this;
switch (_that) {
case _MessageDto():
return $default(_that.id,_that.seq,_that.rev,_that.kind,_that.createdAt,_that.author,_that.clientId,_that.text,_that.replyToSeq,_that.editedAt,_that.mask);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String id,  int seq,  int rev,  String kind,  String createdAt,  PublicUserDto? author,  String? clientId,  String? text,  int? replyToSeq,  String? editedAt,  String? mask)?  $default,) {final _that = this;
switch (_that) {
case _MessageDto() when $default != null:
return $default(_that.id,_that.seq,_that.rev,_that.kind,_that.createdAt,_that.author,_that.clientId,_that.text,_that.replyToSeq,_that.editedAt,_that.mask);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _MessageDto implements MessageDto {
  const _MessageDto({required this.id, required this.seq, required this.rev, required this.kind, required this.createdAt, this.author, this.clientId, this.text, this.replyToSeq, this.editedAt, this.mask});
  factory _MessageDto.fromJson(Map<String, dynamic> json) => _$MessageDtoFromJson(json);

/// Message ID (TSID)
@override final  String id;
/// Its place in the conversation, without a gap
@override final  int seq;
/// Number of its last change
@override final  int rev;
/// What it is
@override final  String kind;
/// When it was sent
@override final  String createdAt;
/// Who wrote it; null for a line of the site itself
@override final  PublicUserDto? author;
/// The id its author's device drew for it; to its author only
@override final  String? clientId;
/// Its text, plain; null when mask says why it is not shown
@override final  String? text;
/// Place of the message it answers
@override final  int? replyToSeq;
/// When its author last corrected it
@override final  String? editedAt;
/// Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked
@override final  String? mask;

/// Create a copy of MessageDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$MessageDtoCopyWith<_MessageDto> get copyWith => __$MessageDtoCopyWithImpl<_MessageDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$MessageDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _MessageDto&&(identical(other.id, id) || other.id == id)&&(identical(other.seq, seq) || other.seq == seq)&&(identical(other.rev, rev) || other.rev == rev)&&(identical(other.kind, kind) || other.kind == kind)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.author, author) || other.author == author)&&(identical(other.clientId, clientId) || other.clientId == clientId)&&(identical(other.text, text) || other.text == text)&&(identical(other.replyToSeq, replyToSeq) || other.replyToSeq == replyToSeq)&&(identical(other.editedAt, editedAt) || other.editedAt == editedAt)&&(identical(other.mask, mask) || other.mask == mask));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,id,seq,rev,kind,createdAt,author,clientId,text,replyToSeq,editedAt,mask);
}

@override
String toString() {
    return 'MessageDto(id: $id, seq: $seq, rev: $rev, kind: $kind, createdAt: $createdAt, author: $author, clientId: $clientId, text: $text, replyToSeq: $replyToSeq, editedAt: $editedAt, mask: $mask)';
}


}

/// @nodoc
abstract mixin class _$MessageDtoCopyWith<$Res> implements $MessageDtoCopyWith<$Res> {
  factory _$MessageDtoCopyWith(_MessageDto value, $Res Function(_MessageDto) _then) = __$MessageDtoCopyWithImpl;
@override @useResult
$Res call({
 String id, int seq, int rev, String kind, String createdAt, PublicUserDto? author, String? clientId, String? text, int? replyToSeq, String? editedAt, String? mask
});


@override $PublicUserDtoCopyWith<$Res>? get author;

}
/// @nodoc
class __$MessageDtoCopyWithImpl<$Res>
    implements _$MessageDtoCopyWith<$Res> {
  __$MessageDtoCopyWithImpl(this._self, this._then);

  final _MessageDto _self;
  final $Res Function(_MessageDto) _then;

/// Create a copy of MessageDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? id = null,Object? seq = null,Object? rev = null,Object? kind = null,Object? createdAt = null,Object? author = freezed,Object? clientId = freezed,Object? text = freezed,Object? replyToSeq = freezed,Object? editedAt = freezed,Object? mask = freezed,}) {
  return _then(_MessageDto(
id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,seq: null == seq ? _self.seq : seq // ignore: cast_nullable_to_non_nullable
as int,rev: null == rev ? _self.rev : rev // ignore: cast_nullable_to_non_nullable
as int,kind: null == kind ? _self.kind : kind // ignore: cast_nullable_to_non_nullable
as String,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,author: freezed == author ? _self.author : author // ignore: cast_nullable_to_non_nullable
as PublicUserDto?,clientId: freezed == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String?,text: freezed == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String?,replyToSeq: freezed == replyToSeq ? _self.replyToSeq : replyToSeq // ignore: cast_nullable_to_non_nullable
as int?,editedAt: freezed == editedAt ? _self.editedAt : editedAt // ignore: cast_nullable_to_non_nullable
as String?,mask: freezed == mask ? _self.mask : mask // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

/// Create a copy of MessageDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PublicUserDtoCopyWith<$Res>? get author {
    if (_self.author == null) {
    return null;
  }

  return $PublicUserDtoCopyWith<$Res>(_self.author!, (value) {
    return _then(_self.copyWith(author: value));
  });
}
}

// dart format on
