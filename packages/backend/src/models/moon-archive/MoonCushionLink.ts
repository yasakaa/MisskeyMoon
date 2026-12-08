/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { id } from '@/models/util/id.js';
import { MoonCushion } from './MoonCushion.js';

export type MoonCushionTargetType = 'session' | 'character';

@Entity('moon_cushion_link')
@Index('IDX_moon_cushion_link_target', ['targetType', 'targetId'])
export class MoonCushionLink {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_cushion_link' })
	public cushionId: MoonCushion['id'];

	@ManyToOne(() => MoonCushion, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'cushionId', foreignKeyConstraintName: 'FK_moon_cushion_link_cushion' })
	public cushion: MoonCushion | null;

	@PrimaryColumn({ type: 'varchar', length: 16, primaryKeyConstraintName: 'PK_moon_cushion_link' })
	public targetType: MoonCushionTargetType;

	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_cushion_link' })
	public targetId: string;

	@Column('timestamp with time zone')
	public createdAt: Date;
}
