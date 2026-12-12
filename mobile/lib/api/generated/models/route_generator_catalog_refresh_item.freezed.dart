// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_generator_catalog_refresh_item.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteGeneratorCatalogRefreshItem {

/// ID of the team
 String get teamId;/// Slug of the team
 String get teamSlug;/// PLANNED in a dry run; NO_START when the team has neither a default start place nor a location
 String get outcome;/// The ride types prepared
 List<RouteGeneratorType> get types;/// Cells planned: types x distance bands x 8 bearings
 int get cells;
/// Create a copy of RouteGeneratorCatalogRefreshItem
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteGeneratorCatalogRefreshItemCopyWith<RouteGeneratorCatalogRefreshItem> get copyWith => _$RouteGeneratorCatalogRefreshItemCopyWithImpl<RouteGeneratorCatalogRefreshItem>(this as RouteGeneratorCatalogRefreshItem, _$identity);

  /// Serializes this RouteGeneratorCatalogRefreshItem to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteGeneratorCatalogRefreshItem;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteGeneratorCatalogRefreshItem&&(identical(other.teamId, _this.teamId) || other.teamId == _this.teamId)&&(identical(other.teamSlug, _this.teamSlug) || other.teamSlug == _this.teamSlug)&&(identical(other.outcome, _this.outcome) || other.outcome == _this.outcome)&&const DeepCollectionEquality().equals(other.types, _this.types)&&(identical(other.cells, _this.cells) || other.cells == _this.cells));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteGeneratorCatalogRefreshItem;
  return Object.hash(runtimeType,_this.teamId,_this.teamSlug,_this.outcome,const DeepCollectionEquality().hash(_this.types),_this.cells);
}

@override
String toString() {
  final _this = this as RouteGeneratorCatalogRefreshItem;
  return 'RouteGeneratorCatalogRefreshItem(teamId: ${_this.teamId}, teamSlug: ${_this.teamSlug}, outcome: ${_this.outcome}, types: ${_this.types}, cells: ${_this.cells})';
}


}

/// @nodoc
abstract mixin class $RouteGeneratorCatalogRefreshItemCopyWith<$Res>  {
  factory $RouteGeneratorCatalogRefreshItemCopyWith(RouteGeneratorCatalogRefreshItem value, $Res Function(RouteGeneratorCatalogRefreshItem) _then) = _$RouteGeneratorCatalogRefreshItemCopyWithImpl;
@useResult
$Res call({
 String teamId, String teamSlug, String outcome, List<RouteGeneratorType> types, int cells
});




}
/// @nodoc
class _$RouteGeneratorCatalogRefreshItemCopyWithImpl<$Res>
    implements $RouteGeneratorCatalogRefreshItemCopyWith<$Res> {
  _$RouteGeneratorCatalogRefreshItemCopyWithImpl(this._self, this._then);

  final RouteGeneratorCatalogRefreshItem _self;
  final $Res Function(RouteGeneratorCatalogRefreshItem) _then;

/// Create a copy of RouteGeneratorCatalogRefreshItem
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? teamId = null,Object? teamSlug = null,Object? outcome = null,Object? types = null,Object? cells = null,}) {
  return _then(RouteGeneratorCatalogRefreshItem(
teamId: null == teamId ? _self.teamId : teamId // ignore: cast_nullable_to_non_nullable
as String,teamSlug: null == teamSlug ? _self.teamSlug : teamSlug // ignore: cast_nullable_to_non_nullable
as String,outcome: null == outcome ? _self.outcome : outcome // ignore: cast_nullable_to_non_nullable
as String,types: null == types ? _self.types : types // ignore: cast_nullable_to_non_nullable
as List<RouteGeneratorType>,cells: null == cells ? _self.cells : cells // ignore: cast_nullable_to_non_nullable
as int,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteGeneratorCatalogRefreshItem].
extension RouteGeneratorCatalogRefreshItemPatterns on RouteGeneratorCatalogRefreshItem {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteGeneratorCatalogRefreshItem value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshItem() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteGeneratorCatalogRefreshItem value)  $default,){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshItem():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteGeneratorCatalogRefreshItem value)?  $default,){
final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshItem() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String teamId,  String teamSlug,  String outcome,  List<RouteGeneratorType> types,  int cells)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshItem() when $default != null:
return $default(_that.teamId,_that.teamSlug,_that.outcome,_that.types,_that.cells);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String teamId,  String teamSlug,  String outcome,  List<RouteGeneratorType> types,  int cells)  $default,) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshItem():
return $default(_that.teamId,_that.teamSlug,_that.outcome,_that.types,_that.cells);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String teamId,  String teamSlug,  String outcome,  List<RouteGeneratorType> types,  int cells)?  $default,) {final _that = this;
switch (_that) {
case _RouteGeneratorCatalogRefreshItem() when $default != null:
return $default(_that.teamId,_that.teamSlug,_that.outcome,_that.types,_that.cells);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteGeneratorCatalogRefreshItem implements RouteGeneratorCatalogRefreshItem {
  const _RouteGeneratorCatalogRefreshItem({required this.teamId, required this.teamSlug, required this.outcome, required  List<RouteGeneratorType> types, required this.cells}): _types = types;
  factory _RouteGeneratorCatalogRefreshItem.fromJson(Map<String, dynamic> json) => _$RouteGeneratorCatalogRefreshItemFromJson(json);

/// ID of the team
@override final  String teamId;
/// Slug of the team
@override final  String teamSlug;
/// PLANNED in a dry run; NO_START when the team has neither a default start place nor a location
@override final  String outcome;
/// The ride types prepared
 final  List<RouteGeneratorType> _types;
/// The ride types prepared
@override List<RouteGeneratorType> get types {
  if (_types is EqualUnmodifiableListView) return _types;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_types);
}

/// Cells planned: types x distance bands x 8 bearings
@override final  int cells;

/// Create a copy of RouteGeneratorCatalogRefreshItem
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteGeneratorCatalogRefreshItemCopyWith<_RouteGeneratorCatalogRefreshItem> get copyWith => __$RouteGeneratorCatalogRefreshItemCopyWithImpl<_RouteGeneratorCatalogRefreshItem>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteGeneratorCatalogRefreshItemToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteGeneratorCatalogRefreshItem&&(identical(other.teamId, teamId) || other.teamId == teamId)&&(identical(other.teamSlug, teamSlug) || other.teamSlug == teamSlug)&&(identical(other.outcome, outcome) || other.outcome == outcome)&&const DeepCollectionEquality().equals(other.types, _types)&&(identical(other.cells, cells) || other.cells == cells));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,teamId,teamSlug,outcome,const DeepCollectionEquality().hash(_types),cells);
}

