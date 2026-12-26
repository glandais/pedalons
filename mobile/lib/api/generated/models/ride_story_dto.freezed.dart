// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_story_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideStoryDto {

/// The last person who wrote
 PublicUserDto get author;/// Whether they were the group's capitaine when they wrote
 bool get authorIsLeader;/// Whether the caller may report this text
 bool get canReport; String get updatedAt;/// To send back as expectedVersion
 int get version;/// Free text, never a number to add up
 String? get turnout;/// Plain text about the ride, no markdown
 String? get text;
/// Create a copy of RideStoryDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideStoryDtoCopyWith<RideStoryDto> get copyWith => _$RideStoryDtoCopyWithImpl<RideStoryDto>(this as RideStoryDto, _$identity);

  /// Serializes this RideStoryDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideStoryDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideStoryDto&&(identical(other.author, _this.author) || other.author == _this.author)&&(identical(other.authorIsLeader, _this.authorIsLeader) || other.authorIsLeader == _this.authorIsLeader)&&(identical(other.canReport, _this.canReport) || other.canReport == _this.canReport)&&(identical(other.updatedAt, _this.updatedAt) || other.updatedAt == _this.updatedAt)&&(identical(other.version, _this.version) || other.version == _this.version)&&(identical(other.turnout, _this.turnout) || other.turnout == _this.turnout)&&(identical(other.text, _this.text) || other.text == _this.text));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideStoryDto;
  return Object.hash(runtimeType,_this.author,_this.authorIsLeader,_this.canReport,_this.updatedAt,_this.version,_this.turnout,_this.text);
}

@override
String toString() {
  final _this = this as RideStoryDto;
  return 'RideStoryDto(author: ${_this.author}, authorIsLeader: ${_this.authorIsLeader}, canReport: ${_this.canReport}, updatedAt: ${_this.updatedAt}, version: ${_this.version}, turnout: ${_this.turnout}, text: ${_this.text})';
}


}

/// @nodoc
abstract mixin class $RideStoryDtoCopyWith<$Res>  {
  factory $RideStoryDtoCopyWith(RideStoryDto value, $Res Function(RideStoryDto) _then) = _$RideStoryDtoCopyWithImpl;
@useResult
$Res call({
 PublicUserDto author, bool authorIsLeader, bool canReport, String updatedAt, int version, String? turnout, String? text
});


$PublicUserDtoCopyWith<$Res> get author;

}
/// @nodoc
class _$RideStoryDtoCopyWithImpl<$Res>
    implements $RideStoryDtoCopyWith<$Res> {
  _$RideStoryDtoCopyWithImpl(this._self, this._then);

  final RideStoryDto _self;
  final $Res Function(RideStoryDto) _then;

/// Create a copy of RideStoryDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? author = null,Object? authorIsLeader = null,Object? canReport = null,Object? updatedAt = null,Object? version = null,Object? turnout = freezed,Object? text = freezed,}) {
  return _then(RideStoryDto(
author: null == author ? _self.author : author // ignore: cast_nullable_to_non_nullable
as PublicUserDto,authorIsLeader: null == authorIsLeader ? _self.authorIsLeader : authorIsLeader // ignore: cast_nullable_to_non_nullable
as bool,canReport: null == canReport ? _self.canReport : canReport // ignore: cast_nullable_to_non_nullable
as bool,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,version: null == version ? _self.version : version // ignore: cast_nullable_to_non_nullable
as int,turnout: freezed == turnout ? _self.turnout : turnout // ignore: cast_nullable_to_non_nullable
as String?,text: freezed == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}
/// Create a copy of RideStoryDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PublicUserDtoCopyWith<$Res> get author {
  
  return $PublicUserDtoCopyWith<$Res>(_self.author, (value) {
    return _then(_self.copyWith(author: value));
  });
}
}


