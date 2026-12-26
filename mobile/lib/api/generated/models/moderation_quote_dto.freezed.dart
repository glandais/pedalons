// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'moderation_quote_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ModerationQuoteDto {

/// Name of its author when it was reported
 String get authorName;/// When it was sent
 String get sentAt;/// Whether it is the reported one
 bool get reported;/// Its text; null when the reporter did not see it (deleted, hidden)
 String? get text;
/// Create a copy of ModerationQuoteDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ModerationQuoteDtoCopyWith<ModerationQuoteDto> get copyWith => _$ModerationQuoteDtoCopyWithImpl<ModerationQuoteDto>(this as ModerationQuoteDto, _$identity);

  /// Serializes this ModerationQuoteDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ModerationQuoteDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ModerationQuoteDto&&(identical(other.authorName, _this.authorName) || other.authorName == _this.authorName)&&(identical(other.sentAt, _this.sentAt) || other.sentAt == _this.sentAt)&&(identical(other.reported, _this.reported) || other.reported == _this.reported)&&(identical(other.text, _this.text) || other.text == _this.text));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ModerationQuoteDto;
  return Object.hash(runtimeType,_this.authorName,_this.sentAt,_this.reported,_this.text);
}

@override
String toString() {
  final _this = this as ModerationQuoteDto;
  return 'ModerationQuoteDto(authorName: ${_this.authorName}, sentAt: ${_this.sentAt}, reported: ${_this.reported}, text: ${_this.text})';
}


}

/// @nodoc
abstract mixin class $ModerationQuoteDtoCopyWith<$Res>  {
  factory $ModerationQuoteDtoCopyWith(ModerationQuoteDto value, $Res Function(ModerationQuoteDto) _then) = _$ModerationQuoteDtoCopyWithImpl;
@useResult
$Res call({
 String authorName, String sentAt, bool reported, String? text
});




}
/// @nodoc
class _$ModerationQuoteDtoCopyWithImpl<$Res>
    implements $ModerationQuoteDtoCopyWith<$Res> {
  _$ModerationQuoteDtoCopyWithImpl(this._self, this._then);

  final ModerationQuoteDto _self;
  final $Res Function(ModerationQuoteDto) _then;

/// Create a copy of ModerationQuoteDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? authorName = null,Object? sentAt = null,Object? reported = null,Object? text = freezed,}) {
  return _then(ModerationQuoteDto(
authorName: null == authorName ? _self.authorName : authorName // ignore: cast_nullable_to_non_nullable
as String,sentAt: null == sentAt ? _self.sentAt : sentAt // ignore: cast_nullable_to_non_nullable
as String,reported: null == reported ? _self.reported : reported // ignore: cast_nullable_to_non_nullable
as bool,text: freezed == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [ModerationQuoteDto].
extension ModerationQuoteDtoPatterns on ModerationQuoteDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ModerationQuoteDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ModerationQuoteDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ModerationQuoteDto value)  $default,){
final _that = this;
switch (_that) {
case _ModerationQuoteDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ModerationQuoteDto value)?  $default,){
final _that = this;
switch (_that) {
case _ModerationQuoteDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String authorName,  String sentAt,  bool reported,  String? text)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ModerationQuoteDto() when $default != null:
return $default(_that.authorName,_that.sentAt,_that.reported,_that.text);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String authorName,  String sentAt,  bool reported,  String? text)  $default,) {final _that = this;
switch (_that) {
case _ModerationQuoteDto():
return $default(_that.authorName,_that.sentAt,_that.reported,_that.text);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String authorName,  String sentAt,  bool reported,  String? text)?  $default,) {final _that = this;
switch (_that) {
case _ModerationQuoteDto() when $default != null:
return $default(_that.authorName,_that.sentAt,_that.reported,_that.text);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ModerationQuoteDto implements ModerationQuoteDto {
  const _ModerationQuoteDto({required this.authorName, required this.sentAt, required this.reported, this.text});
  factory _ModerationQuoteDto.fromJson(Map<String, dynamic> json) => _$ModerationQuoteDtoFromJson(json);

/// Name of its author when it was reported
@override final  String authorName;
/// When it was sent
@override final  String sentAt;
/// Whether it is the reported one
@override final  bool reported;
/// Its text; null when the reporter did not see it (deleted, hidden)
@override final  String? text;

/// Create a copy of ModerationQuoteDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ModerationQuoteDtoCopyWith<_ModerationQuoteDto> get copyWith => __$ModerationQuoteDtoCopyWithImpl<_ModerationQuoteDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ModerationQuoteDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ModerationQuoteDto&&(identical(other.authorName, authorName) || other.authorName == authorName)&&(identical(other.sentAt, sentAt) || other.sentAt == sentAt)&&(identical(other.reported, reported) || other.reported == reported)&&(identical(other.text, text) || other.text == text));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,authorName,sentAt,reported,text);
}

@override
String toString() {
    return 'ModerationQuoteDto(authorName: $authorName, sentAt: $sentAt, reported: $reported, text: $text)';
}


}

/// @nodoc
abstract mixin class _$ModerationQuoteDtoCopyWith<$Res> implements $ModerationQuoteDtoCopyWith<$Res> {
  factory _$ModerationQuoteDtoCopyWith(_ModerationQuoteDto value, $Res Function(_ModerationQuoteDto) _then) = __$ModerationQuoteDtoCopyWithImpl;
@override @useResult
$Res call({
 String authorName, String sentAt, bool reported, String? text
});




}
/// @nodoc
class __$ModerationQuoteDtoCopyWithImpl<$Res>
    implements _$ModerationQuoteDtoCopyWith<$Res> {
  __$ModerationQuoteDtoCopyWithImpl(this._self, this._then);

  final _ModerationQuoteDto _self;
  final $Res Function(_ModerationQuoteDto) _then;

/// Create a copy of ModerationQuoteDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? authorName = null,Object? sentAt = null,Object? reported = null,Object? text = freezed,}) {
  return _then(_ModerationQuoteDto(
authorName: null == authorName ? _self.authorName : authorName // ignore: cast_nullable_to_non_nullable
as String,sentAt: null == sentAt ? _self.sentAt : sentAt // ignore: cast_nullable_to_non_nullable
as String,reported: null == reported ? _self.reported : reported // ignore: cast_nullable_to_non_nullable
as bool,text: freezed == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
