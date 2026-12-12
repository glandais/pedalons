// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_generator_catalog_refresh_request.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteGeneratorCatalogRefreshRequest {

/// List the teams and cells, without calling the engine or writing anything
 bool get dryRun;/// Only this team (default: every served team of every domain)
 String? get teamId;
/// Create a copy of RouteGeneratorCatalogRefreshRequest
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteGeneratorCatalogRefreshRequestCopyWith<RouteGeneratorCatalogRefreshRequest> get copyWith => _$RouteGeneratorCatalogRefreshRequestCopyWithImpl<RouteGeneratorCatalogRefreshRequest>(this as RouteGeneratorCatalogRefreshRequest, _$identity);

  /// Serializes this RouteGeneratorCatalogRefreshRequest to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteGeneratorCatalogRefreshRequest;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteGeneratorCatalogRefreshRequest&&(identical(other.dryRun, _this.dryRun) || other.dryRun == _this.dryRun)&&(identical(other.teamId, _this.teamId) || other.teamId == _this.teamId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteGeneratorCatalogRefreshRequest;
  return Object.hash(runtimeType,_this.dryRun,_this.teamId);
}

@override
String toString() {
  final _this = this as RouteGeneratorCatalogRefreshRequest;
  return 'RouteGeneratorCatalogRefreshRequest(dryRun: ${_this.dryRun}, teamId: ${_this.teamId})';
}


}

/// @nodoc
abstract mixin class $RouteGeneratorCatalogRefreshRequestCopyWith<$Res>  {
  factory $RouteGeneratorCatalogRefreshRequestCopyWith(RouteGeneratorCatalogRefreshRequest value, $Res Function(RouteGeneratorCatalogRefreshRequest) _then) = _$RouteGeneratorCatalogRefreshRequestCopyWithImpl;
@useResult
$Res call({
 bool dryRun, String? teamId
});




}
/// @nodoc
class _$RouteGeneratorCatalogRefreshRequestCopyWithImpl<$Res>
    implements $RouteGeneratorCatalogRefreshRequestCopyWith<$Res> {
  _$RouteGeneratorCatalogRefreshRequestCopyWithImpl(this._self, this._then);

  final RouteGeneratorCatalogRefreshRequest _self;
  final $Res Function(RouteGeneratorCatalogRefreshRequest) _then;

/// Create a copy of RouteGeneratorCatalogRefreshRequest
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? dryRun = null,Object? teamId = freezed,}) {
  return _then(RouteGeneratorCatalogRefreshRequest(
dryRun: null == dryRun ? _self.dryRun : dryRun // ignore: cast_nullable_to_non_nullable
as bool,teamId: freezed == teamId ? _self.teamId : teamId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteGeneratorCatalogRefreshRequest].
extension RouteGeneratorCatalogRefreshRequestPatterns on RouteGeneratorCatalogRefreshRequest {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteGeneratorCatalogRefreshRequest value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshRequest() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteGeneratorCatalogRefreshRequest value)  $default,){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshRequest():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteGeneratorCatalogRefreshRequest value)?  $default,){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshRequest() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool dryRun,  String? teamId)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshRequest() when $default != null:
return $default(_that.dryRun,_that.teamId);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool dryRun,  String? teamId)  $default,) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshRequest():
return $default(_that.dryRun,_that.teamId);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool dryRun,  String? teamId)?  $default,) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshRequest() when $default != null:
return $default(_that.dryRun,_that.teamId);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteGeneratorCatalogRefreshRequest implements RouteGeneratorCatalogRefreshRequest {
  const _RouteGeneratorCatalogRefreshRequest({required this.dryRun, this.teamId});
  factory _RouteGeneratorCatalogRefreshRequest.fromJson(Map<String, dynamic> json) => _$RouteGeneratorCatalogRefreshRequestFromJson(json);

/// List the teams and cells, without calling the engine or writing anything
@override final  bool dryRun;
/// Only this team (default: every served team of every domain)
@override final  String? teamId;

/// Create a copy of RouteGeneratorCatalogRefreshRequest
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteGeneratorCatalogRefreshRequestCopyWith<_RouteGeneratorCatalogRefreshRequest> get copyWith => __$RouteGeneratorCatalogRefreshRequestCopyWithImpl<_RouteGeneratorCatalogRefreshRequest>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteGeneratorCatalogRefreshRequestToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteGeneratorCatalogRefreshRequest&&(identical(other.dryRun, dryRun) || other.dryRun == dryRun)&&(identical(other.teamId, teamId) || other.teamId == teamId));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,dryRun,teamId);
}

@override
String toString() {
    return 'RouteGeneratorCatalogRefreshRequest(dryRun: $dryRun, teamId: $teamId)';
}


}

/// @nodoc
abstract mixin class _$RouteGeneratorCatalogRefreshRequestCopyWith<$Res> implements $RouteGeneratorCatalogRefreshRequestCopyWith<$Res> {
  factory _$RouteGeneratorCatalogRefreshRequestCopyWith(_RouteGeneratorCatalogRefreshRequest value, $Res Function(_RouteGeneratorCatalogRefreshRequest) _then) = __$RouteGeneratorCatalogRefreshRequestCopyWithImpl;
@override @useResult
$Res call({
 bool dryRun, String? teamId
});




}
/// @nodoc
class __$RouteGeneratorCatalogRefreshRequestCopyWithImpl<$Res>
    implements _$RouteGeneratorCatalogRefreshRequestCopyWith<$Res> {
  __$RouteGeneratorCatalogRefreshRequestCopyWithImpl(this._self, this._then);

  final _RouteGeneratorCatalogRefreshRequest _self;
  final $Res Function(_RouteGeneratorCatalogRefreshRequest) _then;

/// Create a copy of RouteGeneratorCatalogRefreshRequest
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? dryRun = null,Object? teamId = freezed,}) {
  return _then(_RouteGeneratorCatalogRefreshRequest(
dryRun: null == dryRun ? _self.dryRun : dryRun // ignore: cast_nullable_to_non_nullable
as bool,teamId: freezed == teamId ? _self.teamId : teamId // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on
