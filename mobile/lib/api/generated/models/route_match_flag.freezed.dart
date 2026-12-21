// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'route_match_flag.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$RouteMatchFlag {

 RouteMatchFlagKind get kind;/// Polyline (precision 6, latitude then longitude) of the flagged stretch, cut from the engine's polyline
 String get line;/// Length of the stretch in the fitted line, in metres
 double get lengthM;/// Metres added by the way round (DETOUR); for ON_FOOT, the detour that was avoided. Absent otherwise
 double? get addedM;
/// Create a copy of RouteMatchFlag
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$RouteMatchFlagCopyWith<RouteMatchFlag> get copyWith => _$RouteMatchFlagCopyWithImpl<RouteMatchFlag>(this as RouteMatchFlag, _$identity);

  /// Serializes this RouteMatchFlag to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as RouteMatchFlag;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is RouteMatchFlag&&(identical(other.kind, _this.kind) || other.kind == _this.kind)&&(identical(other.line, _this.line) || other.line == _this.line)&&(identical(other.lengthM, _this.lengthM) || other.lengthM == _this.lengthM)&&(identical(other.addedM, _this.addedM) || other.addedM == _this.addedM));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as RouteMatchFlag;
  return Object.hash(runtimeType,_this.kind,_this.line,_this.lengthM,_this.addedM);
}

@override
String toString() {
  final _this = this as RouteMatchFlag;
  return 'RouteMatchFlag(kind: ${_this.kind}, line: ${_this.line}, lengthM: ${_this.lengthM}, addedM: ${_this.addedM})';
}


}

/// @nodoc
abstract mixin class $RouteMatchFlagCopyWith<$Res>  {
  factory $RouteMatchFlagCopyWith(RouteMatchFlag value, $Res Function(RouteMatchFlag) _then) = _$RouteMatchFlagCopyWithImpl;
@useResult
$Res call({
 RouteMatchFlagKind kind, String line, double lengthM, double? addedM
});




}
/// @nodoc
class _$RouteMatchFlagCopyWithImpl<$Res>
    implements $RouteMatchFlagCopyWith<$Res> {
  _$RouteMatchFlagCopyWithImpl(this._self, this._then);

  final RouteMatchFlag _self;
  final $Res Function(RouteMatchFlag) _then;

/// Create a copy of RouteMatchFlag
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? kind = null,Object? line = null,Object? lengthM = null,Object? addedM = freezed,}) {
  return _then(RouteMatchFlag(
kind: null == kind ? _self.kind : kind // ignore: cast_nullable_to_non_nullable
as RouteMatchFlagKind,line: null == line ? _self.line : line // ignore: cast_nullable_to_non_nullable
as String,lengthM: null == lengthM ? _self.lengthM : lengthM // ignore: cast_nullable_to_non_nullable
as double,addedM: freezed == addedM ? _self.addedM : addedM // ignore: cast_nullable_to_non_nullable
as double?,
  ));
}

}


/// Adds pattern-matching-related methods to [RouteMatchFlag].
extension RouteMatchFlagPatterns on RouteMatchFlag {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _RouteMatchFlag value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _RouteMatchFlag() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _RouteMatchFlag value)  $default,){
final _that = this;
switch (_that) {
case _RouteMatchFlag():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _RouteMatchFlag value)?  $default,){
final _that = this;
switch (_that) {
case _RouteMatchFlag() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( RouteMatchFlagKind kind,  String line,  double lengthM,  double? addedM)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _RouteMatchFlag() when $default != null:
return $default(_that.kind,_that.line,_that.lengthM,_that.addedM);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( RouteMatchFlagKind kind,  String line,  double lengthM,  double? addedM)  $default,) {final _that = this;
switch (_that) {
case _RouteMatchFlag():
return $default(_that.kind,_that.line,_that.lengthM,_that.addedM);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( RouteMatchFlagKind kind,  String line,  double lengthM,  double? addedM)?  $default,) {final _that = this;
switch (_that) {
case _RouteMatchFlag() when $default != null:
return $default(_that.kind,_that.line,_that.lengthM,_that.addedM);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _RouteMatchFlag implements RouteMatchFlag {
  const _RouteMatchFlag({required this.kind, required this.line, required this.lengthM, this.addedM});
  factory _RouteMatchFlag.fromJson(Map<String, dynamic> json) => _$RouteMatchFlagFromJson(json);

@override final  RouteMatchFlagKind kind;
/// Polyline (precision 6, latitude then longitude) of the flagged stretch, cut from the engine's polyline
@override final  String line;
/// Length of the stretch in the fitted line, in metres
@override final  double lengthM;
/// Metres added by the way round (DETOUR); for ON_FOOT, the detour that was avoided. Absent otherwise
@override final  double? addedM;

/// Create a copy of RouteMatchFlag
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$RouteMatchFlagCopyWith<_RouteMatchFlag> get copyWith => __$RouteMatchFlagCopyWithImpl<_RouteMatchFlag>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$RouteMatchFlagToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _RouteMatchFlag&&(identical(other.kind, kind) || other.kind == kind)&&(identical(other.line, line) || other.line == line)&&(identical(other.lengthM, lengthM) || other.lengthM == lengthM)&&(identical(other.addedM, addedM) || other.addedM == addedM));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,kind,line,lengthM,addedM);
}

@override
String toString() {
    return 'RouteMatchFlag(kind: $kind, line: $line, lengthM: $lengthM, addedM: $addedM)';
}


}

/// @nodoc
abstract mixin class _$RouteMatchFlagCopyWith<$Res> implements $RouteMatchFlagCopyWith<$Res> {
  factory _$RouteMatchFlagCopyWith(_RouteMatchFlag value, $Res Function(_RouteMatchFlag) _then) = __$RouteMatchFlagCopyWithImpl;
@override @useResult
$Res call({
 RouteMatchFlagKind kind, String line, double lengthM, double? addedM
});




}
/// @nodoc
class __$RouteMatchFlagCopyWithImpl<$Res>
    implements _$RouteMatchFlagCopyWith<$Res> {
  __$RouteMatchFlagCopyWithImpl(this._self, this._then);

  final _RouteMatchFlag _self;
  final $Res Function(_RouteMatchFlag) _then;

/// Create a copy of RouteMatchFlag
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? kind = null,Object? line = null,Object? lengthM = null,Object? addedM = freezed,}) {
  return _then(_RouteMatchFlag(
kind: null == kind ? _self.kind : kind // ignore: cast_nullable_to_non_nullable
as RouteMatchFlagKind,line: null == line ? _self.line : line // ignore: cast_nullable_to_non_nullable
as String,lengthM: null == lengthM ? _self.lengthM : lengthM // ignore: cast_nullable_to_non_nullable
as double,addedM: freezed == addedM ? _self.addedM : addedM // ignore: cast_nullable_to_non_nullable
as double?,
  ));
}


}

// dart format on
