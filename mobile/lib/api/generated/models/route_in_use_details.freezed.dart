// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_in_use_details.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteInUseDetails {

/// Type
 String get type;/// Distinct rides with at least one group on the route, deleted or not
 int get rides;/// Trips whose own route is this one, deleted or not
 int get trips;/// Trip stages on the route, deleted or not
 int get stages;/// Where the route is used, most recent first, at most 50. Empty when the caller may not read the trash of the team: only the counts are then given.
 List<RouteInUseUsageDto> get usages;/// More usages exist than the list holds
 bool get truncated;
/// Create a copy of RouteInUseDetails
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteInUseDetailsCopyWith<RouteInUseDetails> get copyWith => _$RouteInUseDetailsCopyWithImpl<RouteInUseDetails>(this as RouteInUseDetails, _$identity);

  /// Serializes this RouteInUseDetails to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteInUseDetails;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteInUseDetails&&(identical(other.type, _this.type) || other.type == _this.type)&&(identical(other.rides, _this.rides) || other.rides == _this.rides)&&(identical(other.trips, _this.trips) || other.trips == _this.trips)&&(identical(other.stages, _this.stages) || other.stages == _this.stages)&&const DeepCollectionEquality().equals(other.usages, _this.usages)&&(identical(other.truncated, _this.truncated) || other.truncated == _this.truncated));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteInUseDetails;
  return Object.hash(runtimeType,_this.type,_this.rides,_this.trips,_this.stages,const DeepCollectionEquality().hash(_this.usages),_this.truncated);
}

@override
String toString() {
  final _this = this as RouteInUseDetails;
  return 'RouteInUseDetails(type: ${_this.type}, rides: ${_this.rides}, trips: ${_this.trips}, stages: ${_this.stages}, usages: ${_this.usages}, truncated: ${_this.truncated})';
}


}

