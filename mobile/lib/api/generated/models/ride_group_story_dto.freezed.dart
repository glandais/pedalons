// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'ride_group_story_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RideGroupStoryDto {

/// Group ID (TSID)
 String get groupId;/// Whether the caller may write this group's text
 bool get canEdit;/// The text; null when nothing is written
 RideStoryDto? get story;
/// Create a copy of RideGroupStoryDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RideGroupStoryDtoCopyWith<RideGroupStoryDto> get copyWith => _$RideGroupStoryDtoCopyWithImpl<RideGroupStoryDto>(this as RideGroupStoryDto, _$identity);

  /// Serializes this RideGroupStoryDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RideGroupStoryDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RideGroupStoryDto&&(identical(other.groupId, _this.groupId) || other.groupId == _this.groupId)&&(identical(other.canEdit, _this.canEdit) || other.canEdit == _this.canEdit)&&(identical(other.story, _this.story) || other.story == _this.story));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RideGroupStoryDto;
  return Object.hash(runtimeType,_this.groupId,_this.canEdit,_this.story);
}

@override
String toString() {
  final _this = this as RideGroupStoryDto;
  return 'RideGroupStoryDto(groupId: ${_this.groupId}, canEdit: ${_this.canEdit}, story: ${_this.story})';
}


}

/// @nodoc
abstract mixin class $RideGroupStoryDtoCopyWith<$Res>  {
  factory $RideGroupStoryDtoCopyWith(RideGroupStoryDto value, $Res Function(RideGroupStoryDto) _then) = _$RideGroupStoryDtoCopyWithImpl;
@useResult
$Res call({
 String groupId, bool canEdit, RideStoryDto? story
});


$RideStoryDtoCopyWith<$Res>? get story;

}
/// @nodoc
class _$RideGroupStoryDtoCopyWithImpl<$Res>
    implements $RideGroupStoryDtoCopyWith<$Res> {
  _$RideGroupStoryDtoCopyWithImpl(this._self, this._then);

  final RideGroupStoryDto _self;
  final $Res Function(RideGroupStoryDto) _then;

/// Create a copy of RideGroupStoryDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? groupId = null,Object? canEdit = null,Object? story = freezed,}) {
  return _then(RideGroupStoryDto(
groupId: null == groupId ? _self.groupId : groupId // ignore: cast_nullable_to_non_nullable
as String,canEdit: null == canEdit ? _self.canEdit : canEdit // ignore: cast_nullable_to_non_nullable
as bool,story: freezed == story ? _self.story : story // ignore: cast_nullable_to_non_nullable
as RideStoryDto?,
  ));
}
/// Create a copy of RideGroupStoryDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RideStoryDtoCopyWith<$Res>? get story {
    if (_self.story == null) {
    return null;
  }

  return $RideStoryDtoCopyWith<$Res>(_self.story!, (value) {
    return _then(_self.copyWith(story: value));
  });
}
}


/// Adds pattern-matching-related methods to [RideGroupStoryDto].
extension RideGroupStoryDtoPatterns on RideGroupStoryDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RideGroupStoryDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RideGroupStoryDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RideGroupStoryDto value)  $default,){
final _that = this;
switch (_that) {
case _RideGroupStoryDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RideGroupStoryDto value)?  $default,){
final _that = this;
switch (_that) {
case _RideGroupStoryDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String groupId,  bool canEdit,  RideStoryDto? story)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RideGroupStoryDto() when $default != null:
return $default(_that.groupId,_that.canEdit,_that.story);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String groupId,  bool canEdit,  RideStoryDto? story)  $default,) {final _that = this;
switch (_that) {
case _RideGroupStoryDto():
return $default(_that.groupId,_that.canEdit,_that.story);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String groupId,  bool canEdit,  RideStoryDto? story)?  $default,) {final _that = this;
switch (_that) {
case _RideGroupStoryDto() when $default != null:
return $default(_that.groupId,_that.canEdit,_that.story);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RideGroupStoryDto implements RideGroupStoryDto {
  const _RideGroupStoryDto({required this.groupId, required this.canEdit, this.story});
  factory _RideGroupStoryDto.fromJson(Map<String, dynamic> json) => _$RideGroupStoryDtoFromJson(json);

/// Group ID (TSID)
@override final  String groupId;
/// Whether the caller may write this group's text
@override final  bool canEdit;
/// The text; null when nothing is written
@override final  RideStoryDto? story;

/// Create a copy of RideGroupStoryDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RideGroupStoryDtoCopyWith<_RideGroupStoryDto> get copyWith => __$RideGroupStoryDtoCopyWithImpl<_RideGroupStoryDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RideGroupStoryDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RideGroupStoryDto&&(identical(other.groupId, groupId) || other.groupId == groupId)&&(identical(other.canEdit, canEdit) || other.canEdit == canEdit)&&(identical(other.story, story) || other.story == story));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,groupId,canEdit,story);
}

@override
String toString() {
    return 'RideGroupStoryDto(groupId: $groupId, canEdit: $canEdit, story: $story)';
}


}

/// @nodoc
abstract mixin class _$RideGroupStoryDtoCopyWith<$Res> implements $RideGroupStoryDtoCopyWith<$Res> {
  factory _$RideGroupStoryDtoCopyWith(_RideGroupStoryDto value, $Res Function(_RideGroupStoryDto) _then) = __$RideGroupStoryDtoCopyWithImpl;
@override @useResult
$Res call({
 String groupId, bool canEdit, RideStoryDto? story
});


@override $RideStoryDtoCopyWith<$Res>? get story;

}
/// @nodoc
class __$RideGroupStoryDtoCopyWithImpl<$Res>
    implements _$RideGroupStoryDtoCopyWith<$Res> {
  __$RideGroupStoryDtoCopyWithImpl(this._self, this._then);

  final _RideGroupStoryDto _self;
  final $Res Function(_RideGroupStoryDto) _then;

/// Create a copy of RideGroupStoryDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? groupId = null,Object? canEdit = null,Object? story = freezed,}) {
  return _then(_RideGroupStoryDto(
groupId: null == groupId ? _self.groupId : groupId // ignore: cast_nullable_to_non_nullable
as String,canEdit: null == canEdit ? _self.canEdit : canEdit // ignore: cast_nullable_to_non_nullable
as bool,story: freezed == story ? _self.story : story // ignore: cast_nullable_to_non_nullable
as RideStoryDto?,
  ));
}

/// Create a copy of RideGroupStoryDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$RideStoryDtoCopyWith<$Res>? get story {
    if (_self.story == null) {
    return null;
  }

  return $RideStoryDtoCopyWith<$Res>(_self.story!, (value) {
    return _then(_self.copyWith(story: value));
  });
}
}

// dart format on
