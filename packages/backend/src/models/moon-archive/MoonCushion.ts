/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { id } from '@/models/util/id.js';
import { MiUser } from '@/models/User.js';

export type MoonCushionAccessMode = 'public' | 'password' | 'private';

@Entity('moon_cushion')
export class MoonCushion {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_cushion' })
	public id: string;

	@Index('IDX_moon_cushion_userId')
	@Column(id())
	public userId: MiUser['id'];

	@ManyToOne(() => MiUser, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_moon_cushion_user' })
	public user: MiUser | null;

	@Column('varchar', { length: 16, default: 'public' })
	public accessMode: MoonCushionAccessMode;

	@Column('varchar', { length: 128 })
	public title: string;

	@Column('varchar', { length: 256, nullable: true })
	public cautionText: string | null;

	@Column('varchar', { length: 256, nullable: true })
	public passwordHint: string | null;

	@Column('varchar', { length: 256, nullable: true })
	public passwordHash: string | null;

	@Column('varchar', { length: 1000, nullable: true })
	public maskedPreview: string | null;

	@Column('text', { default: '' })
	public bodyMarkdown: string;

	@Column('jsonb', { default: [] })
	public mediaFileIds: string[];

	@Index('IDX_moon_cushion_createdAt')
	@Column('timestamp with time zone')
	public createdAt: Date;

	@Column('timestamp with time zone')
	public updatedAt: Date;
}
