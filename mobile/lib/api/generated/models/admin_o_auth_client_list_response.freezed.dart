// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'admin_o_auth_client_list_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$AdminOAuthClientListResponse {

/// Newest first
 List<AdminOAuthClientDto> get items;/// Total number of applications
 int get total;/// Current page number
 int get page;/// Page size
 int get size;
/// Create a copy of AdminOAuthClientListResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$AdminOAuthClientListResponseCopyWith<AdminOAuthClientListResponse> get copyWith => _$AdminOAuthClientListResponseCopyWithImpl<AdminOAuthClientListResponse>(this as AdminOAuthClientListResponse, _$identity);

  /// Serializes this AdminOAuthClientListResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as AdminOAuthClientListResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is AdminOAuthClientListResponse&&const DeepCollectionEquality().equals(other.items, _this.items)&&(identical(other.total, _this.total) || other.total == _this.total)&&(identical(other.page, _this.page) || other.page == _this.page)&&(identical(other.size, _this.size) || other.size == _this.size));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as AdminOAuthClientListResponse;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.items),_this.total,_this.page,_this.size);
}

@override
String toString() {
  final _this = this as AdminOAuthClientListResponse;
  return 'AdminOAuthClientListResponse(items: ${_this.items}, total: ${_this.total}, page: ${_this.page}, size: ${_this.size})';
}


}

/// @nodoc
abstract mixin class $AdminOAuthClientListResponseCopyWith<$Res>  {
  factory $AdminOAuthClientListResponseCopyWith(AdminOAuthClientListResponse value, $Res Function(AdminOAuthClientListResponse) _then) = _$AdminOAuthClientListResponseCopyWithImpl;
@useResult
$Res call({
 List<AdminOAuthClientDto> items, int total, int page, int size
});




}
/// @nodoc
class _$AdminOAuthClientListResponseCopyWithImpl<$Res>
    implements $AdminOAuthClientListResponseCopyWith<$Res> {
  _$AdminOAuthClientListResponseCopyWithImpl(this._self, this._then);

  final AdminOAuthClientListResponse _self;
  final $Res Function(AdminOAuthClientListResponse) _then;

/// Create a copy of AdminOAuthClientListResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? items = null,Object? total = null,Object? page = null,Object? size = null,}) {
  return _then(AdminOAuthClientListResponse(
items: null == items ? _self.items : items // ignore: cast_nullable_to_non_nullable
as List<AdminOAuthClientDto>,total: null == total ? _self.total : total // ignore: cast_nullable_to_non_nullable
as int,page: null == page ? _self.page : page // ignore: cast_nullable_to_non_nullable
as int,size: null == size ? _self.size : size // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [AdminOAuthClientListResponse].
extension AdminOAuthClientListResponsePatterns on AdminOAuthClientListResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _AdminOAuthClientListResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _AdminOAuthClientListResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _AdminOAuthClientListResponse value)  $default,){
final _that = this;
switch (_that) {
case _AdminOAuthClientListResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _AdminOAuthClientListResponse value)?  $default,){
final _that = this;
switch (_that) {
case _AdminOAuthClientListResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<AdminOAuthClientDto> items,  int total,  int page,  int size)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _AdminOAuthClientListResponse() when $default != null:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<AdminOAuthClientDto> items,  int total,  int page,  int size)  $default,) {final _that = this;
switch (_that) {
case _AdminOAuthClientListResponse():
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<AdminOAuthClientDto> items,  int total,  int page,  int size)?  $default,) {final _that = this;
switch (_that) {
case _AdminOAuthClientListResponse() when $default != null:
return $default(_that.items,_that.total,_that.page,_that.size);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _AdminOAuthClientListResponse implements AdminOAuthClientListResponse {
  const _AdminOAuthClientListResponse({required  List<AdminOAuthClientDto> items, required this.total, required this.page, required this.size}): _items = items;
  factory _AdminOAuthClientListResponse.fromJson(Map<String, dynamic> json) => _$AdminOAuthClientListResponseFromJson(json);

/// Newest first
 final  List<AdminOAuthClientDto> _items;
/// Newest first
@override List<AdminOAuthClientDto> get items {
  if (_items is EqualUnmodifiableListView) return _items;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_items);
}

/// Total number of applications
@override final  int total;
/// Current page number
@override final  int page;
/// Page size
@override final  int size;

/// Create a copy of AdminOAuthClientListResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$AdminOAuthClientListResponseCopyWith<_AdminOAuthClientListResponse> get copyWith => __$AdminOAuthClientListResponseCopyWithImpl<_AdminOAuthClientListResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$AdminOAuthClientListResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _AdminOAuthClientListResponse&&const DeepCollectionEquality().equals(other.items, _items)&&(identical(other.total, total) || other.total == total)&&(identical(other.page, page) || other.page == page)&&(identical(other.size, size) || other.size == size));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_items),total,page,size);
}

@override
String toString() {
    return 'AdminOAuthClientListResponse(items: $items, total: $total, page: $page, size: $size)';
}


}

/// @nodoc
abstract mixin class _$AdminOAuthClientListResponseCopyWith<$Res> implements $AdminOAuthClientListResponseCopyWith<$Res> {
  factory _$AdminOAuthClientListResponseCopyWith(_AdminOAuthClientListResponse value, $Res Function(_AdminOAuthClientListResponse) _then) = __$AdminOAuthClientListResponseCopyWithImpl;
@override @useResult
$Res call({
 List<AdminOAuthClientDto> items, int total, int page, int size
});




}
/// @nodoc
class __$AdminOAuthClientListResponseCopyWithImpl<$Res>
    implements _$AdminOAuthClientListResponseCopyWith<$Res> {
  __$AdminOAuthClientListResponseCopyWithImpl(this._self, this._then);

  final _AdminOAuthClientListResponse _self;
  final $Res Function(_AdminOAuthClientListResponse) _then;

/// Create a copy of AdminOAuthClientListResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? items = null,Object? total = null,Object? page = null,Object? size = null,}) {
  return _then(_AdminOAuthClientListResponse(
items: null == items ? _self._items : items // ignore: cast_nullable_to_non_nullable
as List<AdminOAuthClientDto>,total: null == total ? _self.total : total // ignore: cast_nullable_to_non_nullable
as int,page: null == page ? _self.page : page // ignore: cast_nullable_to_non_nullable
as int,size: null == size ? _self.size : size // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
