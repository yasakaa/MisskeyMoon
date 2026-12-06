/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { id } from '@/models/util/id.js';
import { MoonTag } from './MoonTag.js';

export type MoonTaggableEntityType = 'session' | 'character';

@Entity('moon_entity_tag')
@Index('IDX_moon_entity_tag_entity', ['entityType', 'entityId'])
export class MoonEntityTag {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_entity_tag' })
	public tagId: MoonTag['id'];

	@ManyToOne(() => MoonTag, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'tagId', foreignKeyConstraintName: 'FK_moon_entity_tag_tag' })
	public tag: MoonTag | null;

	@PrimaryColumn({ type: 'varchar', length: 16, primaryKeyConstraintName: 'PK_moon_entity_tag' })
	public entityType: MoonTaggableEntityType;

	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_entity_tag' })
	public entityId: string;
}