@override
String toString() {
    return 'RouteGeneratorCatalogRefreshItem(teamId: $teamId, teamSlug: $teamSlug, outcome: $outcome, types: $types, cells: $cells)';
}


}

/// @nodoc
abstract mixin class _$RouteGeneratorCatalogRefreshItemCopyWith<$Res> implements $RouteGeneratorCatalogRefreshItemCopyWith<$Res> {
  factory _$RouteGeneratorCatalogRefreshItemCopyWith(_RouteGeneratorCatalogRefreshItem value, $Res Function(_RouteGeneratorCatalogRefreshItem) _then) = __$RouteGeneratorCatalogRefreshItemCopyWithImpl;
@override @useResult
$Res call({
 String teamId, String teamSlug, String outcome, List<RouteGeneratorType> types, int cells
});




}
/// @nodoc
class __$RouteGeneratorCatalogRefreshItemCopyWithImpl<$Res>
    implements _$RouteGeneratorCatalogRefreshItemCopyWith<$Res> {
  __$RouteGeneratorCatalogRefreshItemCopyWithImpl(this._self, this._then);

  final _RouteGeneratorCatalogRefreshItem _self;
  final $Res Function(_RouteGeneratorCatalogRefreshItem) _then;

/// Create a copy of RouteGeneratorCatalogRefreshItem
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? teamId = null,Object? teamSlug = null,Object? outcome = null,Object? types = null,Object? cells = null,}) {
  return _then(_RouteGeneratorCatalogRefreshItem(
teamId: null == teamId ? _self.teamId : teamId // ignore: cast_nullable_to_non_nullable
as String,teamSlug: null == teamSlug ? _self.teamSlug : teamSlug // ignore: cast_nullable_to_non_nullable
as String,outcome: null == outcome ? _self.outcome : outcome // ignore: cast_nullable_to_non_nullable
as String,types: null == types ? _self._types : types // ignore: cast_nullable_to_non_nullable
as List<RouteGeneratorType>,cells: null == cells ? _self.cells : cells // ignore: cast_nullable_to_non_nullable
as int,
  ));
}


}

// dart format on
