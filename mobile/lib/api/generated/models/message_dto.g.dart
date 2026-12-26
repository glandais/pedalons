// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_MessageDto _$MessageDtoFromJson(Map<String, dynamic> json) => _MessageDto(
  id: json['id'] as String,
  seq: (json['seq'] as num).toInt(),
  rev: (json['rev'] as num).toInt(),
  kind: json['kind'] as String,
  createdAt: json['createdAt'] as String,
  author: json['author'] == null
      ? null
      : PublicUserDto.fromJson(json['author'] as Map<String, dynamic>),
  clientId: json['clientId'] as String?,
  text: json['text'] as String?,
  replyToSeq: (json['replyToSeq'] as num?)?.toInt(),
  editedAt: json['editedAt'] as String?,
  mask: json['mask'] as String?,
);

Map<String, dynamic> _$MessageDtoToJson(_MessageDto instance) =>
    <String, dynamic>{
      'id': instance.id,
      'seq': instance.seq,
      'rev': instance.rev,
      'kind': instance.kind,
      'createdAt': instance.createdAt,
      'author': instance.author?.toJson(),
      'clientId': instance.clientId,
      'text': instance.text,
      'replyToSeq': instance.replyToSeq,
      'editedAt': instance.editedAt,
      'mask': instance.mask,
    };
