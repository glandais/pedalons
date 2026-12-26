// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'message_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$MessageRequest {

/// Drawn by the device for this message and kept until it is answered: sent again under the same id, it is still one message
 String get clientId;/// The text, plain
 String get text;/// Place (seq) of the message it answers
 int? get replyToSeq;
/// Create a copy of MessageRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$MessageRequestCopyWith<MessageRequest> get copyWith => _$MessageRequestCopyWithImpl<MessageRequest>(this as MessageRequest, _$identity);

  /// Serializes this MessageRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as MessageRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is MessageRequest&&(identical(other.clientId, _this.clientId) || other.clientId == _this.clientId)&&(identical(other.text, _this.text) || other.text == _this.text)&&(identical(other.replyToSeq, _this.replyToSeq) || other.replyToSeq == _this.replyToSeq));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as MessageRequest;
  return Object.hash(runtimeType,_this.clientId,_this.text,_this.replyToSeq);
}

@override
String toString() {
  final _this = this as MessageRequest;
  return 'MessageRequest(clientId: ${_this.clientId}, text: ${_this.text}, replyToSeq: ${_this.replyToSeq})';
}


}

/// @nodoc
abstract mixin class $MessageRequestCopyWith<$Res>  {
  factory $MessageRequestCopyWith(MessageRequest value, $Res Function(MessageRequest) _then) = _$MessageRequestCopyWithImpl;
@useResult
$Res call({
 String clientId, String text, int? replyToSeq
});




}
/// @nodoc
class _$MessageRequestCopyWithImpl<$Res>
    implements $MessageRequestCopyWith<$Res> {
  _$MessageRequestCopyWithImpl(this._self, this._then);

  final MessageRequest _self;
  final $Res Function(MessageRequest) _then;

/// Create a copy of MessageRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? clientId = null,Object? text = null,Object? replyToSeq = freezed,}) {
  return _then(MessageRequest(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,replyToSeq: freezed == replyToSeq ? _self.replyToSeq : replyToSeq // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}

}


/// Adds pattern-matching-related methods to [MessageRequest].
extension MessageRequestPatterns on MessageRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _MessageRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _MessageRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _MessageRequest value)  $default,){
final _that = this;
switch (_that) {
case _MessageRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _MessageRequest value)?  $default,){
final _that = this;
switch (_that) {
case _MessageRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String clientId,  String text,  int? replyToSeq)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _MessageRequest() when $default != null:
return $default(_that.clientId,_that.text,_that.replyToSeq);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String clientId,  String text,  int? replyToSeq)  $default,) {final _that = this;
switch (_that) {
case _MessageRequest():
return $default(_that.clientId,_that.text,_that.replyToSeq);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String clientId,  String text,  int? replyToSeq)?  $default,) {final _that = this;
switch (_that) {
case _MessageRequest() when $default != null:
return $default(_that.clientId,_that.text,_that.replyToSeq);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _MessageRequest implements MessageRequest {
  const _MessageRequest({required this.clientId, required this.text, this.replyToSeq});
  factory _MessageRequest.fromJson(Map<String, dynamic> json) => _$MessageRequestFromJson(json);

/// Drawn by the device for this message and kept until it is answered: sent again under the same id, it is still one message
@override final  String clientId;
/// The text, plain
@override final  String text;
/// Place (seq) of the message it answers
@override final  int? replyToSeq;

/// Create a copy of MessageRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$MessageRequestCopyWith<_MessageRequest> get copyWith => __$MessageRequestCopyWithImpl<_MessageRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$MessageRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _MessageRequest&&(identical(other.clientId, clientId) || other.clientId == clientId)&&(identical(other.text, text) || other.text == text)&&(identical(other.replyToSeq, replyToSeq) || other.replyToSeq == replyToSeq));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,clientId,text,replyToSeq);
}

@override
String toString() {
    return 'MessageRequest(clientId: $clientId, text: $text, replyToSeq: $replyToSeq)';
}


}

/// @nodoc
abstract mixin class _$MessageRequestCopyWith<$Res> implements $MessageRequestCopyWith<$Res> {
  factory _$MessageRequestCopyWith(_MessageRequest value, $Res Function(_MessageRequest) _then) = __$MessageRequestCopyWithImpl;
@override @useResult
$Res call({
 String clientId, String text, int? replyToSeq
});




}
/// @nodoc
class __$MessageRequestCopyWithImpl<$Res>
    implements _$MessageRequestCopyWith<$Res> {
  __$MessageRequestCopyWithImpl(this._self, this._then);

  final _MessageRequest _self;
  final $Res Function(_MessageRequest) _then;

/// Create a copy of MessageRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? clientId = null,Object? text = null,Object? replyToSeq = freezed,}) {
  return _then(_MessageRequest(
clientId: null == clientId ? _self.clientId : clientId // ignore: cast_nullable_to_non_nullable
as String,text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,replyToSeq: freezed == replyToSeq ? _self.replyToSeq : replyToSeq // ignore: cast_nullable_to_non_nullable
as int?,
  ));
}


}

// dart format on
