// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'admin_android_beta_signup_list_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$AdminAndroidBetaSignupListResponse {

/// Sign-ups, newest first
 List<AdminAndroidBetaSignupDto> get items;/// Total number of sign-ups
 int get total;/// Current page number
 int get page;/// Page size
 int get size;
/// Create a copy of AdminAndroidBetaSignupListResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$AdminAndroidBetaSignupListResponseCopyWith<AdminAndroidBetaSignupListResponse> get copyWith => _$AdminAndroidBetaSignupListResponseCopyWithImpl<AdminAndroidBetaSignupListResponse>(this as AdminAndroidBetaSignupListResponse, _$identity);

  /// Serializes this AdminAndroidBetaSignupListResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as AdminAndroidBetaSignupListResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AdminAndroidBetaSignupListResponse&&const DeepCollectionEquality().equals(other.items, _this.items)&&(identical(other.total, _this.total) || other.total == _this.total)&&(identical(other.page, _this.page) || other.page == _this.page)&&(identical(other.size, _this.size) || other.size == _this.size));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as AdminAndroidBetaSignupListResponse;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.items),_this.total,_this.page,_this.size);
}

@override
String toString() {
  final _this = this as AdminAndroidBetaSignupListResponse;
  return 'AdminAndroidBetaSignupListResponse(items: ${_this.items}, total: ${_this.total}, page: ${_this.page}, size: ${_this.size})';
}


}

/// @nodoc
abstract mixin class $AdminAndroidBetaSignupListResponseCopyWith<$Res>  {
  factory $AdminAndroidBetaSignupListResponseCopyWith(AdminAndroidBetaSignupListResponse value, $Res Function(AdminAndroidBetaSignupListResponse) _then) = _$AdminAndroidBetaSignupListResponseCopyWithImpl;
@useResult
$Res call({
 List<AdminAndroidBetaSignupDto> items, int total, int page, int size
});




}
/// @nodoc
class _$AdminAndroidBetaSignupListResponseCopyWithImpl<$Res>
    implements $AdminAndroidBetaSignupListResponseCopyWith<$Res> {
  _$AdminAndroidBetaSignupListResponseCopyWithImpl(this._self, this._then);

  final AdminAndroidBetaSignupListResponse _self;
  final $Res Function(AdminAndroidBetaSignupListResponse) _then;

/// Create a copy of AdminAndroidBetaSignupListResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? items = null,Object? total = null,Object? page = null,Object? size = null,}) {
  return _then(AdminAndroidBetaSignupListResponse(
items: null == items ? _self.items : items // ignore: cast_nullable_to_non_nullable
as List<AdminAndroidBetaSignupDto>,total: null == total ? _self.total : total // ignore: cast_nullable_to_non_nullable
as int,page: null == page ? _self.page : page // ignore: cast_nullable_to_non_nullable
as int,size: null == size ? _self.size : size // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [AdminAndroidBetaSignupListResponse].
extension AdminAndroidBetaSignupListResponsePatterns on AdminAndroidBetaSignupListResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _AdminAndroidBetaSignupListResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupListResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _AdminAndroidBetaSignupListResponse value)  $default,){
final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupListResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _AdminAndroidBetaSignupListResponse value)?  $default,){
final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupListResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<AdminAndroidBetaSignupDto> items,  int total,  int page,  int size)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupListResponse() when $default != null:
return $default(_that.items,_that.total,_that.page,_that.size);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<AdminAndroidBetaSignupDto> items,  int total,  int page,  int size)  $default,) {final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupListResponse():
return $default(_that.items,_that.total,_that.page,_that.size);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<AdminAndroidBetaSignupDto> items,  int total,  int page,  int size)?  $default,) {final _that = this;
switch (_that) {
case _AdminAndroidBetaSignupListResponse() when $default != null:
return $default(_that.items,_that.total,_that.page,_that.size);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _AdminAndroidBetaSignupListResponse implements AdminAndroidBetaSignupListResponse {
  const _AdminAndroidBetaSignupListResponse({required  List<AdminAndroidBetaSignupDto> items, required this.total, required this.page, required this.size}): _items = items;
  factory _AdminAndroidBetaSignupListResponse.fromJson(Map<String, dynamic> json) => _$AdminAndroidBetaSignupListResponseFromJson(json);

/// Sign-ups, newest first
 final  List<AdminAndroidBetaSignupDto> _items;
/// Sign-ups, newest first
@override List<AdminAndroidBetaSignupDto> get items {
  if (_items is EqualUnmodifiableListView) return _items;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_items);
}

/// Total number of sign-ups
@override final  int total;
/// Current page number
@override final  int page;
/// Page size
@override final  int size;

/// Create a copy of AdminAndroidBetaSignupListResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$AdminAndroidBetaSignupListResponseCopyWith<_AdminAndroidBetaSignupListResponse> get copyWith => __$AdminAndroidBetaSignupListResponseCopyWithImpl<_AdminAndroidBetaSignupListResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$AdminAndroidBetaSignupListResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _AdminAndroidBetaSignupListResponse&&const DeepCollectionEquality().equals(other.items, _items)&&(identical(other.total, total) || other.total == total)&&(identical(other.page, page) || other.page == page)&&(identical(other.size, size) || other.size == size));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_items),total,page,size);
}

@override
String toString() {
    return 'AdminAndroidBetaSignupListResponse(items: $items, total: $total, page: $page, size: $size)';
}


}

/// @nodoc
abstract mixin class _$AdminAndroidBetaSignupListResponseCopyWith<$Res> implements $AdminAndroidBetaSignupListResponseCopyWith<$Res> {
  factory _$AdminAndroidBetaSignupListResponseCopyWith(_AdminAndroidBetaSignupListResponse value, $Res Function(_AdminAndroidBetaSignupListResponse) _then) = __$AdminAndroidBetaSignupListResponseCopyWithImpl;
@override @useResult
$Res call({
 List<AdminAndroidBetaSignupDto> items, int total, int page, int size
});




}
/// @nodoc
class __$AdminAndroidBetaSignupListResponseCopyWithImpl<$Res>
    implements _$AdminAndroidBetaSignupListResponseCopyWith<$Res> {
  __$AdminAndroidBetaSignupListResponseCopyWithImpl(this._self, this._then);

  final _AdminAndroidBetaSignupListResponse _self;
  final $Res Function(_AdminAndroidBetaSignupListResponse) _then;

/// Create a copy of AdminAndroidBetaSignupListResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? items = null,Object? total = null,Object? page = null,Object? size = null,}) {
  return _then(_AdminAndroidBetaSignupListResponse(
items: null == items ? _self._items : items // ignore: cast_nullable_to_non_nullable
as List<AdminAndroidBetaSignupDto>,total: null == total ? _self.total : total // ignore: cast_nullable_to_non_nullable
as int,page: null == page ? _self.page : page // ignore: cast_nullable_to_non_nullable
as int,size: null == size ? _self.size : size // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
