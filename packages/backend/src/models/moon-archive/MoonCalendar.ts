/*
 * SPDX-FileCopyrightText: MisskeyMoon contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { id } from '@/models/util/id.js';
import { MiUser } from '@/models/User.js';

export type MoonArchiveVisibility = 'public' | 'local' | 'private';

@Entity('moon_calendar')
export class MoonCalendar {
	@PrimaryColumn({ ...id(), primaryKeyConstraintName: 'PK_moon_calendar' })
	public id: string;

	@Index('IDX_moon_calendar_userId')
	@Column(id())
	public userId: MiUser['id'];

	@ManyToOne(() => MiUser, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_moon_calendar_user' })
	public user: MiUser | null;

	@Column('varchar', { length: 128 })
	public name: string;

	@Column('varchar', { length: 16, default: 'local' })
	public visibility: MoonArchiveVisibility;

	@Column('varchar', { length: 32, nullable: true })
	public color: string | null;

	@Index('IDX_moon_calendar_icalToken', { unique: true })
	@Column('varchar', { length: 64 })
	public icalToken: string;

	@Column('integer', { default: 0 })
	public sortOrder: number;

	@Column('timestamp with time zone')
	public createdAt: Date;

	@Column('timestamp with time zone')
	public updatedAt: Date;
}