/// Adds pattern-matching-related methods to [RideStoryDto].
extension RideStoryDtoPatterns on RideStoryDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideStoryDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideStoryDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideStoryDto value)  $default,){
final _that = this;
switch (_that) {
case _RideStoryDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideStoryDto value)?  $default,){
final _that = this;
switch (_that) {
case _RideStoryDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( PublicUserDto author,  bool authorIsLeader,  bool canReport,  String updatedAt,  int version,  String? turnout,  String? text)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideStoryDto() when $default != null:
return $default(_that.author,_that.authorIsLeader,_that.canReport,_that.updatedAt,_that.version,_that.turnout,_that.text);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( PublicUserDto author,  bool authorIsLeader,  bool canReport,  String updatedAt,  int version,  String? turnout,  String? text)  $default,) {final _that = this;
switch (_that) {
case _RideStoryDto():
return $default(_that.author,_that.authorIsLeader,_that.canReport,_that.updatedAt,_that.version,_that.turnout,_that.text);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( PublicUserDto author,  bool authorIsLeader,  bool canReport,  String updatedAt,  int version,  String? turnout,  String? text)?  $default,) {final _that = this;
switch (_that) {
case _RideStoryDto() when $default != null:
return $default(_that.author,_that.authorIsLeader,_that.canReport,_that.updatedAt,_that.version,_that.turnout,_that.text);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideStoryDto implements RideStoryDto {
  const _RideStoryDto({required this.author, required this.authorIsLeader, required this.canReport, required this.updatedAt, required this.version, this.turnout, this.text});
  factory _RideStoryDto.fromJson(Map<String, dynamic> json) => _$RideStoryDtoFromJson(json);

/// The last person who wrote
@override final  PublicUserDto author;
/// Whether they were the group's capitaine when they wrote
@override final  bool authorIsLeader;
/// Whether the caller may report this text
@override final  bool canReport;
@override final  String updatedAt;
/// To send back as expectedVersion
@override final  int version;
/// Free text, never a number to add up
@override final  String? turnout;
/// Plain text about the ride, no markdown
@override final  String? text;

/// Create a copy of RideStoryDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideStoryDtoCopyWith<_RideStoryDto> get copyWith => __$RideStoryDtoCopyWithImpl<_RideStoryDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideStoryDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideStoryDto&&(identical(other.author, author) || other.author == author)&&(identical(other.authorIsLeader, authorIsLeader) || other.authorIsLeader == authorIsLeader)&&(identical(other.canReport, canReport) || other.canReport == canReport)&&(identical(other.updatedAt, updatedAt) || other.updatedAt == updatedAt)&&(identical(other.version, version) || other.version == version)&&(identical(other.turnout, turnout) || other.turnout == turnout)&&(identical(other.text, text) || other.text == text));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,author,authorIsLeader,canReport,updatedAt,version,turnout,text);
}

@override
String toString() {
    return 'RideStoryDto(author: $author, authorIsLeader: $authorIsLeader, canReport: $canReport, updatedAt: $updatedAt, version: $version, turnout: $turnout, text: $text)';
}


}

/// @nodoc
abstract mixin class _$RideStoryDtoCopyWith<$Res> implements $RideStoryDtoCopyWith<$Res> {
  factory _$RideStoryDtoCopyWith(_RideStoryDto value, $Res Function(_RideStoryDto) _then) = __$RideStoryDtoCopyWithImpl;
@override @useResult
$Res call({
 PublicUserDto author, bool authorIsLeader, bool canReport, String updatedAt, int version, String? turnout, String? text
});


@override $PublicUserDtoCopyWith<$Res> get author;

}
/// @nodoc
class __$RideStoryDtoCopyWithImpl<$Res>
    implements _$RideStoryDtoCopyWith<$Res> {
  __$RideStoryDtoCopyWithImpl(this._self, this._then);

  final _RideStoryDto _self;
  final $Res Function(_RideStoryDto) _then;

/// Create a copy of RideStoryDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? author = null,Object? authorIsLeader = null,Object? canReport = null,Object? updatedAt = null,Object? version = null,Object? turnout = freezed,Object? text = freezed,}) {
  return _then(_RideStoryDto(
author: null == author ? _self.author : author // ignore: cast_nullable_to_non_nullable
as PublicUserDto,authorIsLeader: null == authorIsLeader ? _self.authorIsLeader : authorIsLeader // ignore: cast_nullable_to_non_nullable
as bool,canReport: null == canReport ? _self.canReport : canReport // ignore: cast_nullable_to_non_nullable
as bool,updatedAt: null == updatedAt ? _self.updatedAt : updatedAt // ignore: cast_nullable_to_non_nullable
as String,version: null == version ? _self.version : version // ignore: cast_nullable_to_non_nullable
as int,turnout: freezed == turnout ? _self.turnout : turnout // ignore: cast_nullable_to_non_nullable
as String?,text: freezed == text ? _self.text : text // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

/// Create a copy of RideStoryDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PublicUserDtoCopyWith<$Res> get author {
  
  return $PublicUserDtoCopyWith<$Res>(_self.author, (value) {
    return _then(_self.copyWith(author: value));
  });
}
}

// dart format on
