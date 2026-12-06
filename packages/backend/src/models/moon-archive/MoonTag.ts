/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { id } from '@/models/util/id.js';
import { MiUser } from '@/models/User.js';

@Entity('moon_tag')
@Index('UQ_moon_tag_user_name', ['userId', 'name'], { unique: true })
export class MoonTag {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_tag' })
	public id: string;

	@Index('IDX_moon_tag_userId')
	@Column(id())
	public userId: MiUser['id'];

	@ManyToOne(() => MiUser, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_moon_tag_user' })
	public user: MiUser | null;

	@Column('varchar', { length: 64 })
	public name: string;

	@Column('varchar', { length: 32, nullable: true })
	public color: string | null;

	@Column('varchar', { length: 32, default: 'custom' })
	public group: string;

	@Column('integer', { default: 0 })
	public sortOrder: number;

	@Column('timestamp with time zone')
	public createdAt: Date;
}
