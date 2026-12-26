// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'messages_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$MessagesResponse {

/// With sinceRev only: too much changed, or the client is ahead of the server. Drop everything held of this conversation and read its last page again; messages is then empty
 bool get reset;/// What to pass as sinceRev next time
 int get rev;/// The first message still kept: nothing to ask for before it
 int get firstSeq;/// The last message
 int get lastSeq;/// A page: most recent first. Changes: in the order they happened, each message once, as it is now
 List<MessageDto> get messages;
/// Create a copy of MessagesResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$MessagesResponseCopyWith<MessagesResponse> get copyWith => _$MessagesResponseCopyWithImpl<MessagesResponse>(this as MessagesResponse, _$identity);

  /// Serializes this MessagesResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as MessagesResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is MessagesResponse&&(identical(other.reset, _this.reset) || other.reset == _this.reset)&&(identical(other.rev, _this.rev) || other.rev == _this.rev)&&(identical(other.firstSeq, _this.firstSeq) || other.firstSeq == _this.firstSeq)&&(identical(other.lastSeq, _this.lastSeq) || other.lastSeq == _this.lastSeq)&&const DeepCollectionEquality().equals(other.messages, _this.messages));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as MessagesResponse;
  return Object.hash(runtimeType,_this.reset,_this.rev,_this.firstSeq,_this.lastSeq,const DeepCollectionEquality().hash(_this.messages));
}

@override
String toString() {
  final _this = this as MessagesResponse;
  return 'MessagesResponse(reset: ${_this.reset}, rev: ${_this.rev}, firstSeq: ${_this.firstSeq}, lastSeq: ${_this.lastSeq}, messages: ${_this.messages})';
}


}

/// @nodoc
abstract mixin class $MessagesResponseCopyWith<$Res>  {
  factory $MessagesResponseCopyWith(MessagesResponse value, $Res Function(MessagesResponse) _then) = _$MessagesResponseCopyWithImpl;
@useResult
$Res call({
 bool reset, int rev, int firstSeq, int lastSeq, List<MessageDto> messages
});




}
/// @nodoc
class _$MessagesResponseCopyWithImpl<$Res>
    implements $MessagesResponseCopyWith<$Res> {
  _$MessagesResponseCopyWithImpl(this._self, this._then);

  final MessagesResponse _self;
  final $Res Function(MessagesResponse) _then;

/// Create a copy of MessagesResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? reset = null,Object? rev = null,Object? firstSeq = null,Object? lastSeq = null,Object? messages = null,}) {
  return _then(MessagesResponse(
reset: null == reset ? _self.reset : reset // ignore: cast_nullable_to_non_nullable
as bool,rev: null == rev ? _self.rev : rev // ignore: cast_nullable_to_non_nullable
as int,firstSeq: null == firstSeq ? _self.firstSeq : firstSeq // ignore: cast_nullable_to_non_nullable
as int,lastSeq: null == lastSeq ? _self.lastSeq : lastSeq // ignore: cast_nullable_to_non_nullable
as int,messages: null == messages ? _self.messages : messages // ignore: cast_nullable_to_non_nullable
as List<MessageDto>,
  ));
}

}


/// Adds pattern-matching-related methods to [MessagesResponse].
extension MessagesResponsePatterns on MessagesResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _MessagesResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _MessagesResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _MessagesResponse value)  $default,){
final _that = this;
switch (_that) {
case _MessagesResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _MessagesResponse value)?  $default,){
final _that = this;
switch (_that) {
case _MessagesResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool reset,  int rev,  int firstSeq,  int lastSeq,  List<MessageDto> messages)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _MessagesResponse() when $default != null:
return $default(_that.reset,_that.rev,_that.firstSeq,_that.lastSeq,_that.messages);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool reset,  int rev,  int firstSeq,  int lastSeq,  List<MessageDto> messages)  $default,) {final _that = this;
switch (_that) {
case _MessagesResponse():
return $default(_that.reset,_that.rev,_that.firstSeq,_that.lastSeq,_that.messages);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool reset,  int rev,  int firstSeq,  int lastSeq,  List<MessageDto> messages)?  $default,) {final _that = this;
switch (_that) {
case _MessagesResponse() when $default != null:
return $default(_that.reset,_that.rev,_that.firstSeq,_that.lastSeq,_that.messages);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _MessagesResponse implements MessagesResponse {
  const _MessagesResponse({required this.reset, required this.rev, required this.firstSeq, required this.lastSeq, required  List<MessageDto> messages}): _messages = messages;
  factory _MessagesResponse.fromJson(Map<String, dynamic> json) => _$MessagesResponseFromJson(json);

/// With sinceRev only: too much changed, or the client is ahead of the server. Drop everything held of this conversation and read its last page again; messages is then empty
@override final  bool reset;
/// What to pass as sinceRev next time
@override final  int rev;
/// The first message still kept: nothing to ask for before it
@override final  int firstSeq;
/// The last message
@override final  int lastSeq;
/// A page: most recent first. Changes: in the order they happened, each message once, as it is now
 final  List<MessageDto> _messages;
/// A page: most recent first. Changes: in the order they happened, each message once, as it is now
@override List<MessageDto> get messages {
  if (_messages is EqualUnmodifiableListView) return _messages;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_messages);
}


/// Create a copy of MessagesResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$MessagesResponseCopyWith<_MessagesResponse> get copyWith => __$MessagesResponseCopyWithImpl<_MessagesResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$MessagesResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _MessagesResponse&&(identical(other.reset, reset) || other.reset == reset)&&(identical(other.rev, rev) || other.rev == rev)&&(identical(other.firstSeq, firstSeq) || other.firstSeq == firstSeq)&&(identical(other.lastSeq, lastSeq) || other.lastSeq == lastSeq)&&const DeepCollectionEquality().equals(other.messages, _messages));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,reset,rev,firstSeq,lastSeq,const DeepCollectionEquality().hash(_messages));
}

@override
String toString() {
    return 'MessagesResponse(reset: $reset, rev: $rev, firstSeq: $firstSeq, lastSeq: $lastSeq, messages: $messages)';
}


}

/// @nodoc
abstract mixin class _$MessagesResponseCopyWith<$Res> implements $MessagesResponseCopyWith<$Res> {
  factory _$MessagesResponseCopyWith(_MessagesResponse value, $Res Function(_MessagesResponse) _then) = __$MessagesResponseCopyWithImpl;
@override @useResult
$Res call({
 bool reset, int rev, int firstSeq, int lastSeq, List<MessageDto> messages
});




}
/// @nodoc
class __$MessagesResponseCopyWithImpl<$Res>
    implements _$MessagesResponseCopyWith<$Res> {
  __$MessagesResponseCopyWithImpl(this._self, this._then);

  final _MessagesResponse _self;
  final $Res Function(_MessagesResponse) _then;

/// Create a copy of MessagesResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? reset = null,Object? rev = null,Object? firstSeq = null,Object? lastSeq = null,Object? messages = null,}) {
  return _then(_MessagesResponse(
reset: null == reset ? _self.reset : reset // ignore: cast_nullable_to_non_nullable
as bool,rev: null == rev ? _self.rev : rev // ignore: cast_nullable_to_non_nullable
as int,firstSeq: null == firstSeq ? _self.firstSeq : firstSeq // ignore: cast_nullable_to_non_nullable
as int,lastSeq: null == lastSeq ? _self.lastSeq : lastSeq // ignore: cast_nullable_to_non_nullable
as int,messages: null == messages ? _self._messages : messages // ignore: cast_nullable_to_non_nullable
as List<MessageDto>,
  ));
}


}

// dart format on
