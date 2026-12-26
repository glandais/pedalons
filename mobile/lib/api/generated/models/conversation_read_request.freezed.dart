// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'conversation_read_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ConversationReadRequest {

/// Place (seq) of the last message read; never goes back
 int get seq;
/// Create a copy of ConversationReadRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ConversationReadRequestCopyWith<ConversationReadRequest> get copyWith => _$ConversationReadRequestCopyWithImpl<ConversationReadRequest>(this as ConversationReadRequest, _$identity);

  /// Serializes this ConversationReadRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ConversationReadRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ConversationReadRequest&&(identical(other.seq, _this.seq) || other.seq == _this.seq));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ConversationReadRequest;
  return Object.hash(runtimeType,_this.seq);
}

@override
String toString() {
  final _this = this as ConversationReadRequest;
  return 'ConversationReadRequest(seq: ${_this.seq})';
}


}

/// @nodoc
abstract mixin class $ConversationReadRequestCopyWith<$Res>  {
  factory $ConversationReadRequestCopyWith(ConversationReadRequest value, $Res Function(ConversationReadRequest) _then) = _$ConversationReadRequestCopyWithImpl;
@useResult
$Res call({
 int seq
});




}
/// @nodoc
class _$ConversationReadRequestCopyWithImpl<$Res>
    implements $ConversationReadRequestCopyWith<$Res> {
  _$ConversationReadRequestCopyWithImpl(this._self, this._then);

  final ConversationReadRequest _self;
  final $Res Function(ConversationReadRequest) _then;

/// Create a copy of ConversationReadRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? seq = null,}) {
  return _then(ConversationReadRequest(
seq: null == seq ? _self.seq : seq // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [ConversationReadRequest].
extension ConversationReadRequestPatterns on ConversationReadRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ConversationReadRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ConversationReadRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ConversationReadRequest value)  $default,){
final _that = this;
switch (_that) {
case _ConversationReadRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ConversationReadRequest value)?  $default,){
final _that = this;
switch (_that) {
case _ConversationReadRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( int seq)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ConversationReadRequest() when $default != null:
return $default(_that.seq);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( int seq)  $default,) {final _that = this;
switch (_that) {
case _ConversationReadRequest():
return $default(_that.seq);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( int seq)?  $default,) {final _that = this;
switch (_that) {
case _ConversationReadRequest() when $default != null:
return $default(_that.seq);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ConversationReadRequest implements ConversationReadRequest {
  const _ConversationReadRequest({required this.seq});
  factory _ConversationReadRequest.fromJson(Map<String, dynamic> json) => _$ConversationReadRequestFromJson(json);

/// Place (seq) of the last message read; never goes back
@override final  int seq;

/// Create a copy of ConversationReadRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ConversationReadRequestCopyWith<_ConversationReadRequest> get copyWith => __$ConversationReadRequestCopyWithImpl<_ConversationReadRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ConversationReadRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ConversationReadRequest&&(identical(other.seq, seq) || other.seq == seq));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,seq);
}

@override
String toString() {
    return 'ConversationReadRequest(seq: $seq)';
}


}

/// @nodoc
abstract mixin class _$ConversationReadRequestCopyWith<$Res> implements $ConversationReadRequestCopyWith<$Res> {
  factory _$ConversationReadRequestCopyWith(_ConversationReadRequest value, $Res Function(_ConversationReadRequest) _then) = __$ConversationReadRequestCopyWithImpl;
@override @useResult
$Res call({
 int seq
});




}
/// @nodoc
class __$ConversationReadRequestCopyWithImpl<$Res>
    implements _$ConversationReadRequestCopyWith<$Res> {
  __$ConversationReadRequestCopyWithImpl(this._self, this._then);

  final _ConversationReadRequest _self;
  final $Res Function(_ConversationReadRequest) _then;

/// Create a copy of ConversationReadRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? seq = null,}) {
  return _then(_ConversationReadRequest(
seq: null == seq ? _self.seq : seq // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