/// @nodoc
abstract mixin class $RouteInUseDetailsCopyWith<$Res>  {
  factory $RouteInUseDetailsCopyWith(RouteInUseDetails value, $Res Function(RouteInUseDetails) _then) = _$RouteInUseDetailsCopyWithImpl;
@useResult
$Res call({
 String type, int rides, int trips, int stages, List<RouteInUseUsageDto> usages, bool truncated
});




}
/// @nodoc
class _$RouteInUseDetailsCopyWithImpl<$Res>
    implements $RouteInUseDetailsCopyWith<$Res> {
  _$RouteInUseDetailsCopyWithImpl(this._self, this._then);

  final RouteInUseDetails _self;
  final $Res Function(RouteInUseDetails) _then;

/// Create a copy of RouteInUseDetails
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? type = null,Object? rides = null,Object? trips = null,Object? stages = null,Object? usages = null,Object? truncated = null,}) {
  return _then(RouteInUseDetails(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as String,rides: null == rides ? _self.rides : rides // ignore: cast_nullable_to_non_nullable
as int,trips: null == trips ? _self.trips : trips // ignore: cast_nullable_to_non_nullable
as int,stages: null == stages ? _self.stages : stages // ignore: cast_nullable_to_non_nullable
as int,usages: null == usages ? _self.usages : usages // ignore: cast_nullable_to_non_nullable
as List<RouteInUseUsageDto>,truncated: null == truncated ? _self.truncated : truncated // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteInUseDetails].
extension RouteInUseDetailsPatterns on RouteInUseDetails {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteInUseDetails value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteInUseDetails() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteInUseDetails value)  $default,){
final _that = this;
switch (_that) {
case _RouteInUseDetails():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteInUseDetails value)?  $default,){
final _that = this;
switch (_that) {
case _RouteInUseDetails() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( String type,  int rides,  int trips,  int stages,  List<RouteInUseUsageDto> usages,  bool truncated)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteInUseDetails() when $default != null:
return $default(_that.type,_that.rides,_that.trips,_that.stages,_that.usages,_that.truncated);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( String type,  int rides,  int trips,  int stages,  List<RouteInUseUsageDto> usages,  bool truncated)  $default,) {final _that = this;
switch (_that) {
case _RouteInUseDetails():
return $default(_that.type,_that.rides,_that.trips,_that.stages,_that.usages,_that.truncated);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( String type,  int rides,  int trips,  int stages,  List<RouteInUseUsageDto> usages,  bool truncated)?  $default,) {final _that = this;
switch (_that) {
case _RouteInUseDetails() when $default != null:
return $default(_that.type,_that.rides,_that.trips,_that.stages,_that.usages,_that.truncated);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteInUseDetails implements RouteInUseDetails {
  const _RouteInUseDetails({required this.type, required this.rides, required this.trips, required this.stages, required  List<RouteInUseUsageDto> usages, required this.truncated}): _usages = usages;
  factory _RouteInUseDetails.fromJson(Map<String, dynamic> json) => _$RouteInUseDetailsFromJson(json);

/// Type
@override final  String type;
/// Distinct rides with at least one group on the route, deleted or not
@override final  int rides;
/// Trips whose own route is this one, deleted or not
@override final  int trips;
/// Trip stages on the route, deleted or not
@override final  int stages;
/// Where the route is used, most recent first, at most 50. Empty when the caller may not read the trash of the team: only the counts are then given.
 final  List<RouteInUseUsageDto> _usages;
/// Where the route is used, most recent first, at most 50. Empty when the caller may not read the trash of the team: only the counts are then given.
@override List<RouteInUseUsageDto> get usages {
  if (_usages is EqualUnmodifiableListView) return _usages;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_usages);
}

/// More usages exist than the list holds
@override final  bool truncated;

/// Create a copy of RouteInUseDetails
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteInUseDetailsCopyWith<_RouteInUseDetails> get copyWith => __$RouteInUseDetailsCopyWithImpl<_RouteInUseDetails>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteInUseDetailsToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteInUseDetails&&(identical(other.type, type) || other.type == type)&&(identical(other.rides, rides) || other.rides == rides)&&(identical(other.trips, trips) || other.trips == trips)&&(identical(other.stages, stages) || other.stages == stages)&&const DeepCollectionEquality().equals(other.usages, _usages)&&(identical(other.truncated, truncated) || other.truncated == truncated));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,type,rides,trips,stages,const DeepCollectionEquality().hash(_usages),truncated);
}

@override
String toString() {
    return 'RouteInUseDetails(type: $type, rides: $rides, trips: $trips, stages: $stages, usages: $usages, truncated: $truncated)';
}


}

/// @nodoc
abstract mixin class _$RouteInUseDetailsCopyWith<$Res> implements $RouteInUseDetailsCopyWith<$Res> {
  factory _$RouteInUseDetailsCopyWith(_RouteInUseDetails value, $Res Function(_RouteInUseDetails) _then) = __$RouteInUseDetailsCopyWithImpl;
@override @useResult
$Res call({
 String type, int rides, int trips, int stages, List<RouteInUseUsageDto> usages, bool truncated
});




}
/// @nodoc
class __$RouteInUseDetailsCopyWithImpl<$Res>
    implements _$RouteInUseDetailsCopyWith<$Res> {
  __$RouteInUseDetailsCopyWithImpl(this._self, this._then);

  final _RouteInUseDetails _self;
  final $Res Function(_RouteInUseDetails) _then;

/// Create a copy of RouteInUseDetails
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? type = null,Object? rides = null,Object? trips = null,Object? stages = null,Object? usages = null,Object? truncated = null,}) {
  return _then(_RouteInUseDetails(
type: null == type ? _self.type : type // ignore: cast_nullable_to_non_nullable
as String,rides: null == rides ? _self.rides : rides // ignore: cast_nullable_to_non_nullable
as int,trips: null == trips ? _self.trips : trips // ignore: cast_nullable_to_non_nullable
as int,stages: null == stages ? _self.stages : stages // ignore: cast_nullable_to_non_nullable
as int,usages: null == usages ? _self._usages : usages // ignore: cast_nullable_to_non_nullable
as List<RouteInUseUsageDto>,truncated: null == truncated ? _self.truncated : truncated // ignore: cast_nullable_to_non_nullable
as bool,
  ));
}


}

// dart format on
