// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'message_event_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$MessageEventDto {

/// ID (TSID) of the conversation
 String get conversationId;/// Number of the change: ask for sinceRev unless you are already there. Absent when only the person's own reading mark moved
 int? get rev;
/// Create a copy of MessageEventDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$MessageEventDtoCopyWith<MessageEventDto> get copyWith => _$MessageEventDtoCopyWithImpl<MessageEventDto>(this as MessageEventDto, _$identity);

  /// Serializes this MessageEventDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as MessageEventDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is MessageEventDto&&(identical(other.conversationId, _this.conversationId) || other.conversationId == _this.conversationId)&&(identical(other.rev, _this.rev) || other.rev == _this.rev));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as MessageEventDto;
  return Object.hash(runtimeType,_this.conversationId,_this.rev);
}

@override
String toString() {
  final _this = this as MessageEventDto;
  return 'MessageEventDto(conversationId: ${_this.conversationId}, rev: ${_this.rev})';
}


}

/// @nodoc
abstract mixin class $MessageEventDtoCopyWith<$Res>  {
  factory $MessageEventDtoCopyWith(MessageEventDto value, $Res Function(MessageEventDto) _then) = _$MessageEventDtoCopyWithImpl;
@useResult
$Res call({
 String conversationId, int? rev
});




}
/// @nodoc
class _$MessageEventDtoCopyWithImpl<$Res>
    implements $MessageEventDtoCopyWith<$Res> {
  _$MessageEventDtoCopyWithImpl(this._self, this._then);

  final MessageEventDto _self;
  final $Res Function(MessageEventDto) _then;

/// Create a copy of MessageEventDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? conversationId = null,Object? rev = freezed,}) {
  return _then(MessageEventDto(
conversationId: null == conversationId ? _self.conversationId : conversationId // ignore: cast_nullable_to_non_nullable
as String,rev: freezed == rev ? _self.rev : rev // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}

}


/// Adds pattern-matching-related methods to [MessageEventDto].
extension MessageEventDtoPatterns on MessageEventDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _MessageEventDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _MessageEventDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _MessageEventDto value)  $default,){
final _that = this;
switch (_that) {
case _MessageEventDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _MessageEventDto value)?  $default,){
final _that = this;
switch (_that) {
case _MessageEventDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String conversationId,  int? rev)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _MessageEventDto() when $default != null:
return $default(_that.conversationId,_that.rev);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String conversationId,  int? rev)  $default,) {final _that = this;
switch (_that) {
case _MessageEventDto():
return $default(_that.conversationId,_that.rev);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String conversationId,  int? rev)?  $default,) {final _that = this;
switch (_that) {
case _MessageEventDto() when $default != null:
return $default(_that.conversationId,_that.rev);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _MessageEventDto implements MessageEventDto {
  const _MessageEventDto({required this.conversationId, this.rev});
  factory _MessageEventDto.fromJson(Map<String, dynamic> json) => _$MessageEventDtoFromJson(json);

/// ID (TSID) of the conversation
@override final  String conversationId;
/// Number of the change: ask for sinceRev unless you are already there. Absent when only the person's own reading mark moved
@override final  int? rev;

/// Create a copy of MessageEventDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$MessageEventDtoCopyWith<_MessageEventDto> get copyWith => __$MessageEventDtoCopyWithImpl<_MessageEventDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$MessageEventDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _MessageEventDto&&(identical(other.conversationId, conversationId) || other.conversationId == conversationId)&&(identical(other.rev, rev) || other.rev == rev));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,conversationId,rev);
}

@override
String toString() {
    return 'MessageEventDto(conversationId: $conversationId, rev: $rev)';
}


}

/// @nodoc
abstract mixin class _$MessageEventDtoCopyWith<$Res> implements $MessageEventDtoCopyWith<$Res> {
  factory _$MessageEventDtoCopyWith(_MessageEventDto value, $Res Function(_MessageEventDto) _then) = __$MessageEventDtoCopyWithImpl;
@override @useResult
$Res call({
 String conversationId, int? rev
});




}
/// @nodoc
class __$MessageEventDtoCopyWithImpl<$Res>
    implements _$MessageEventDtoCopyWith<$Res> {
  __$MessageEventDtoCopyWithImpl(this._self, this._then);

  final _MessageEventDto _self;
  final $Res Function(_MessageEventDto) _then;

/// Create a copy of MessageEventDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? conversationId = null,Object? rev = freezed,}) {
  return _then(_MessageEventDto(
conversationId: null == conversationId ? _self.conversationId : conversationId // ignore: cast_nullable_to_non_nullable
as String,rev: freezed == rev ? _self.rev : rev // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}


}

// dart format on
