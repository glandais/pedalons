// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'roll_call_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RollCallDto {

/// Everyone registered in the group, by name
 List<RollCallPersonDto> get people;/// How many of them are ticked
 int get presentCount;/// When the roll call closes
 String get closesAt;
/// Create a copy of RollCallDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RollCallDtoCopyWith<RollCallDto> get copyWith => _$RollCallDtoCopyWithImpl<RollCallDto>(this as RollCallDto, _$identity);

  /// Serializes this RollCallDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RollCallDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RollCallDto&&const DeepCollectionEquality().equals(other.people, _this.people)&&(identical(other.presentCount, _this.presentCount) || other.presentCount == _this.presentCount)&&(identical(other.closesAt, _this.closesAt) || other.closesAt == _this.closesAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RollCallDto;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.people),_this.presentCount,_this.closesAt);
}

@override
String toString() {
  final _this = this as RollCallDto;
  return 'RollCallDto(people: ${_this.people}, presentCount: ${_this.presentCount}, closesAt: ${_this.closesAt})';
}


}

/// @nodoc
abstract mixin class $RollCallDtoCopyWith<$Res>  {
  factory $RollCallDtoCopyWith(RollCallDto value, $Res Function(RollCallDto) _then) = _$RollCallDtoCopyWithImpl;
@useResult
$Res call({
 List<RollCallPersonDto> people, int presentCount, String closesAt
});




}
/// @nodoc
class _$RollCallDtoCopyWithImpl<$Res>
    implements $RollCallDtoCopyWith<$Res> {
  _$RollCallDtoCopyWithImpl(this._self, this._then);

  final RollCallDto _self;
  final $Res Function(RollCallDto) _then;

/// Create a copy of RollCallDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? people = null,Object? presentCount = null,Object? closesAt = null,}) {
  return _then(RollCallDto(
people: null == people ? _self.people : people // ignore: cast_nullable_to_non_nullable
as List<RollCallPersonDto>,presentCount: null == presentCount ? _self.presentCount : presentCount // ignore: cast_nullable_to_non_nullable
as int,closesAt: null == closesAt ? _self.closesAt : closesAt // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [RollCallDto].
extension RollCallDtoPatterns on RollCallDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RollCallDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RollCallDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RollCallDto value)  $default,){
final _that = this;
switch (_that) {
case _RollCallDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RollCallDto value)?  $default,){
final _that = this;
switch (_that) {
case _RollCallDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<RollCallPersonDto> people,  int presentCount,  String closesAt)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RollCallDto() when $default != null:
return $default(_that.people,_that.presentCount,_that.closesAt);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<RollCallPersonDto> people,  int presentCount,  String closesAt)  $default,) {final _that = this;
switch (_that) {
case _RollCallDto():
return $default(_that.people,_that.presentCount,_that.closesAt);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<RollCallPersonDto> people,  int presentCount,  String closesAt)?  $default,) {final _that = this;
switch (_that) {
case _RollCallDto() when $default != null:
return $default(_that.people,_that.presentCount,_that.closesAt);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RollCallDto implements RollCallDto {
  const _RollCallDto({required  List<RollCallPersonDto> people, required this.presentCount, required this.closesAt}): _people = people;
  factory _RollCallDto.fromJson(Map<String, dynamic> json) => _$RollCallDtoFromJson(json);

/// Everyone registered in the group, by name
 final  List<RollCallPersonDto> _people;
/// Everyone registered in the group, by name
@override List<RollCallPersonDto> get people {
  if (_people is EqualUnmodifiableListView) return _people;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_people);
}

/// How many of them are ticked
@override final  int presentCount;
/// When the roll call closes
@override final  String closesAt;

/// Create a copy of RollCallDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RollCallDtoCopyWith<_RollCallDto> get copyWith => __$RollCallDtoCopyWithImpl<_RollCallDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RollCallDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RollCallDto&&const DeepCollectionEquality().equals(other.people, _people)&&(identical(other.presentCount, presentCount) || other.presentCount == presentCount)&&(identical(other.closesAt, closesAt) || other.closesAt == closesAt));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_people),presentCount,closesAt);
}

@override
String toString() {
    return 'RollCallDto(people: $people, presentCount: $presentCount, closesAt: $closesAt)';
}


}

/// @nodoc
abstract mixin class _$RollCallDtoCopyWith<$Res> implements $RollCallDtoCopyWith<$Res> {
  factory _$RollCallDtoCopyWith(_RollCallDto value, $Res Function(_RollCallDto) _then) = __$RollCallDtoCopyWithImpl;
@override @useResult
$Res call({
 List<RollCallPersonDto> people, int presentCount, String closesAt
});




}
/// @nodoc
class __$RollCallDtoCopyWithImpl<$Res>
    implements _$RollCallDtoCopyWith<$Res> {
  __$RollCallDtoCopyWithImpl(this._self, this._then);

  final _RollCallDto _self;
  final $Res Function(_RollCallDto) _then;

/// Create a copy of RollCallDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? people = null,Object? presentCount = null,Object? closesAt = null,}) {
  return _then(_RollCallDto(
people: null == people ? _self._people : people // ignore: cast_nullable_to_non_nullable
as List<RollCallPersonDto>,presentCount: null == presentCount ? _self.presentCount : presentCount // ignore: cast_nullable_to_non_nullable
as int,closesAt: null == closesAt ? _self.closesAt : closesAt // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
