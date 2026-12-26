// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'conversation_list_response.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$ConversationListResponse {

/// Whether any team of the caller has messaging: without, show no entry
 bool get available;/// Unread messages of the followed conversations
 int get unread;/// Whether another conversation has unread messages
 bool get otherUnread;/// The conversations
 List<ConversationDto> get items;
/// Create a copy of ConversationListResponse
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$ConversationListResponseCopyWith<ConversationListResponse> get copyWith => _$ConversationListResponseCopyWithImpl<ConversationListResponse>(this as ConversationListResponse, _$identity);

  /// Serializes this ConversationListResponse to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as ConversationListResponse;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is ConversationListResponse&&(identical(other.available, _this.available) || other.available == _this.available)&&(identical(other.unread, _this.unread) || other.unread == _this.unread)&&(identical(other.otherUnread, _this.otherUnread) || other.otherUnread == _this.otherUnread)&&const DeepCollectionEquality().equals(other.items, _this.items));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as ConversationListResponse;
  return Object.hash(runtimeType,_this.available,_this.unread,_this.otherUnread,const DeepCollectionEquality().hash(_this.items));
}

@override
String toString() {
  final _this = this as ConversationListResponse;
  return 'ConversationListResponse(available: ${_this.available}, unread: ${_this.unread}, otherUnread: ${_this.otherUnread}, items: ${_this.items})';
}


}

/// @nodoc
abstract mixin class $ConversationListResponseCopyWith<$Res>  {
  factory $ConversationListResponseCopyWith(ConversationListResponse value, $Res Function(ConversationListResponse) _then) = _$ConversationListResponseCopyWithImpl;
@useResult
$Res call({
 bool available, int unread, bool otherUnread, List<ConversationDto> items
});




}
/// @nodoc
class _$ConversationListResponseCopyWithImpl<$Res>
    implements $ConversationListResponseCopyWith<$Res> {
  _$ConversationListResponseCopyWithImpl(this._self, this._then);

  final ConversationListResponse _self;
  final $Res Function(ConversationListResponse) _then;

/// Create a copy of ConversationListResponse
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? available = null,Object? unread = null,Object? otherUnread = null,Object? items = null,}) {
  return _then(ConversationListResponse(
available: null == available ? _self.available : available // ignore: cast_nullable_to_non_nullable
as bool,unread: null == unread ? _self.unread : unread // ignore: cast_nullable_to_non_nullable
as int,otherUnread: null == otherUnread ? _self.otherUnread : otherUnread // ignore: cast_nullable_to_non_nullable
as bool,items: null == items ? _self.items : items // ignore: cast_nullable_to_non_nullable
as List<ConversationDto>,
  ));
}

}


/// Adds pattern-matching-related methods to [ConversationListResponse].
extension ConversationListResponsePatterns on ConversationListResponse {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _ConversationListResponse value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _ConversationListResponse() when $default != null:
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

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _ConversationListResponse value)  $default,){
final _that = this;
switch (_that) {
case _ConversationListResponse():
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _ConversationListResponse value)?  $default,){
final _that = this;
switch (_that) {
case _ConversationListResponse() when $default != null:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool available,  int unread,  bool otherUnread,  List<ConversationDto> items)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _ConversationListResponse() when $default != null:
return $default(_that.available,_that.unread,_that.otherUnread,_that.items);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool available,  int unread,  bool otherUnread,  List<ConversationDto> items)  $default,) {final _that = this;
switch (_that) {
case _ConversationListResponse():
return $default(_that.available,_that.unread,_that.otherUnread,_that.items);case _:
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool available,  int unread,  bool otherUnread,  List<ConversationDto> items)?  $default,) {final _that = this;
switch (_that) {
case _ConversationListResponse() when $default != null:
return $default(_that.available,_that.unread,_that.otherUnread,_that.items);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _ConversationListResponse implements ConversationListResponse {
  const _ConversationListResponse({required this.available, required this.unread, required this.otherUnread, required  List<ConversationDto> items}): _items = items;
  factory _ConversationListResponse.fromJson(Map<String, dynamic> json) => _$ConversationListResponseFromJson(json);

/// Whether any team of the caller has messaging: without, show no entry
@override final  bool available;
/// Unread messages of the followed conversations
@override final  int unread;
/// Whether another conversation has unread messages
@override final  bool otherUnread;
/// The conversations
 final  List<ConversationDto> _items;
/// The conversations
@override List<ConversationDto> get items {
  if (_items is EqualUnmodifiableListView) return _items;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(_items);
}


/// Create a copy of ConversationListResponse
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$ConversationListResponseCopyWith<_ConversationListResponse> get copyWith => __$ConversationListResponseCopyWithImpl<_ConversationListResponse>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$ConversationListResponseToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _ConversationListResponse&&(identical(other.available, available) || other.available == available)&&(identical(other.unread, unread) || other.unread == unread)&&(identical(other.otherUnread, otherUnread) || other.otherUnread == otherUnread)&&const DeepCollectionEquality().equals(other.items, _items));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hash(runtimeType,available,unread,otherUnread,const DeepCollectionEquality().hash(_items));
}

@override
String toString() {
    return 'ConversationListResponse(available: $available, unread: $unread, otherUnread: $otherUnread, items: $items)';
}


}

/// @nodoc
abstract mixin class _$ConversationListResponseCopyWith<$Res> implements $ConversationListResponseCopyWith<$Res> {
  factory _$ConversationListResponseCopyWith(_ConversationListResponse value, $Res Function(_ConversationListResponse) _then) = __$ConversationListResponseCopyWithImpl;
@override @useResult
$Res call({
 bool available, int unread, bool otherUnread, List<ConversationDto> items
});




}
/// @nodoc
class __$ConversationListResponseCopyWithImpl<$Res>
    implements _$ConversationListResponseCopyWith<$Res> {
  __$ConversationListResponseCopyWithImpl(this._self, this._then);

  final _ConversationListResponse _self;
  final $Res Function(_ConversationListResponse) _then;

/// Create a copy of ConversationListResponse
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? available = null,Object? unread = null,Object? otherUnread = null,Object? items = null,}) {
  return _then(_ConversationListResponse(
available: null == available ? _self.available : available // ignore: cast_nullable_to_non_nullable
as bool,unread: null == unread ? _self.unread : unread // ignore: cast_nullable_to_non_nullable
as int,otherUnread: null == otherUnread ? _self.otherUnread : otherUnread // ignore: cast_nullable_to_non_nullable
as bool,items: null == items ? _self._items : items // ignore: cast_nullable_to_non_nullable
as List<ConversationDto>,
  ));
}


}

// dart format on
