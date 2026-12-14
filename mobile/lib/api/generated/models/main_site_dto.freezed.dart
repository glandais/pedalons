// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'main_site_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$MainSiteDto {

/// The main site's name
 String get name;/// Its origin, without a final slash
 String get url;
/// Create a copy of MainSiteDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$MainSiteDtoCopyWith<MainSiteDto> get copyWith => _$MainSiteDtoCopyWithImpl<MainSiteDto>(this as MainSiteDto, _$identity);

  /// Serializes this MainSiteDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as MainSiteDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is MainSiteDto&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.url, _this.url) || other.url == _this.url));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as MainSiteDto;
  return Object.hash(runtimeType,_this.name,_this.url);
}

@override
String toString() {
  final _this = this as MainSiteDto;
  return 'MainSiteDto(name: ${_this.name}, url: ${_this.url})';
}


}

/// @nodoc
abstract mixin class $MainSiteDtoCopyWith<$Res>  {
  factory $MainSiteDtoCopyWith(MainSiteDto value, $Res Function(MainSiteDto) _then) = _$MainSiteDtoCopyWithImpl;
@useResult
$Res call({
 String name, String url
});




}
/// @nodoc
class _$MainSiteDtoCopyWithImpl<$Res>
    implements $MainSiteDtoCopyWith<$Res> {
  _$MainSiteDtoCopyWithImpl(this._self, this._then);

  final MainSiteDto _self;
  final $Res Function(MainSiteDto) _then;

/// Create a copy of MainSiteDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? name = null,Object? url = null,}) {
  return _then(MainSiteDto(
name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,url: null == url ? _self.url : url // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [MainSiteDto].
extension MainSiteDtoPatterns on MainSiteDto {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _MainSiteDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _MainSiteDto() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _MainSiteDto value)  $default,){
final _that = this;
switch (_that) {
case _MainSiteDto():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _MainSiteDto value)?  $default,){
final _that = this;
switch (_that) {
case _MainSiteDto() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String name,  String url)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _MainSiteDto() when $default != null:
return $default(_that.name,_that.url);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String name,  String url)  $default,) {final _that = this;
switch (_that) {
case _MainSiteDto():
return $default(_that.name,_that.url);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String name,  String url)?  $default,) {final _that = this;
switch (_that) {
case _MainSiteDto() when $default != null:
return $default(_that.name,_that.url);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _MainSiteDto implements MainSiteDto {
  const _MainSiteDto({required this.name, required this.url});
  factory _MainSiteDto.fromJson(Map<String, dynamic> json) => _$MainSiteDtoFromJson(json);

/// The main site's name
@override final  String name;
/// Its origin, without a final slash
@override final  String url;

/// Create a copy of MainSiteDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$MainSiteDtoCopyWith<_MainSiteDto> get copyWith => __$MainSiteDtoCopyWithImpl<_MainSiteDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$MainSiteDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _MainSiteDto&&(identical(other.name, name) || other.name == name)&&(identical(other.url, url) || other.url == url));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,name,url);
}

@override
String toString() {
    return 'MainSiteDto(name: $name, url: $url)';
}


}

/// @nodoc
abstract mixin class _$MainSiteDtoCopyWith<$Res> implements $MainSiteDtoCopyWith<$Res> {
  factory _$MainSiteDtoCopyWith(_MainSiteDto value, $Res Function(_MainSiteDto) _then) = __$MainSiteDtoCopyWithImpl;
@override @useResult
$Res call({
 String name, String url
});




}
/// @nodoc
class __$MainSiteDtoCopyWithImpl<$Res>
    implements _$MainSiteDtoCopyWith<$Res> {
  __$MainSiteDtoCopyWithImpl(this._self, this._then);

  final _MainSiteDto _self;
  final $Res Function(_MainSiteDto) _then;

/// Create a copy of MainSiteDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? name = null,Object? url = null,}) {
  return _then(_MainSiteDto(
name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,url: null == url ? _self.url : url // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
