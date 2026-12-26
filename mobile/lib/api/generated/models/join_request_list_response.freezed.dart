// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'join_request_list_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$JoinRequestListResponse {

/// Pending requests
 List<TeamJoinRequestDto> get requests;/// Total number of pending requests
 int get total;/// Current page (0-indexed)
 int get page;/// Page size
 int get size;
/// Create a copy of JoinRequestListResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$JoinRequestListResponseCopyWith<JoinRequestListResponse> get copyWith => _$JoinRequestListResponseCopyWithImpl<JoinRequestListResponse>(this as JoinRequestListResponse, _$identity);

  /// Serializes this JoinRequestListResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as JoinRequestListResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is JoinRequestListResponse&&const DeepCollectionEquality().equals(other.requests, _this.requests)&&(identical(other.total, _this.total) || other.total == _this.total)&&(identical(other.page, _this.page) || other.page == _this.page)&&(identical(other.size, _this.size) || other.size == _this.size));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as JoinRequestListResponse;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.requests),_this.total,_this.page,_this.size);
}

@override
String toString() {
  final _this = this as JoinRequestListResponse;
  return 'JoinRequestListResponse(requests: ${_this.requests}, total: ${_this.total}, page: ${_this.page}, size: ${_this.size})';
}


}

/// @nodoc
abstract mixin class $JoinRequestListResponseCopyWith<$Res>  {
  factory $JoinRequestListResponseCopyWith(JoinRequestListResponse value, $Res Function(JoinRequestListResponse) _then) = _$JoinRequestListResponseCopyWithImpl;
@useResult
$Res call({
 List<TeamJoinRequestDto> requests, int total, int page, int size
});




}
/// @nodoc
class _$JoinRequestListResponseCopyWithImpl<$Res>
    implements $JoinRequestListResponseCopyWith<$Res> {
  _$JoinRequestListResponseCopyWithImpl(this._self, this._then);

  final JoinRequestListResponse _self;
  final $Res Function(JoinRequestListResponse) _then;

/// Create a copy of JoinRequestListResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? requests = null,Object? total = null,Object? page = null,Object? size = null,}) {
  return _then(JoinRequestListResponse(
requests: null == requests ? _self.requests : requests // ignore: cast_nullable_to_non_nullable
as List<TeamJoinRequestDto>,total: null == total ? _self.total : total // ignore: cast_nullable_to_non_nullable
as int,page: null == page ? _self.page : page // ignore: cast_nullable_to_non_nullable
as int,size: null == size ? _self.size : size // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [JoinRequestListResponse].
extension JoinRequestListResponsePatterns on JoinRequestListResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _JoinRequestListResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _JoinRequestListResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _JoinRequestListResponse value)  $default,){
final _that = this;
switch (_that) {
case _JoinRequestListResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _JoinRequestListResponse value)?  $default,){
final _that = this;
switch (_that) {
case _JoinRequestListResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<TeamJoinRequestDto> requests,  int total,  int page,  int size)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _JoinRequestListResponse() when $default != null:
return $default(_that.requests,_that.total,_that.page,_that.size);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<TeamJoinRequestDto> requests,  int total,  int page,  int size)  $default,) {final _that = this;
switch (_that) {
case _JoinRequestListResponse():
return $default(_that.requests,_that.total,_that.page,_that.size);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<TeamJoinRequestDto> requests,  int total,  int page,  int size)?  $default,) {final _that = this;
switch (_that) {
case _JoinRequestListResponse() when $default != null:
return $default(_that.requests,_that.total,_that.page,_that.size);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _JoinRequestListResponse implements JoinRequestListResponse {
  const _JoinRequestListResponse({required  List<TeamJoinRequestDto> requests, required this.total, required this.page, required this.size}): _requests = requests;
  factory _JoinRequestListResponse.fromJson(Map<String, dynamic> json) => _$JoinRequestListResponseFromJson(json);

/// Pending requests
 final  List<TeamJoinRequestDto> _requests;
/// Pending requests
@override List<TeamJoinRequestDto> get requests {
  if (_requests is EqualUnmodifiableListView) return _requests;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_requests);
}

/// Total number of pending requests
@override final  int total;
/// Current page (0-indexed)
@override final  int page;
/// Page size
@override final  int size;

/// Create a copy of JoinRequestListResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$JoinRequestListResponseCopyWith<_JoinRequestListResponse> get copyWith => __$JoinRequestListResponseCopyWithImpl<_JoinRequestListResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$JoinRequestListResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _JoinRequestListResponse&&const DeepCollectionEquality().equals(other.requests, _requests)&&(identical(other.total, total) || other.total == total)&&(identical(other.page, page) || other.page == page)&&(identical(other.size, size) || other.size == size));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_requests),total,page,size);
}

@override
String toString() {
    return 'JoinRequestListResponse(requests: $requests, total: $total, page: $page, size: $size)';
}


}

/// @nodoc
abstract mixin class _$JoinRequestListResponseCopyWith<$Res> implements $JoinRequestListResponseCopyWith<$Res> {
  factory _$JoinRequestListResponseCopyWith(_JoinRequestListResponse value, $Res Function(_JoinRequestListResponse) _then) = __$JoinRequestListResponseCopyWithImpl;
@override @useResult
$Res call({
 List<TeamJoinRequestDto> requests, int total, int page, int size
});




}
/// @nodoc
class __$JoinRequestListResponseCopyWithImpl<$Res>
    implements _$JoinRequestListResponseCopyWith<$Res> {
  __$JoinRequestListResponseCopyWithImpl(this._self, this._then);

  final _JoinRequestListResponse _self;
  final $Res Function(_JoinRequestListResponse) _then;

/// Create a copy of JoinRequestListResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? requests = null,Object? total = null,Object? page = null,Object? size = null,}) {
  return _then(_JoinRequestListResponse(
requests: null == requests ? _self._requests : requests // ignore: cast_nullable_to_non_nullable
as List<TeamJoinRequestDto>,total: null == total ? _self.total : total // ignore: cast_nullable_to_non_nullable
as int,page: null == page ? _self.page : page // ignore: cast_nullable_to_non_nullable
as int,size: null == size ? _self.size : size // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
