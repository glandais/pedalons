// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'o_auth_client_list_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$OAuthClientListResponse {

/// Newest first
 List<OAuthClientDto> get items;/// Applications one account may declare
 int get maxClients;/// Return addresses one application may declare
 int get maxRedirectUris;/// The OpenID Connect discovery document of this domain's authorization server
 String get discoveryUrl;
/// Create a copy of OAuthClientListResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$OAuthClientListResponseCopyWith<OAuthClientListResponse> get copyWith => _$OAuthClientListResponseCopyWithImpl<OAuthClientListResponse>(this as OAuthClientListResponse, _$identity);

  /// Serializes this OAuthClientListResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as OAuthClientListResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is OAuthClientListResponse&&const DeepCollectionEquality().equals(other.items, _this.items)&&(identical(other.maxClients, _this.maxClients) || other.maxClients == _this.maxClients)&&(identical(other.maxRedirectUris, _this.maxRedirectUris) || other.maxRedirectUris == _this.maxRedirectUris)&&(identical(other.discoveryUrl, _this.discoveryUrl) || other.discoveryUrl == _this.discoveryUrl));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as OAuthClientListResponse;
  return Object.hash(runtimeType,const DeepCollectionEquality().hash(_this.items),_this.maxClients,_this.maxRedirectUris,_this.discoveryUrl);
}

@override
String toString() {
  final _this = this as OAuthClientListResponse;
  return 'OAuthClientListResponse(items: ${_this.items}, maxClients: ${_this.maxClients}, maxRedirectUris: ${_this.maxRedirectUris}, discoveryUrl: ${_this.discoveryUrl})';
}


}

/// @nodoc
abstract mixin class $OAuthClientListResponseCopyWith<$Res>  {
  factory $OAuthClientListResponseCopyWith(OAuthClientListResponse value, $Res Function(OAuthClientListResponse) _then) = _$OAuthClientListResponseCopyWithImpl;
@useResult
$Res call({
 List<OAuthClientDto> items, int maxClients, int maxRedirectUris, String discoveryUrl
});




}
/// @nodoc
class _$OAuthClientListResponseCopyWithImpl<$Res>
    implements $OAuthClientListResponseCopyWith<$Res> {
  _$OAuthClientListResponseCopyWithImpl(this._self, this._then);

  final OAuthClientListResponse _self;
  final $Res Function(OAuthClientListResponse) _then;

/// Create a copy of OAuthClientListResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? items = null,Object? maxClients = null,Object? maxRedirectUris = null,Object? discoveryUrl = null,}) {
  return _then(OAuthClientListResponse(
items: null == items ? _self.items : items // ignore: cast_nullable_to_non_nullable
as List<OAuthClientDto>,maxClients: null == maxClients ? _self.maxClients : maxClients // ignore: cast_nullable_to_non_nullable
as int,maxRedirectUris: null == maxRedirectUris ? _self.maxRedirectUris : maxRedirectUris // ignore: cast_nullable_to_non_nullable
as int,discoveryUrl: null == discoveryUrl ? _self.discoveryUrl : discoveryUrl // ignore: cast_nullable_to_non_nullable
as String,
  ));
}

}


/// Adds pattern-matching-related methods to [OAuthClientListResponse].
extension OAuthClientListResponsePatterns on OAuthClientListResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _OAuthClientListResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _OAuthClientListResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _OAuthClientListResponse value)  $default,){
final _that = this;
switch (_that) {
case _OAuthClientListResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _OAuthClientListResponse value)?  $default,){
final _that = this;
switch (_that) {
case _OAuthClientListResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( List<OAuthClientDto> items,  int maxClients,  int maxRedirectUris,  String discoveryUrl)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _OAuthClientListResponse() when $default != null:
return $default(_that.items,_that.maxClients,_that.maxRedirectUris,_that.discoveryUrl);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( List<OAuthClientDto> items,  int maxClients,  int maxRedirectUris,  String discoveryUrl)  $default,) {final _that = this;
switch (_that) {
case _OAuthClientListResponse():
return $default(_that.items,_that.maxClients,_that.maxRedirectUris,_that.discoveryUrl);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( List<OAuthClientDto> items,  int maxClients,  int maxRedirectUris,  String discoveryUrl)?  $default,) {final _that = this;
switch (_that) {
case _OAuthClientListResponse() when $default != null:
return $default(_that.items,_that.maxClients,_that.maxRedirectUris,_that.discoveryUrl);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _OAuthClientListResponse implements OAuthClientListResponse {
  const _OAuthClientListResponse({required  List<OAuthClientDto> items, required this.maxClients, required this.maxRedirectUris, required this.discoveryUrl}): _items = items;
  factory _OAuthClientListResponse.fromJson(Map<String, dynamic> json) => _$OAuthClientListResponseFromJson(json);

/// Newest first
 final  List<OAuthClientDto> _items;
/// Newest first
@override List<OAuthClientDto> get items {
  if (_items is EqualUnmodifiableListView) return _items;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_items);
}

/// Applications one account may declare
@override final  int maxClients;
/// Return addresses one application may declare
@override final  int maxRedirectUris;
/// The OpenID Connect discovery document of this domain's authorization server
@override final  String discoveryUrl;

/// Create a copy of OAuthClientListResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$OAuthClientListResponseCopyWith<_OAuthClientListResponse> get copyWith => __$OAuthClientListResponseCopyWithImpl<_OAuthClientListResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$OAuthClientListResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _OAuthClientListResponse&&const DeepCollectionEquality().equals(other.items, _items)&&(identical(other.maxClients, maxClients) || other.maxClients == maxClients)&&(identical(other.maxRedirectUris, maxRedirectUris) || other.maxRedirectUris == maxRedirectUris)&&(identical(other.discoveryUrl, discoveryUrl) || other.discoveryUrl == discoveryUrl));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,const DeepCollectionEquality().hash(_items),maxClients,maxRedirectUris,discoveryUrl);
}

@override
String toString() {
    return 'OAuthClientListResponse(items: $items, maxClients: $maxClients, maxRedirectUris: $maxRedirectUris, discoveryUrl: $discoveryUrl)';
}


}

/// @nodoc
abstract mixin class _$OAuthClientListResponseCopyWith<$Res> implements $OAuthClientListResponseCopyWith<$Res> {
  factory _$OAuthClientListResponseCopyWith(_OAuthClientListResponse value, $Res Function(_OAuthClientListResponse) _then) = __$OAuthClientListResponseCopyWithImpl;
@override @useResult
$Res call({
 List<OAuthClientDto> items, int maxClients, int maxRedirectUris, String discoveryUrl
});




}
/// @nodoc
class __$OAuthClientListResponseCopyWithImpl<$Res>
    implements _$OAuthClientListResponseCopyWith<$Res> {
  __$OAuthClientListResponseCopyWithImpl(this._self, this._then);

  final _OAuthClientListResponse _self;
  final $Res Function(_OAuthClientListResponse) _then;

/// Create a copy of OAuthClientListResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? items = null,Object? maxClients = null,Object? maxRedirectUris = null,Object? discoveryUrl = null,}) {
  return _then(_OAuthClientListResponse(
items: null == items ? _self._items : items // ignore: cast_nullable_to_non_nullable
as List<OAuthClientDto>,maxClients: null == maxClients ? _self.maxClients : maxClients // ignore: cast_nullable_to_non_nullable
as int,maxRedirectUris: null == maxRedirectUris ? _self.maxRedirectUris : maxRedirectUris // ignore: cast_nullable_to_non_nullable
as int,discoveryUrl: null == discoveryUrl ? _self.discoveryUrl : discoveryUrl // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on
