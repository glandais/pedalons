// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'message_edit_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$MessageEditRequest {

/// The text, plain
 String get text;
/// Create a copy of MessageEditRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$MessageEditRequestCopyWith<MessageEditRequest> get copyWith => _$MessageEditRequestCopyWithImpl<MessageEditRequest>(this as MessageEditRequest, _$identity);

  /// Serializes this MessageEditRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as MessageEditRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is MessageEditRequest&&(identical(other.text, _this.text) || other.text == _this.text));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as MessageEditRequest;
  return Object.hash(runtimeType,_this.text);
}

@override
String toString() {
  final _this = this as MessageEditRequest;
  return 'MessageEditRequest(text: ${_this.text})';
}


}

/// @nodoc
abstract mixin class $MessageEditRequestCopyWith<$Res>  {
  factory $MessageEditRequestCopyWith(MessageEditRequest value, $Res Function(MessageEditRequest) _then) = _$MessageEditRequestCopyWithImpl;
@useResult
$Res call({
 String text
});




}
/// @nodoc
class _$MessageEditRequestCopyWithImpl<$Res>
    implements $MessageEditRequestCopyWith<$Res> {
  _$MessageEditRequestCopyWithImpl(this._self, this._then);

  final MessageEditRequest _self;
  final $Res Function(MessageEditRequest) _then;

/// Create a copy of MessageEditRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? text = null,}) {
  return _then(MessageEditRequest(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [MessageEditRequest].
extension MessageEditRequestPatterns on MessageEditRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _MessageEditRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _MessageEditRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _MessageEditRequest value)  $default,){
final _that = this;
switch (_that) {
case _MessageEditRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _MessageEditRequest value)?  $default,){
final _that = this;
switch (_that) {
case _MessageEditRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String text)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _MessageEditRequest() when $default != null:
return $default(_that.text);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String text)  $default,) {final _that = this;
switch (_that) {
case _MessageEditRequest():
return $default(_that.text);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String text)?  $default,) {final _that = this;
switch (_that) {
case _MessageEditRequest() when $default != null:
return $default(_that.text);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _MessageEditRequest implements MessageEditRequest {
  const _MessageEditRequest({required this.text});
  factory _MessageEditRequest.fromJson(Map<String, dynamic> json) => _$MessageEditRequestFromJson(json);

/// The text, plain
@override final  String text;

/// Create a copy of MessageEditRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$MessageEditRequestCopyWith<_MessageEditRequest> get copyWith => __$MessageEditRequestCopyWithImpl<_MessageEditRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$MessageEditRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _MessageEditRequest&&(identical(other.text, text) || other.text == text));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,text);
}

@override
String toString() {
    return 'MessageEditRequest(text: $text)';
}


}

/// @nodoc
abstract mixin class _$MessageEditRequestCopyWith<$Res> implements $MessageEditRequestCopyWith<$Res> {
  factory _$MessageEditRequestCopyWith(_MessageEditRequest value, $Res Function(_MessageEditRequest) _then) = __$MessageEditRequestCopyWithImpl;
@override @useResult
$Res call({
 String text
});




}
/// @nodoc
class __$MessageEditRequestCopyWithImpl<$Res>
    implements _$MessageEditRequestCopyWith<$Res> {
  __$MessageEditRequestCopyWithImpl(this._self, this._then);

  final _MessageEditRequest _self;
  final $Res Function(_MessageEditRequest) _then;

/// Create a copy of MessageEditRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? text = null,}) {
  return _then(_MessageEditRequest(
text: null == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
